import { Schema, model, models } from "mongoose";
import type { InferSchemaType, Model, Types } from "mongoose";

/**
 * Comment — a member's reply on a review.
 *
 * One level of nesting (`parentId` points at a top-level comment) is
 * deliberate: Letterboxd threads read as a flat conversation with
 * indented replies, and a hard depth cap keeps rendering and counts
 * trivial. `editedAt` records the last edit so the UI can show
 * "(edited)" without abusing `updatedAt` (which any counter bump
 * would touch).
 */
const commentSchema = new Schema(
  {
    reviewId: {
      type: Schema.Types.ObjectId,
      ref: "Review",
      required: [true, "Reviewed post is required"],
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
    parentId: {
      type: Schema.Types.ObjectId,
      ref: "Comment",
      default: null,
      index: true,
    },
    body: {
      type: String,
      required: [true, "Comment text is required"],
      trim: true,
      minlength: [1, "Comment text is required"],
      maxlength: [2000, "Comment is too long (2,000 characters max)"],
    },
    likesCount: { type: Number, default: 0, min: 0 },
    editedAt: { type: Date, default: null },
  },
  { timestamps: true, strict: true },
);

commentSchema.pre("validate", function (this: CommentDocument) {
  this.body = this.body.trim();
  this.username = this.username.trim().toLowerCase();
  // A nested reply must stay nested under a top-level comment, and a
  // comment cannot reply to itself; the service enforces both rules
  // before anything reaches the schema.
});

// ── Virtuals ──────────────────────────────────────────────────────
commentSchema.virtual("profileUrl").get(function () {
  return `/${this.username}`;
});
commentSchema.virtual("isReply").get(function () {
  return this.parentId !== null && this.parentId !== undefined;
});

// ── Indexes ───────────────────────────────────────────────────────
/** Thread render for one review, oldest first. */
commentSchema.index({ reviewId: 1, createdAt: 1 });
/** Replies under a parent. */
commentSchema.index({ parentId: 1, createdAt: 1 });
/** Author comment history. */
commentSchema.index({ userId: 1, createdAt: -1 });

// ── Types ─────────────────────────────────────────────────────────
interface CommentVirtuals {
  readonly profileUrl: string;
  readonly isReply: boolean;
}

/** Hydrated comment document. */
export type CommentDocument = InferSchemaType<typeof commentSchema> & {
  _id: Types.ObjectId;
} & CommentVirtuals;

/** Client-safe comment record. */
export interface PublicComment {
  id: string;
  reviewId: string;
  userId: string;
  username: string;
  parentId: string | null;
  body: string;
  likesCount: number;
  isReply: boolean;
  editedAt: string | null;
  profileUrl: string;
  createdAt: string;
  updatedAt: string;
}

/** Projects a document onto its public shape. */
export function toPublicComment(doc: CommentDocument): PublicComment {
  return {
    id: doc._id.toString(),
    reviewId: doc.reviewId.toString(),
    userId: doc.userId.toString(),
    username: doc.username,
    parentId: doc.parentId ? doc.parentId.toString() : null,
    body: doc.body,
    likesCount: doc.likesCount,
    isReply: doc.isReply,
    editedAt: doc.editedAt ? doc.editedAt.toISOString() : null,
    profileUrl: doc.profileUrl,
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
    updatedAt: (doc.updatedAt ?? doc.createdAt ?? new Date()).toISOString(),
  };
}

const CommentModel: Model<CommentDocument> =
  (models.Comment as Model<CommentDocument> | undefined) ??
  model<CommentDocument>("Comment", commentSchema as unknown as Schema<CommentDocument>);

export { CommentModel as Comment, commentSchema };
