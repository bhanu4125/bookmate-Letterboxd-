import { Schema, model, models } from "mongoose";
import type { InferSchemaType, Model, Types } from "mongoose";

/**
 * Follow — a directed edge from follower to followed member.
 *
 * One document per directed relationship with a unique
 * `(followerId, followingId)` pair (the toggle's guard) and both
 * usernames denormalised so follower/following lists render
 * without joins. Self-follows are rejected by the schema (and the
 * service, for a friendlier error). Counts live on the User stats
 * only as maintained aggregates in tests; the follow store counts
 * edges directly, which stays correct at any scale Bookmate needs.
 */
const followSchema = new Schema(
  {
    followerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Follower is required"],
      index: true,
    },
    followerUsername: {
      type: String,
      required: [true, "Follower username is required"],
      trim: true,
      lowercase: true,
      maxlength: 24,
    },
    followingId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Followed member is required"],
      index: true,
    },
    followingUsername: {
      type: String,
      required: [true, "Followed username is required"],
      trim: true,
      lowercase: true,
      maxlength: 24,
    },
  },
  { timestamps: true, strict: true },
);

/** One edge per directed pair. */
followSchema.index(
  { followerId: 1, followingId: 1 },
  { unique: true, name: "one_follow_per_pair" },
);
/** "Followers of X" newest first. */
followSchema.index({ followingId: 1, createdAt: -1 });
/** "Following" list newest first. */
followSchema.index({ followerId: 1, createdAt: -1 });

followSchema.pre("validate", function (this: FollowDocument) {
  this.followerUsername = this.followerUsername.trim().toLowerCase();
  this.followingUsername = this.followingUsername.trim().toLowerCase();
  if (
    this.followerId !== null &&
    this.followingId !== null &&
    this.followerId.toString() === this.followingId.toString()
  ) {
    throw new Error("A member cannot follow themselves");
  }
});

/** Hydrated follow document. */
export type FollowDocument = InferSchemaType<typeof followSchema> & {
  _id: Types.ObjectId;
};

/** Client-safe follow edge. */
export interface PublicFollow {
  id: string;
  followerId: string;
  followerUsername: string;
  followingId: string;
  followingUsername: string;
  createdAt: string;
}

/** Projects a document onto its public shape. */
export function toPublicFollow(doc: FollowDocument): PublicFollow {
  return {
    id: doc._id.toString(),
    followerId: doc.followerId.toString(),
    followerUsername: doc.followerUsername,
    followingId: doc.followingId.toString(),
    followingUsername: doc.followingUsername,
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
  };
}

const FollowModel: Model<FollowDocument> =
  (models.Follow as Model<FollowDocument> | undefined) ??
  model<FollowDocument>("Follow", followSchema as unknown as Schema<FollowDocument>);

export { FollowModel as Follow, followSchema };
