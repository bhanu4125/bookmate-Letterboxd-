import { Schema, model, models } from "mongoose";
import type { InferSchemaType, Model, Types } from "mongoose";

/**
 * Review — the written companion to a ReadingLog.
 *
 * Letterboxd separates the diary event (rating/date/like) from the
 * prose: a review is created from a log, may be edited independently,
 * and is what review pages, spoilers, likes, and comments attach to.
 * One log carries at most one review (`logId` unique); the log's
 * denormalised `hasReview`/`reviewId` mirror that link for cheap
 * diary rendering. Book title/author are snapshotted so review cards
 * render without joins, exactly like the log snapshot.
 */
const reviewSchema = new Schema(
  {
    logId: {
      type: Schema.Types.ObjectId,
      ref: "ReadingLog",
      required: [true, "Source log is required"],
      unique: true,
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Author is required"],
      index: true,
    },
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
    title: { type: String, required: [true, "Title is required"], trim: true, maxlength: 500 },
    authors: { type: [String], default: [] },
    coverId: { type: Number, default: null, min: 0 },
    coverImageUrl: { type: String, default: null },

    body: {
      type: String,
      required: [true, "Review text is required"],
      trim: true,
      minlength: [1, "Review text is required"],
      maxlength: [20000, "Review is too long (20,000 characters max)"],
    },
    containsSpoiler: { type: Boolean, default: false },
    /** Half-star rating copied from the log at creation (nullable). */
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
    tags: { type: [String], default: [] },

    /** Denormalised social counters owned by the social services. */
    likesCount: { type: Number, default: 0, min: 0 },
    commentsCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true, strict: true },
);

reviewSchema.pre("validate", function (this: ReviewDocument) {
  this.body = this.body.trim();
  this.title = this.title.trim();
  this.username = this.username.trim().toLowerCase();
  // A spoiler flag on an empty review is meaningless; the schema
  // requires body text, so this only fires for programmatic writes.
  if (this.body === "") this.containsSpoiler = false;
});

// ── Virtuals ──────────────────────────────────────────────────────
reviewSchema.virtual("reviewUrl").get(function () {
  return `/review/${this._id.toString()}`;
});
reviewSchema.virtual("bookUrl").get(function () {
  return `/book/${this.workId}`;
});
reviewSchema.virtual("profileUrl").get(function () {
  return `/${this.username}`;
});
reviewSchema.virtual("wordCount").get(function () {
  return countWords(this.body);
});

// ── Indexes ───────────────────────────────────────────────────────
/** Profile reviews + author feeds. */
reviewSchema.index({ userId: 1, createdAt: -1 });
/** Book-page reviews rail. */
reviewSchema.index({ workId: 1, createdAt: -1 });
/** "Popular reviews" ranking. */
reviewSchema.index({ likesCount: -1, createdAt: -1 });

// ── Types ─────────────────────────────────────────────────────────
interface ReviewVirtuals {
  readonly reviewUrl: string;
  readonly bookUrl: string;
  readonly profileUrl: string;
  readonly wordCount: number;
}

/** Hydrated review document. */
export type ReviewDocument = InferSchemaType<typeof reviewSchema> & {
  _id: Types.ObjectId;
} & ReviewVirtuals;

/** Client-safe review record pushed to review cards/pages. */
export interface PublicReview {
  id: string;
  logId: string;
  userId: string;
  username: string;
  workId: string;
  title: string;
  authors: string[];
  coverId: number | null;
  coverImageUrl: string | null;
  body: string;
  containsSpoiler: boolean;
  rating: number | null;
  liked: boolean;
  tags: string[];
  likesCount: number;
  commentsCount: number;
  wordCount: number;
  reviewUrl: string;
  bookUrl: string;
  profileUrl: string;
  createdAt: string;
  updatedAt: string;
}

/** Counts whitespace-separated words (0 for blank text). */
export function countWords(text: string): number {
  const trimmed = text.trim();
  if (trimmed === "") return 0;
  return trimmed.split(/\s+/).length;
}

/** Estimated reading time in minutes at ~200 wpm, minimum 1. */
export function readingTimeMinutes(wordCount: number): number {
  if (wordCount <= 0) return 0;
  return Math.max(1, Math.ceil(wordCount / 200));
}

/** Projects a document onto its public shape. */
export function toPublicReview(doc: ReviewDocument): PublicReview {
  return {
    id: doc._id.toString(),
    logId: doc.logId.toString(),
    userId: doc.userId.toString(),
    username: doc.username,
    workId: doc.workId,
    title: doc.title,
    authors: [...doc.authors],
    coverId: doc.coverId ?? null,
    coverImageUrl: doc.coverImageUrl ?? null,
    body: doc.body,
    containsSpoiler: doc.containsSpoiler,
    rating: doc.rating ?? null,
    liked: doc.liked,
    tags: [...doc.tags],
    likesCount: doc.likesCount,
    commentsCount: doc.commentsCount,
    wordCount: doc.wordCount,
    reviewUrl: doc.reviewUrl,
    bookUrl: doc.bookUrl,
    profileUrl: doc.profileUrl,
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
    updatedAt: (doc.updatedAt ?? doc.createdAt ?? new Date()).toISOString(),
  };
}

const ReviewModel: Model<ReviewDocument> =
  (models.Review as Model<ReviewDocument> | undefined) ??
  model<ReviewDocument>("Review", reviewSchema as unknown as Schema<ReviewDocument>);

export { ReviewModel as Review, reviewSchema };
