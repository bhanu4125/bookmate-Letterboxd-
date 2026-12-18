import { Schema, model, models } from "mongoose";
import type { InferSchemaType, Model, Types } from "mongoose";

/** Things a member can heart: reviews now, comments and lists later. */
export type LikeTargetType = "review" | "comment" | "list";

/**
 * Like — one member's heart on one target.
 *
 * Polymorphic by design (`targetType` + `targetId`) so reviews,
 * comments, and lists share one toggle implementation and one
 * unique `(userId, targetType, targetId)` constraint. Counters stay
 * denormalised on the target documents (`likesCount`) and are moved
 * by the like service in the same operation; the owner id is copied
 * onto the like so notification fan-out (#063) never needs a join.
 */
const likeSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Liker is required"],
      index: true,
    },
    username: { type: String, required: true, trim: true, lowercase: true, maxlength: 24 },
    targetType: {
      type: String,
      required: [true, "Target type is required"],
      enum: {
        values: ["review", "comment", "list"],
        message: "Unknown like target",
      },
    },
    targetId: {
      type: Schema.Types.ObjectId,
      required: [true, "Target is required"],
    },
    /** Author of the target at like time (notification routing). */
    targetAuthorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true, strict: true },
);

/** One heart per member per target — the toggle's uniqueness guard. */
likeSchema.index(
  { userId: 1, targetType: 1, targetId: 1 },
  { unique: true, name: "one_like_per_member_target" },
);
/** "Who liked this" lookups. */
likeSchema.index({ targetType: 1, targetId: 1, createdAt: -1 });
/** A member's liked history. */
likeSchema.index({ userId: 1, createdAt: -1 });

likeSchema.pre("validate", function (this: LikeDocument) {
  this.username = this.username.trim().toLowerCase();
});

/** Hydrated like document. */
export type LikeDocument = InferSchemaType<typeof likeSchema> & {
  _id: Types.ObjectId;
};

/** Client-safe like record. */
export interface PublicLike {
  id: string;
  userId: string;
  username: string;
  targetType: LikeTargetType;
  targetId: string;
  targetAuthorId: string | null;
  createdAt: string;
}

/** Projects a document onto its public shape. */
export function toPublicLike(doc: LikeDocument): PublicLike {
  return {
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    username: doc.username,
    targetType: doc.targetType,
    targetId: doc.targetId.toString(),
    targetAuthorId: doc.targetAuthorId ? doc.targetAuthorId.toString() : null,
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
  };
}

const LikeModel: Model<LikeDocument> =
  (models.Like as Model<LikeDocument> | undefined) ??
  model<LikeDocument>("Like", likeSchema as unknown as Schema<LikeDocument>);

export { LikeModel as Like, likeSchema };
