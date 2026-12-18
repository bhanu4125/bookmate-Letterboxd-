import { connectDatabase } from "@/lib/db/connection";
import { Like, toPublicLike } from "@/lib/db/models/like";
import type { LikeTargetType, PublicLike } from "@/lib/db/models/like";
import type { PublicComment } from "@/lib/db/models/comment";
import type { PublicReadingList } from "@/lib/db/models/readingList";
import type { PublicReview } from "@/lib/db/models/review";
import type { ReadingListStore } from "@/lib/services/listService";
import {
  mongoActivityStore,
  recordActivity,
  type ActivityStore,
} from "@/lib/services/activityService";
import {
  notifyFromActivityEvent,
  type NotificationStore,
} from "@/lib/services/notificationService";
import type { CommentStore } from "@/lib/services/commentService";
import type { ReviewStore } from "@/lib/services/reviewService";

/**
 * Like service — heart toggles for reviews and comments.
 *
 * One toggle implementation drives every target type: insert the
 * Like (unique per member/target) and bump the denormalised counter,
 * or delete it and step the counter down — floored at zero so a
 * drifted counter can never go negative. Liking records a
 * `review-liked` activity event and (for other people's content) a
 * recipient pointer the notification drawer (#063) will consume;
 * self-likes record the event but no recipient.
 */

/** Record handed to the store on insert. */
export interface NewLike {
  userId: string;
  username: string;
  targetType: LikeTargetType;
  targetId: string;
  targetAuthorId: string | null;
}

/** Persistence seam for likes. */
export interface LikeStore {
  insert(record: NewLike): Promise<PublicLike>;
  find(userId: string, targetType: LikeTargetType, targetId: string): Promise<PublicLike | null>;
  remove(likeId: string): Promise<boolean>;
  listByUser(userId: string, targetType: LikeTargetType, limit: number): Promise<PublicLike[]>;
  countForTarget(targetType: LikeTargetType, targetId: string): Promise<number>;
}

/** Outcome of a toggle: new state plus the (possibly updated) target. */
export interface ToggleResult<T> {
  liked: boolean;
  likeCount: number;
  target: T;
}

/** Generic toggle over any store/counter pair. */
async function toggleCore<T extends { likesCount: number }>(args: {
  user: { id: string; username: string };
  targetType: LikeTargetType;
  target: T;
  targetId: string;
  targetAuthorId: string;
  likeStore: LikeStore;
  adjust: (delta: number) => Promise<T | null>;
  onLiked: (user: { id: string; username: string }, target: T) => Promise<void>;
}): Promise<ToggleResult<T>> {
  const existing = await args.likeStore.find(args.user.id, args.targetType, args.targetId);
  if (existing !== null) {
    await args.likeStore.remove(existing.id);
    const updated = await args.adjust(-1);
    return {
      liked: false,
      likeCount: updated?.likesCount ?? Math.max(0, args.target.likesCount - 1),
      target: (updated ?? args.target) as T,
    };
  }
  await args.likeStore.insert({
    userId: args.user.id,
    username: args.user.username,
    targetType: args.targetType,
    targetId: args.targetId,
    targetAuthorId: args.targetAuthorId,
  });
  const updated = await args.adjust(1);
  const target = (updated ?? args.target) as T;
  await args.onLiked(args.user, target);
  return { liked: true, likeCount: target.likesCount, target };
}

/** Toggles a heart on a review; emits a `review-liked` activity event. */
export async function toggleReviewLike(
  user: { id: string; username: string },
  review: PublicReview,
  likeStore: LikeStore = mongoLikeStore,
  reviewStore?: ReviewStore,
  activityStore: ActivityStore = mongoActivityStore,
  notificationStore?: NotificationStore,
): Promise<ToggleResult<PublicReview>> {
  return toggleCore({
    user,
    targetType: "review",
    target: review,
    targetId: review.id,
    targetAuthorId: review.userId,
    likeStore,
    adjust: async (delta) =>
      reviewStore !== undefined
        ? reviewStore.adjustCounter(review.id, "likesCount", delta)
        : null,
    onLiked: async (liker, target) => {
      const event = await recordActivity(
        {
          type: "review-liked",
          actorId: liker.id,
          actorUsername: liker.username,
          subjectId: review.id,
          subjectType: "review",
          subjectTitle: review.title,
          bookWorkId: review.workId,
          recipientId: review.userId !== liker.id ? review.userId : null,
        },
        activityStore,
      );
      if (notificationStore !== undefined) {
        try {
          await notifyFromActivityEvent(event, notificationStore);
        } catch {
          // Best-effort inbox fan-out.
        }
      }
      void target;
    },
  });
}

