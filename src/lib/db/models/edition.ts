import { Schema, model, models } from "mongoose";
import type { InferSchemaType, Model, Types } from "mongoose";

import type { UnifiedEdition } from "@/lib/books/types";

/**
 * Edition model — one purchasable/borrowable printing of a `Book`.
 *
 * Identity is the Open Library edition id (`OL…M`, unique) plus its owning
 * `workId`. Google enrichment (`googleId`, thumbnail) is stored alongside
 * the canonical Open Library fields.
 */
const editionSchema = new Schema(
  {
    editionId: {
      type: String,
      required: [true, "Edition id is required"],
      unique: true,
      trim: true,
      match: [/^OL\d+M$/, "Must be an Open Library edition id like OL63861672M"],
    },
    workId: {
      type: String,
      required: [true, "Work id is required"],
      trim: true,
      index: true,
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
    coverIds: { type: [Number], default: [] },
    isbn10: { type: [String], default: [] },
    isbn13: { type: [String], default: [] },
    publishDate: { type: String, trim: true, default: null },
    publishYear: {
      type: Number,
      default: null,
      min: [1000, "Year out of range"],
      max: [9999, "Year out of range"],
    },
    publishers: { type: [String], default: [] },
    pageCount: { type: Number, default: null, min: [1, "Page count must be positive"] },
    languageCodes: { type: [String], default: [] },
    format: { type: String, trim: true, default: null, maxlength: 100 },
    url: { type: String, required: true, trim: true },
    googleId: { type: String, trim: true, default: null },
    googleThumbnailUrl: { type: String, default: null },
  },
  { timestamps: true, strict: true },
);

// ── Virtuals ──────────────────────────────────────────────────────
editionSchema.virtual("isEbook").get(function () {
  return /e-?book/i.test(this.format ?? "");
});

// ── Middleware hooks ──────────────────────────────────────────────
editionSchema.pre("validate", function (this: EditionDocument) {
  this.editionId = this.editionId.trim();
  this.workId = this.workId.trim();
  this.title = this.title.trim();
  this.coverIds = [...new Set(
    (this.coverIds as unknown as number[]).filter(
      (value) => Number.isInteger(value) && value > 0,
    ),
  )];
  this.isbn13 = dedupeStrings(this.isbn13 as unknown as string[]);
  this.isbn10 = dedupeStrings(this.isbn10 as unknown as string[]);
  this.publishers = dedupeStrings(this.publishers as unknown as string[]);
  this.languageCodes = dedupeStrings(
    this.languageCodes as unknown as string[],
  );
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
/** Edition list for a book page, newest printing first. */
editionSchema.index({ workId: 1, publishYear: -1 });
/** Scanner/import ISBN lookups (sparse: many editions lack ISBNs). */
editionSchema.index({ isbn13: 1 }, { sparse: true });
editionSchema.index({ isbn10: 1 }, { sparse: true });

// ── Types ─────────────────────────────────────────────────────────
/** Computed properties declared on the schema but not persisted. */
interface EditionVirtuals {
  readonly isEbook: boolean;
}

/** Shape of a hydrated edition document. */
export type EditionDocument = InferSchemaType<typeof editionSchema> & {
  _id: Types.ObjectId;
} & EditionVirtuals;

/** Projects a document onto the unified edition shape. */
export function toPublicEdition(doc: EditionDocument): UnifiedEdition {
  return {
    editionId: doc.editionId,
    workId: doc.workId,
    title: doc.title,
    subtitle: doc.subtitle ?? null,
    description: doc.description ?? null,
    coverIds: [...doc.coverIds],
    isbn10: [...doc.isbn10],
    isbn13: [...doc.isbn13],
    publishDate: doc.publishDate ?? null,
    publishYear: doc.publishYear ?? null,
    publishers: [...doc.publishers],
    pageCount: doc.pageCount ?? null,
    languageCodes: [...doc.languageCodes],
    format: doc.format ?? null,
    url: doc.url,
    googleId: doc.googleId ?? null,
    googleThumbnailUrl: doc.googleThumbnailUrl ?? null,
  };
}

/** Document data for upserting a unified edition. */
export function unifiedEditionToData(
  edition: UnifiedEdition,
): Record<string, unknown> {
  return {
    editionId: edition.editionId,
    workId: edition.workId,
    title: edition.title,
    subtitle: edition.subtitle,
    description: edition.description,
    coverIds: edition.coverIds,
    isbn10: edition.isbn10,
    isbn13: edition.isbn13,
    publishDate: edition.publishDate,
    publishYear: edition.publishYear,
    publishers: edition.publishers,
    pageCount: edition.pageCount,
    languageCodes: edition.languageCodes,
    format: edition.format,
    url: edition.url,
    googleId: edition.googleId,
    googleThumbnailUrl: edition.googleThumbnailUrl,
  };
}

const EditionModel: Model<EditionDocument> =
  (models.Edition as Model<EditionDocument> | undefined) ??
  model<EditionDocument>(
    "Edition",
    editionSchema as unknown as Schema<EditionDocument>,
  );

export { EditionModel as Edition, editionSchema };
