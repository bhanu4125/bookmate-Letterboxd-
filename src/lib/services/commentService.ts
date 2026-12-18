import { ApiError } from "@/lib/api";
import {
  recordActivity,
  type ActivityStore,
} from "@/lib/services/activityService";
import {
  notifyFromActivityEvent,
  type NotificationStore,
} from "@/lib/services/notificationService";
import { connectDatabase } from "@/lib/db/connection";
import { Comment, toPublicComment } from "@/lib/db/models/comment";
import type { PublicComment } from "@/lib/db/models/comment";
import type { PublicReview } from "@/lib/db/models/review";
import type { ReviewStore } from "@/lib/services/reviewService";

/**
 * Comment service — threads on reviews.
 *
 * Rules: one nesting level (a reply's parent must be top-level),
 * authors edit/delete their own comments, and the parent review's
 * denormalised `commentsCount` moves with inserts/deletes when a
 * review store is supplied. Replying to your own review is allowed
 * (authors join their threads), as on Letterboxd.
 */

export const COMMENT_MAX_LENGTH = 2000;

/** Record handed to the store on insert. */
export interface NewComment {
  reviewId: string;
  userId: string;
  username: string;
  parentId: string | null;
  body: string;
}

/** Persistence seam for comments. */
export interface CommentStore {
  insert(record: NewComment): Promise<PublicComment>;
  find(commentId: string): Promise<PublicComment | null>;
  listByReview(reviewId: string, limit: number): Promise<PublicComment[]>;
  update(
    commentId: string,
    patch: Partial<NewComment> & { editedAt?: Date },
  ): Promise<PublicComment | null>;
  remove(commentId: string): Promise<boolean>;
  removeReplies(parentId: string): Promise<number>;
  /** Adjusts the denormalised like counter by `delta`, floored at 0. */
  adjustLikes(commentId: string, delta: number): Promise<PublicComment | null>;
}

/** A top-level comment with its replies attached. */
export interface ThreadedComment extends PublicComment {
  replies: PublicComment[];
}

/**
 * Threads a flat list: replies nest under their top-level parent;
 * orphans (parent deleted/missing) promote to top level so no
 * comment silently disappears from the conversation.
 */
export function buildThread(comments: readonly PublicComment[]): ThreadedComment[] {
  const byId = new Map(comments.map((c) => [c.id, c]));
  const roots: ThreadedComment[] = [];
  const rootById = new Map<string, ThreadedComment>();

  const chronological = [...comments].sort(
    (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt),
  );

  for (const comment of chronological) {
    if (comment.parentId === null || !byId.has(comment.parentId)) {
      const root: ThreadedComment = { ...comment, replies: [] };
      roots.push(root);
      rootById.set(comment.id, root);
    }
  }
  for (const comment of chronological) {
    if (comment.parentId !== null && byId.has(comment.parentId)) {
      const parent = byId.get(comment.parentId);
      // Replies-to-replies flatten onto their root instead of vanishing.
      const root =
        parent?.parentId !== null && parent?.parentId !== undefined
          ? rootById.get(parent.parentId)
          : rootById.get(comment.parentId);
      if (root !== undefined) {
        root.replies.push(comment);
      } else {
        roots.push({ ...comment, replies: [] });
        rootById.set(comment.id, roots[roots.length - 1] as ThreadedComment);
      }
    }
  }
  return roots;
}

/** Validates comment text; returns the trimmed body or throws 400. */
export function validateCommentBody(body: string): string {
  const trimmed = body.trim();
  if (trimmed === "") throw new ApiError("BAD_REQUEST", "Comment text is required");
  if (trimmed.length > COMMENT_MAX_LENGTH) {
    throw new ApiError(
      "BAD_REQUEST",
      `Comment is too long (${COMMENT_MAX_LENGTH} characters max)`,
    );
  }
  return trimmed;
}

/**
 * Posts a comment (or a one-level reply) on a review.
 * Keeps the review's comment counter in step via the review store.
 */
export async function createComment(
  author: { id: string; username: string },
  review: PublicReview,
  input: { body: string; parentId?: string | null },
  store: CommentStore = mongoCommentStore,
  reviewStore?: ReviewStore,
  activityStore?: ActivityStore,
  notificationStore?: NotificationStore,
): Promise<PublicComment> {
  const body = validateCommentBody(input.body);
  let parentId: string | null = null;

  if (input.parentId !== undefined && input.parentId !== null) {
    const parent = await store.find(input.parentId);
    if (parent === null || parent.reviewId !== review.id) {
      throw new ApiError("BAD_REQUEST", "Parent comment not found on this review");
    }
    if (parent.parentId !== null) {
      throw new ApiError("BAD_REQUEST", "Replies cannot be nested further");
    }
    parentId = parent.id;
  }

  const comment = await store.insert({
    reviewId: review.id,
    userId: author.id,
    username: author.username,
    parentId,
    body,
  });
  if (reviewStore !== undefined) {
    await reviewStore.adjustCounter(review.id, "commentsCount", 1);
  }
  if (activityStore !== undefined) {
    try {
      const event = await recordActivity(
        {
          type: "comment-created",
          actorId: author.id,
          actorUsername: author.username,
          subjectId: comment.id,
          subjectType: "comment",
          subjectTitle: review.title,
          bookWorkId: review.workId,
          recipientId: review.userId !== author.id ? review.userId : null,
        },
        activityStore,
      );
      if (notificationStore !== undefined) {
        await notifyFromActivityEvent(event, notificationStore);
      }
    } catch {
      // Best-effort fan-out (see readingLogService).
    }
  }
  return comment;
}

