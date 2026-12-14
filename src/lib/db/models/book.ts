import { Schema, model, models } from "mongoose";
import type { InferSchemaType, Model, Types } from "mongoose";

import type { UnifiedBook } from "@/lib/books/types";

/** Member-derived counters maintained by the social/catalog services. */
const bookStatsSchema = new Schema(
  {
    ratingsCount: { type: Number, default: 0, min: 0 },
    averageRating: { type: Number, default: 0, min: 0, max: 5 },
    /** Ten buckets: 0.5★ … 5.0★. Always length 10 after validation. */
    histogram: {
      type: [Number],
      default: () => [],
      validate: {
        validator: (values: number[]) =>
          values.length <= 10 && values.every((value) => value >= 0),
        message: "Histogram holds at most ten non-negative buckets",
      },
    },
    logsCount: { type: Number, default: 0, min: 0 },
    watchlistCount: { type: Number, default: 0, min: 0 },
  },
  { _id: false, strict: true },
);

/**
 * Bookmate book model — the persisted form of a `UnifiedBook`.
 *
 * Identity is the Open Library `workId` (unique). Metadata arrives via the
 * aggregator/seed upserts; member counters live in the `stats` subdocument
 * so catalog refreshes never clobber community data.
 */
const bookSchema = new Schema(
  {
    workId: {
      type: String,
      required: [true, "Work id is required"],
      unique: true,
      trim: true,
      match: [/^OL\d+W$/, "Must be an Open Library work id like OL27482W"],
    },
    title: {
      type: String,
      required: [true, "Title is required"],
      trim: true,
      maxlength: [500, "Title is too long"],
    },
    subtitle: { type: String, trim: true, default: null, maxlength: 500 },
    description: { type: String, trim: true, default: null, maxlength: 20000 },
    firstSentence: { type: String, trim: true, default: null, maxlength: 1000 },

    authors: { type: [String], default: [] },
    authorIds: { type: [String], default: [] },
    coverIds: { type: [Number], default: [] },
    coverImageUrl: { type: String, default: null },
    googleId: { type: String, trim: true, default: null },
    googleThumbnailUrl: { type: String, default: null },

    firstPublishDate: { type: String, trim: true, default: null },
    firstPublishYear: {
      type: Number,
      default: null,
      min: [1000, "Year out of range"],
      max: [9999, "Year out of range"],
    },
    subjects: { type: [String], default: [] },
    categories: { type: [String], default: [] },
    genres: { type: [String], default: [] },
    publishers: { type: [String], default: [] },
    pageCount: { type: Number, default: null, min: [1, "Page count must be positive"] },
    isbn13: { type: [String], default: [] },
    isbn10: { type: [String], default: [] },
    languageCodes: { type: [String], default: [] },
    editionCount: { type: Number, default: null, min: 0 },
    url: { type: String, required: true, trim: true },
    googleUrl: { type: String, default: null },

    source: {
      type: String,
      enum: { values: ["open-library", "aggregated"], message: "Unknown source" },
      default: "aggregated",
    },
    stats: { type: bookStatsSchema, default: () => ({}) },
  },
  { timestamps: true, strict: true },
);

// ── Virtuals ──────────────────────────────────────────────────────
bookSchema.virtual("bookUrl").get(function () {
  return `/book/${this.workId}`;
});

bookSchema.virtual("primaryCoverId").get(function () {
  return this.coverIds[0] ?? null;
});

// ── Middleware hooks ──────────────────────────────────────────────
bookSchema.pre("validate", function (this: BookDocument) {
  this.workId = this.workId.trim();
  this.title = this.title.trim();
  if (typeof this.subtitle === "string") this.subtitle = this.subtitle.trim();
  if (typeof this.description === "string") {
    this.description = this.description.trim();
  }

  this.authors = dedupeStrings(this.authors as unknown as string[]);
  this.categories = dedupeStrings(this.categories as unknown as string[]);
  this.subjects = dedupeStrings(this.subjects as unknown as string[]);
  this.genres = dedupeStrings(this.genres as unknown as string[]);
  this.publishers = dedupeStrings(this.publishers as unknown as string[]);
  this.isbn13 = dedupeStrings(this.isbn13 as unknown as string[]);
  this.isbn10 = dedupeStrings(this.isbn10 as unknown as string[]);
  this.languageCodes = dedupeStrings(
    this.languageCodes as unknown as string[],
  );
  this.coverIds = [...new Set(
    (this.coverIds as unknown as number[]).filter(
      (value) => Number.isInteger(value) && value > 0,
    ),
  )];

  const stats = this.stats as unknown as {
    histogram?: number[];
    averageRating?: number;
  } | undefined;
  if (stats !== undefined) {
    const histogram = Array.isArray(stats.histogram) ? stats.histogram : [];
    stats.histogram = Array.from({ length: 10 }, (_, index) =>
      Math.max(0, Math.trunc(histogram[index] ?? 0)),
    );
    if (typeof stats.averageRating === "number") {
      stats.averageRating = Math.min(5, Math.max(0, stats.averageRating));
    }
  }
});

