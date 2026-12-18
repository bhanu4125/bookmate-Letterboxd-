import { Schema, model, models } from "mongoose";
import type { InferSchemaType, Model, Types } from "mongoose";

/**
 * ReadingLog — one member's diary entry for one book on one date.
 *
 * A log is Letterboxd's fundamental unit: "I read this book on this day,
 * rated it ★★★★½, liked it, tagged it". The same work may be logged many
 * times (first read, re-read); the `(userId, workId, readDate)` compound
 * index is the duplicate guard while the diary queries lean on
 * `(userId, readDate)` ordering. Book metadata is snapshotted onto the
 * log so diary/profile shelves render without joins, and so a later
 * catalog refresh never rewrites a member's history.
 */
const readingLogSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Reader is required"],
      index: true,
    },
    /** Denormalised handle so diary pages can render + link cheaply. */
    username: {
      type: String,
      required: [true, "Username is required"],
      trim: true,
      lowercase: true,
      maxlength: 24,
    },
    workId: {
      type: String,
      required: [true, "Work id is required"],
      trim: true,
      match: [/^OL\d+W$/, "Must be an Open Library work id like OL27482W"],
    },

    // ── Book snapshot (denormalised at log time) ──────────────────
    title: { type: String, required: [true, "Title is required"], trim: true, maxlength: 500 },
    authors: { type: [String], default: [] },
    coverId: { type: Number, default: null, min: 0 },
    coverImageUrl: { type: String, default: null },
    firstPublishYear: { type: Number, default: null, min: 1000, max: 9999 },

    // ── The reading event ─────────────────────────────────────────
    readDate: {
      type: Date,
      required: [true, "Read date is required"],
      /** Diary entries cannot be scheduled in the future. */
      validate: {
        validator: (value: Date) => value.getTime() <= Date.now() + 24 * 60 * 60 * 1000,
        message: "Read date cannot be in the future",
      },
    },
    /** Re-read (Letterboxd's "again" flag) — distinguishes repeat logs. */
    isRewatch: { type: Boolean, default: false },
    /** Half-star rating 0.5–5.0; `null` when the member only logged it. */
    rating: {
      type: Number,
      default: null,
      validate: {
        validator: (value: number | null) =>
          value === null ||
          (value >= 0.5 && value <= 5 && Number.isInteger(value * 2)),
        message: "Rating must be a half-star value between 0.5 and 5",
      },
    },
    liked: { type: Boolean, default: false },
    tags: {
      type: [String],
      default: [],
      validate: {
        validator: (values: string[]) => values.length <= 12,
        message: "A maximum of 12 tags is allowed",
      },
    },
    /** Set once a linked Review exists (PR #043); kept denormalised. */
    reviewId: { type: Schema.Types.ObjectId, ref: "Review", default: null },
    hasReview: { type: Boolean, default: false },
    /** Progression snapshot for import rows (finished/on-hold…). */
    source: {
      type: String,
      enum: { values: ["manual", "goodreads", "storygraph"], message: "Unknown source" },
      default: "manual",
    },
  },
  { timestamps: true, strict: true },
);

// ── Normalisation ─────────────────────────────────────────────────
readingLogSchema.pre("validate", function (this: ReadingLogDocument) {
  this.title = this.title.trim();
  this.workId = this.workId.trim();
  this.username = this.username.trim().toLowerCase();
  this.authors = dedupeStrings(this.authors as unknown as string[]);
  this.tags = dedupeStrings(this.tags as unknown as string[])
    .map((tag) => tag.toLowerCase())
    .slice(0, 12);
  // Ratings are validated as-is (no silent snapping): the Zod layer at
  // the API boundary guarantees the half-star grid, and the schema
  // validator gives writers a hard error instead of a surprising rewrite.
  this.hasReview = this.reviewId !== null && this.reviewId !== undefined;
});

/** Trimmed, case-insensitive de-duplication preserving first-seen order. */
function dedupeStrings(values: readonly unknown[]): string[] {
  if (!Array.isArray(values)) return [];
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

// ── Virtuals ──────────────────────────────────────────────────────
readingLogSchema.virtual("diaryUrl").get(function () {
  return `/review/${this._id.toString()}`;
});
readingLogSchema.virtual("bookUrl").get(function () {
  return `/book/${this.workId}`;
});
readingLogSchema.virtual("profileUrl").get(function () {
  return `/${this.username}`;
});

// ── Indexes ───────────────────────────────────────────────────────
/** Diary + profile recents. */
readingLogSchema.index({ userId: 1, readDate: -1 });
/** Duplicate guard at the service layer; also powers "who logged X". */
readingLogSchema.index({ userId: 1, workId: 1, readDate: -1 });
/** Book-page member activity. */
readingLogSchema.index({ workId: 1, readDate: -1 });
/** Tag pages. */
readingLogSchema.index({ tags: 1, readDate: -1 });

// ── Types ─────────────────────────────────────────────────────────
interface ReadingLogVirtuals {
  readonly diaryUrl: string;
  readonly bookUrl: string;
  readonly profileUrl: string;
}

/** Hydrated reading-log document. */
export type ReadingLogDocument = InferSchemaType<typeof readingLogSchema> & {
  _id: Types.ObjectId;
} & ReadingLogVirtuals;

/** Client-safe diary entry (ids serialised, dates as ISO strings). */
export interface PublicReadingLog {
  id: string;
  userId: string;
  username: string;
  workId: string;
  title: string;
  authors: string[];
  coverId: number | null;
  coverImageUrl: string | null;
  firstPublishYear: number | null;
  readDate: string;
  isRewatch: boolean;
  rating: number | null;
  liked: boolean;
  tags: string[];
  reviewId: string | null;
  hasReview: boolean;
  source: "manual" | "goodreads" | "storygraph";
  diaryUrl: string;
  bookUrl: string;
  profileUrl: string;
  createdAt: string;
  updatedAt: string;
}

/** Projects a document onto its public shape. */
export function toPublicReadingLog(doc: ReadingLogDocument): PublicReadingLog {
  return {
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    username: doc.username,
    workId: doc.workId,
    title: doc.title,
    authors: [...doc.authors],
    coverId: doc.coverId ?? null,
    coverImageUrl: doc.coverImageUrl ?? null,
    firstPublishYear: doc.firstPublishYear ?? null,
    readDate: doc.readDate.toISOString(),
    isRewatch: doc.isRewatch,
    rating: doc.rating ?? null,
    liked: doc.liked,
    tags: [...doc.tags],
    reviewId: doc.reviewId ? doc.reviewId.toString() : null,
    hasReview: doc.hasReview,
    source:
      doc.source === "goodreads" || doc.source === "storygraph" ? doc.source : "manual",
    diaryUrl: doc.diaryUrl,
    bookUrl: doc.bookUrl,
    profileUrl: doc.profileUrl,
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
    updatedAt: (doc.updatedAt ?? doc.createdAt ?? new Date()).toISOString(),
  };
}

const ReadingLogModel: Model<ReadingLogDocument> =
  (models.ReadingLog as Model<ReadingLogDocument> | undefined) ??
  model<ReadingLogDocument>(
    "ReadingLog",
    readingLogSchema as unknown as Schema<ReadingLogDocument>,
  );

export { ReadingLogModel as ReadingLog, readingLogSchema };