/** Lists a review's thread (one level deep), oldest first. */
export async function listThread(
  reviewId: string,
  store: CommentStore = mongoCommentStore,
  limit = 200,
): Promise<ThreadedComment[]> {
  const comments = await store.listByReview(reviewId, limit);
  return buildThread(comments);
}

/** Edits the author's own comment; stamps `editedAt`. */
export async function updateComment(
  userId: string,
  commentId: string,
  body: string,
  store: CommentStore = mongoCommentStore,
): Promise<PublicComment> {
  const existing = await store.find(commentId);
  if (existing === null) throw new ApiError("NOT_FOUND", "Comment not found");
  if (existing.userId !== userId) throw new ApiError("FORBIDDEN", "Not your comment");
  const updated = await store.update(commentId, {
    body: validateCommentBody(body),
    editedAt: new Date(),
  });
  if (updated === null) throw new ApiError("NOT_FOUND", "Comment not found");
  return updated;
}

/**
 * Deletes a comment and its replies (if top-level), adjusting the
 * review counter by the number actually removed. Returns the count.
 */
export async function deleteComment(
  userId: string,
  commentId: string,
  store: CommentStore = mongoCommentStore,
  reviewStore?: ReviewStore,
): Promise<number> {
  const existing = await store.find(commentId);
  if (existing === null) throw new ApiError("NOT_FOUND", "Comment not found");
  if (existing.userId !== userId) throw new ApiError("FORBIDDEN", "Not your comment");

  let removed = 0;
  if (existing.parentId === null) {
    removed += await store.removeReplies(existing.id);
  }
  await store.remove(existing.id);
  removed += 1;

  if (reviewStore !== undefined) {
    await reviewStore.adjustCounter(existing.reviewId, "commentsCount", -removed);
  }
  return removed;
}

// ── Stores ────────────────────────────────────────────────────────

let sequence = 0;

/** Deterministic in-memory store for tests. */
export function createInMemoryCommentStore(
  seed: PublicComment[] = [],
): CommentStore {
  const rows = new Map<string, PublicComment>(seed.map((c) => [c.id, c]));
  return {
    async insert(record) {
      sequence += 1;
      const now = new Date().toISOString();
      const id = `comment-${sequence.toString(36)}`;
      const comment: PublicComment = {
        id,
        reviewId: record.reviewId,
        userId: record.userId,
        username: record.username,
        parentId: record.parentId,
        body: record.body,
        likesCount: 0,
        isReply: record.parentId !== null,
        editedAt: null,
        profileUrl: `/${record.username}`,
        createdAt: now,
        updatedAt: now,
      };
      rows.set(id, comment);
      return comment;
    },
    async find(commentId) {
      return rows.get(commentId) ?? null;
    },
    async listByReview(reviewId, limit) {
      return [...rows.values()]
        .filter((c) => c.reviewId === reviewId)
        .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
        .slice(0, limit);
    },
    async update(commentId, patch) {
      const existing = rows.get(commentId);
      if (existing === undefined) return null;
      const updated: PublicComment = {
        ...existing,
        ...(patch.body !== undefined ? { body: patch.body } : {}),
        ...(patch.editedAt !== undefined
          ? { editedAt: patch.editedAt.toISOString() }
          : {}),
        updatedAt: new Date().toISOString(),
      };
      rows.set(commentId, updated);
      return updated;
    },
    async remove(commentId) {
      return rows.delete(commentId);
    },
    async removeReplies(parentId) {
      let removed = 0;
      for (const [id, comment] of [...rows.entries()]) {
        if (comment.parentId === parentId) {
          rows.delete(id);
          removed += 1;
        }
      }
      return removed;
    },
    async adjustLikes(commentId, delta) {
      const existing = rows.get(commentId);
      if (existing === undefined) return null;
      const updated = {
        ...existing,
        likesCount: Math.max(0, existing.likesCount + delta),
      };
      rows.set(commentId, updated);
      return updated;
    },
  };
}

/** Mongoose-backed store used by API routes and server pages. */
export const mongoCommentStore: CommentStore = {
  async insert(record) {
    await connectDatabase();
    const doc = await Comment.create(record);
    return toPublicComment(doc);
  },
  async find(commentId) {
    await connectDatabase();
    const doc = await Comment.findById(commentId).catch(() => null);
    return doc ? toPublicComment(doc) : null;
  },
  async listByReview(reviewId, limit) {
    await connectDatabase();
    const docs = await Comment.find({ reviewId })
      .sort({ createdAt: 1 })
      .limit(limit);
    return docs.map(toPublicComment);
  },
  async update(commentId, patch) {
    await connectDatabase();
    const doc = await Comment.findByIdAndUpdate(commentId, patch, { new: true });
    return doc ? toPublicComment(doc) : null;
  },
  async remove(commentId) {
    await connectDatabase();
    const result = await Comment.findByIdAndDelete(commentId);
    return result !== null;
  },
  async removeReplies(parentId) {
    await connectDatabase();
    const result = await Comment.deleteMany({ parentId });
    return result.deletedCount ?? 0;
  },
  async adjustLikes(commentId, delta) {
    await connectDatabase();
    const doc = await Comment.findByIdAndUpdate(
      commentId,
      { $inc: { likesCount: delta } },
      { new: true },
    );
    return doc ? toPublicComment(doc) : null;
  },
};