/** Trimmed, case-insensitive de-duplication preserving first-seen order. */
function dedupeStrings(values: readonly unknown[]): string[] {
  if (!Array.isArray(values)) {
    return [];
  }
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    if (typeof value !== "string") continue;
    const trimmed = value.trim();
    if (trimmed === "") continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }
  return result;
}

// ── Indexes ───────────────────────────────────────────────────────
/** Full-text catalog search over titles and authors. */
bookSchema.index({ title: "text", authors: "text", subtitle: "text" });
/** Decade/genre browse filters. */
bookSchema.index({ firstPublishYear: 1 });
bookSchema.index({ categories: 1 });
/** "Top rated" shelves. */
bookSchema.index({ "stats.averageRating": -1, "stats.ratingsCount": -1 });
/** ISBN lookups from scanners/imports (sparse: most books lack one). */
bookSchema.index({ isbn13: 1 }, { sparse: true });
bookSchema.index({ googleId: 1 }, { sparse: true });

// ── Types ─────────────────────────────────────────────────────────
/** Computed properties declared on the schema but not persisted. */
interface BookVirtuals {
  readonly bookUrl: string;
  readonly primaryCoverId: number | null;
}

/** Shape of a hydrated book document. */
export type BookDocument = InferSchemaType<typeof bookSchema> & {
  _id: Types.ObjectId;
} & BookVirtuals;

/** Member-derived counters as stored on the document. */
export interface BookStats {
  ratingsCount: number;
  averageRating: number;
  /** Exactly ten buckets (0.5★ … 5.0★) after validation. */
  histogram: number[];
  logsCount: number;
  watchlistCount: number;
}

/** Client-safe book record: the unified shape plus member stats. */
export interface PublicBook extends UnifiedBook {
  stats: BookStats;
  bookUrl: string;
  source: "open-library" | "aggregated";
  updatedAt: Date;
}

/** Copies stored counters into a plain object with safe defaults. */
function pickBookStats(raw: Partial<BookStats> | undefined): BookStats {
  const histogram = Array.isArray(raw?.histogram) ? raw.histogram : [];
  return {
    ratingsCount: raw?.ratingsCount ?? 0,
    averageRating: raw?.averageRating ?? 0,
    histogram: Array.from({ length: 10 }, (_, index) =>
      Math.max(0, Math.trunc(histogram[index] ?? 0)),
    ),
    logsCount: raw?.logsCount ?? 0,
    watchlistCount: raw?.watchlistCount ?? 0,
  };
}

/** Projects a document onto its public shape. */
export function toPublicBook(doc: BookDocument): PublicBook {
  const stats = pickBookStats(
    doc.stats as unknown as Partial<BookStats> | undefined,
  );

  return {
    workId: doc.workId,
    title: doc.title,
    subtitle: doc.subtitle ?? null,
    description: doc.description ?? null,
    firstSentence: doc.firstSentence ?? null,
    authors: [...doc.authors],
    authorIds: [...doc.authorIds],
    coverIds: [...doc.coverIds],
    coverImageUrl: doc.coverImageUrl ?? null,
    googleId: doc.googleId ?? null,
    googleThumbnailUrl: doc.googleThumbnailUrl ?? null,
    firstPublishDate: doc.firstPublishDate ?? null,
    firstPublishYear: doc.firstPublishYear ?? null,
    subjects: [...doc.subjects],
    categories: [...doc.categories],
    genres: [...doc.genres],
    publishers: [...doc.publishers],
    pageCount: doc.pageCount ?? null,
    isbn13: [...doc.isbn13],
    isbn10: [...doc.isbn10],
    languageCodes: [...doc.languageCodes],
    editionCount: doc.editionCount ?? null,
    url: doc.url,
    googleUrl: doc.googleUrl ?? null,
    stats,
    bookUrl: doc.bookUrl,
    source: doc.source === "open-library" ? "open-library" : "aggregated",
    updatedAt: doc.updatedAt,
  };
}

/** Document data for upserting an aggregated record (stats excluded). */
export function unifiedBookToData(book: UnifiedBook): Record<string, unknown> {
  return {
    workId: book.workId,
    title: book.title,
    subtitle: book.subtitle,
    description: book.description,
    firstSentence: book.firstSentence,
    authors: book.authors,
    authorIds: book.authorIds,
    coverIds: book.coverIds,
    coverImageUrl: book.coverImageUrl,
    googleId: book.googleId,
    googleThumbnailUrl: book.googleThumbnailUrl,
    firstPublishDate: book.firstPublishDate,
    firstPublishYear: book.firstPublishYear,
    subjects: book.subjects,
    categories: book.categories,
    genres: book.genres,
    publishers: book.publishers,
    pageCount: book.pageCount,
    isbn13: book.isbn13,
    isbn10: book.isbn10,
    languageCodes: book.languageCodes,
    editionCount: book.editionCount,
    url: book.url,
    googleUrl: book.googleUrl,
    source: "aggregated",
  };
}

const BookModel: Model<BookDocument> =
  (models.Book as Model<BookDocument> | undefined) ??
  model<BookDocument>("Book", bookSchema as unknown as Schema<BookDocument>);

export { BookModel as Book, bookSchema };