/** Toggles a heart on a comment; review counters are untouched. */
export async function toggleCommentLike(
  user: { id: string; username: string },
  comment: PublicComment,
  likeStore: LikeStore = mongoLikeStore,
  commentStore?: CommentStore,
  activityStore: ActivityStore = mongoActivityStore,
): Promise<ToggleResult<PublicComment>> {
  return toggleCore({
    user,
    targetType: "comment",
    target: comment,
    targetId: comment.id,
    targetAuthorId: comment.userId,
    likeStore,
    adjust: async (delta) =>
      commentStore !== undefined
        ? commentStore.adjustLikes(comment.id, delta)
        : null,
    onLiked: async (liker) => {
      await recordActivity(
        {
          type: "review-liked",
          actorId: liker.id,
          actorUsername: liker.username,
          subjectId: comment.id,
          subjectType: "comment",
          subjectTitle: comment.body.slice(0, 80),
          recipientId: comment.userId !== liker.id ? comment.userId : null,
        },
        activityStore,
      );
      void comment;
    },
  });
}

/** Toggles a heart on a reading list; moves its `likesCount`. */
export async function toggleListLike(
  user: { id: string; username: string },
  list: PublicReadingList,
  likeStore: LikeStore = mongoLikeStore,
  listStore?: ReadingListStore,
): Promise<ToggleResult<PublicReadingList>> {
  return toggleCore({
    user,
    targetType: "list",
    target: list,
    targetId: list.id,
    targetAuthorId: list.ownerId,
    likeStore,
    adjust: async (delta) =>
      listStore !== undefined
        ? listStore.adjustCounter(list.id, "likesCount", delta)
        : null,
    onLiked: async () => undefined,
  });
}

/** Whether the member currently hearts the target. */
export async function hasLiked(
  userId: string,
  targetType: LikeTargetType,
  targetId: string,
  store: LikeStore = mongoLikeStore,
): Promise<boolean> {
  return (await store.find(userId, targetType, targetId)) !== null;
}

/** Ids of reviews the member currently hearts (newest first). */
export async function listLikedReviewIds(
  userId: string,
  store: LikeStore = mongoLikeStore,
  limit = 100,
): Promise<string[]> {
  const likes = await store.listByUser(userId, "review", limit);
  return likes.map((like) => like.targetId);
}

// ── Stores ────────────────────────────────────────────────────────

let sequence = 0;

/** Deterministic in-memory store for tests. */
export function createInMemoryLikeStore(seed: PublicLike[] = []): LikeStore {
  const rows = new Map<string, PublicLike>(seed.map((l) => [l.id, l]));
  return {
    async insert(record) {
      sequence += 1;
      const like: PublicLike = {
        id: `like-${sequence.toString(36)}`,
        userId: record.userId,
        username: record.username,
        targetType: record.targetType,
        targetId: record.targetId,
        targetAuthorId: record.targetAuthorId,
        createdAt: new Date().toISOString(),
      };
      rows.set(like.id, like);
      return like;
    },
    async find(userId, targetType, targetId) {
      for (const like of rows.values()) {
        if (like.userId === userId && like.targetType === targetType && like.targetId === targetId) {
          return like;
        }
      }
      return null;
    },
    async remove(likeId) {
      return rows.delete(likeId);
    },
    async listByUser(userId, targetType, limit) {
      return [...rows.values()]
        .filter((l) => l.userId === userId && l.targetType === targetType)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
        .slice(0, limit);
    },
    async countForTarget(targetType, targetId) {
      return [...rows.values()].filter(
        (l) => l.targetType === targetType && l.targetId === targetId,
      ).length;
    },
  };
}

/** Mongoose-backed store used by API routes and server pages. */
export const mongoLikeStore: LikeStore = {
  async insert(record) {
    await connectDatabase();
    const doc = await Like.create(record);
    return toPublicLike(doc);
  },
  async find(userId, targetType, targetId) {
    await connectDatabase();
    const doc = await Like.findOne({ userId, targetType, targetId });
    return doc ? toPublicLike(doc) : null;
  },
  async remove(likeId) {
    await connectDatabase();
    const result = await Like.findByIdAndDelete(likeId);
    return result !== null;
  },
  async listByUser(userId, targetType, limit) {
    await connectDatabase();
    const docs = await Like.find({ userId, targetType })
      .sort({ createdAt: -1 })
      .limit(limit);
    return docs.map(toPublicLike);
  },
  async countForTarget(targetType, targetId) {
    await connectDatabase();
    return Like.countDocuments({ targetType, targetId });
  },
};
