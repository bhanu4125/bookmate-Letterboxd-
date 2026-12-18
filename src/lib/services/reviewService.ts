import { ApiError } from "@/lib/api";
import {
  recordActivity,
  type ActivityStore,
} from "@/lib/services/activityService";
import { connectDatabase } from "@/lib/db/connection";
import { Review, toPublicReview } from "@/lib/db/models/review";
import type { PublicReview } from "@/lib/db/models/review";
import type { PublicReadingLog } from "@/lib/db/models/readingLog";
import type { ReadingLogStore } from "@/lib/services/readingLogService";
import {
  createReadingLog,
  normalizeTags,
} from "@/lib/services/readingLogService";
import type { CreateLogInput } from "@/lib/validators/logs";
import type { CreateReviewInput, UpdateReviewInput } from "@/lib/validators/reviews";

/**
 * Review service — create/edit/delete for the prose attached to logs.
 *
 * A review is born from a log (usually the text typed into the Log
 * modal), inherits the log's book snapshot and rating, and stays
 * linked both ways: `Review.logId` → log, `ReadingLog.reviewId` →
 * review. Ownership is checked against the log's author; the
 * one-review-per-log rule surfaces as 409. Persistence sits behind a
 * store seam mirroring `readingLogService`.
 */

/** Record handed to the store on insert. */
export interface NewReview {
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
}

/** Persistence seam for reviews. */
export interface ReviewStore {
  insert(record: NewReview): Promise<PublicReview>;
  find(reviewId: string): Promise<PublicReview | null>;
  findByLogId(logId: string): Promise<PublicReview | null>;
  listByUser(userId: string, limit: number): Promise<PublicReview[]>;
  listByWork(workId: string, limit: number): Promise<PublicReview[]>;
  update(reviewId: string, patch: Partial<NewReview>): Promise<PublicReview | null>;
  remove(reviewId: string): Promise<boolean>;
  /** Adjusts a denormalised counter (likes/comments) by `delta`. */
  adjustCounter(
    reviewId: string,
    field: "likesCount" | "commentsCount",
    delta: number,
  ): Promise<PublicReview | null>;
}

/** Builds the store record for a review written against `log`. */
export function toNewReview(log: PublicReadingLog, input: CreateReviewInput): NewReview {
  const body = input.body.trim();
  return {
    logId: log.id,
    userId: log.userId,
    username: log.username,
    workId: log.workId,
    title: log.title,
    authors: [...log.authors],
    coverId: log.coverId,
    coverImageUrl: log.coverImageUrl,
    body,
    containsSpoiler: body === "" ? false : input.containsSpoiler,
    rating: log.rating,
    liked: log.liked,
    tags: normalizeTags(input.tags),
  };
}

/**
 * Creates the review for a log, enforcing ownership and the
 * one-review-per-log rule, then links the log back to the review.
 */
export async function createReviewForLog(
  userId: string,
  log: PublicReadingLog,
  input: CreateReviewInput,
  reviewStore: ReviewStore = mongoReviewStore,
  logStore?: ReadingLogStore,
  activityStore?: ActivityStore,
): Promise<PublicReview> {
  if (log.userId !== userId) {
    throw new ApiError("FORBIDDEN", "You can only review your own logs");
  }
  if (input.body.trim() === "") {
    throw new ApiError("BAD_REQUEST", "Review text is required");
  }
  const existing = await reviewStore.findByLogId(log.id);
  if (existing !== null) {
    throw new ApiError("CONFLICT", "This log already has a review", {
      existingReviewId: existing.id,
    });
  }
  const review = await reviewStore.insert(toNewReview(log, input));
  if (logStore !== undefined) {
    await logStore.attachReview(log.id, review.id);
  }
  if (activityStore !== undefined) {
    try {
      await recordActivity(
        {
          type: "review-created",
          actorId: log.userId,
          actorUsername: log.username,
          subjectId: review.id,
          subjectType: "review",
          subjectTitle: log.title,
          bookWorkId: log.workId,
          recipientId: null,
        },
        activityStore,
      );
    } catch {
      // Best-effort fan-out (see readingLogService).
    }
  }
  return review;
}

/** Creates a log entry plus its review in one operation (LogBookModal path). */
export async function createLogAndReview(
  user: { id: string; username: string },
  input: CreateLogInput,
  logStore: ReadingLogStore,
  reviewStore: ReviewStore = mongoReviewStore,
): Promise<{ log: PublicReadingLog; review: PublicReview | null }> {
  const log = await createReadingLog(user, input, logStore);
  if (input.review.trim() === "") {
    return { log, review: null };
  }
  const review = await createReviewForLog(
    user.id,
    log,
    {
      logId: log.id,
      body: input.review,
      containsSpoiler: input.containsSpoiler,
      tags: input.tags,
    },
    reviewStore,
    logStore,
  );
  const linked = await logStore.find(log.id);
  return { log: linked ?? log, review };
}

/** Loads a review or throws 404. */
export async function getReview(
  reviewId: string,
  store: ReviewStore = mongoReviewStore,
): Promise<PublicReview> {
  const review = await store.find(reviewId);
  if (review === null) throw new ApiError("NOT_FOUND", "Review not found");
  return review;
}

/** Edits a review the caller owns. */
export async function updateReview(
  userId: string,
  reviewId: string,
  input: UpdateReviewInput,
  store: ReviewStore = mongoReviewStore,
): Promise<PublicReview> {
  const existing = await getReview(reviewId, store);
  if (existing.userId !== userId) {
    throw new ApiError("FORBIDDEN", "Not your review");
  }
  const patch: Partial<NewReview> = {};
  if (input.body !== undefined) {
    const body = input.body.trim();
    if (body === "") throw new ApiError("BAD_REQUEST", "Review text is required");
    patch.body = body;
    // Clearing the text clears the spoiler flag with it.
    patch.containsSpoiler = input.containsSpoiler ?? false;
  } else if (input.containsSpoiler !== undefined) {
    patch.containsSpoiler = input.containsSpoiler;
  }
  if (input.tags !== undefined) patch.tags = normalizeTags(input.tags);
  const updated = await store.update(reviewId, patch);
  if (updated === null) throw new ApiError("NOT_FOUND", "Review not found");
  return updated;
}

/** Deletes a review the caller owns and unlinks its log. */
export async function deleteReview(
  userId: string,
  reviewId: string,
  store: ReviewStore = mongoReviewStore,
  logStore?: ReadingLogStore,
): Promise<void> {
  const existing = await getReview(reviewId, store);
  if (existing.userId !== userId) {
    throw new ApiError("FORBIDDEN", "Not your review");
  }
  await store.remove(reviewId);
  if (logStore !== undefined) {
    await logStore.attachReview(existing.logId, null);
  }
}

/** Sorts reviews most-liked first, newest as tie-break (popular rail). */
export function sortByPopularity(reviews: readonly PublicReview[]): PublicReview[] {
  return [...reviews].sort(
    (a, b) => b.likesCount - a.likesCount || Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
}

// ── Stores ────────────────────────────────────────────────────────

let sequence = 0;

/** Deterministic in-memory store for tests. */
export function createInMemoryReviewStore(
  seed: PublicReview[] = [],
): ReviewStore {
  const rows = new Map<string, PublicReview>(seed.map((r) => [r.id, r]));
  return {
    async insert(record) {
      sequence += 1;
      const now = new Date().toISOString();
      const id = `review-${sequence.toString(36)}-${record.workId}`;
      const words = record.body.trim() === "" ? 0 : record.body.trim().split(/\s+/).length;
      const review: PublicReview = {
        id,
        logId: record.logId,
        userId: record.userId,
        username: record.username,
        workId: record.workId,
        title: record.title,
        authors: [...record.authors],
        coverId: record.coverId,
        coverImageUrl: record.coverImageUrl,
        body: record.body,
        containsSpoiler: record.containsSpoiler,
        rating: record.rating,
        liked: record.liked,
        tags: [...record.tags],
        likesCount: 0,
        commentsCount: 0,
        wordCount: words,
        reviewUrl: `/review/${id}`,
        bookUrl: `/book/${record.workId}`,
        profileUrl: `/${record.username}`,
        createdAt: now,
        updatedAt: now,
      };
      rows.set(id, review);
      return review;
    },
    async find(reviewId) {
      return rows.get(reviewId) ?? null;
    },
    async findByLogId(logId) {
      for (const review of rows.values()) {
        if (review.logId === logId) return review;
      }
      return null;
    },
    async listByUser(userId, limit) {
      return [...rows.values()]
        .filter((r) => r.userId === userId)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
        .slice(0, limit);
    },
    async listByWork(workId, limit) {
      return [...rows.values()]
        .filter((r) => r.workId === workId)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
        .slice(0, limit);
    },
    async update(reviewId, patch) {
      const existing = rows.get(reviewId);
      if (existing === undefined) return null;
      const updated: PublicReview = {
        ...existing,
        ...(patch.body !== undefined ? { body: patch.body } : {}),
        ...(patch.body !== undefined
          ? {
              wordCount:
                patch.body.trim() === "" ? 0 : patch.body.trim().split(/\s+/).length,
            }
          : {}),
        ...(patch.containsSpoiler !== undefined
          ? { containsSpoiler: patch.containsSpoiler }
          : {}),
        ...(patch.tags !== undefined ? { tags: patch.tags } : {}),
        updatedAt: new Date().toISOString(),
      };
      rows.set(reviewId, updated);
      return updated;
    },
    async remove(reviewId) {
      return rows.delete(reviewId);
    },
    async adjustCounter(reviewId, field, delta) {
      const existing = rows.get(reviewId);
      if (existing === undefined) return null;
      const updated = {
        ...existing,
        [field]: Math.max(0, existing[field] + delta),
      };
      rows.set(reviewId, updated);
      return updated;
    },
  };
}

/** Mongoose-backed store used by API routes and server pages. */
export const mongoReviewStore: ReviewStore = {
  async insert(record) {
    await connectDatabase();
    const doc = await Review.create(record);
    return toPublicReview(doc);
  },
  async find(reviewId) {
    await connectDatabase();
    const doc = await Review.findById(reviewId).catch(() => null);
    return doc ? toPublicReview(doc) : null;
  },
  async findByLogId(logId) {
    await connectDatabase();
    const doc = await Review.findOne({ logId });
    return doc ? toPublicReview(doc) : null;
  },
  async listByUser(userId, limit) {
    await connectDatabase();
    const docs = await Review.find({ userId }).sort({ createdAt: -1 }).limit(limit);
    return docs.map(toPublicReview);
  },
  async listByWork(workId, limit) {
    await connectDatabase();
    const docs = await Review.find({ workId }).sort({ createdAt: -1 }).limit(limit);
    return docs.map(toPublicReview);
  },
  async update(reviewId, patch) {
    await connectDatabase();
    const doc = await Review.findByIdAndUpdate(reviewId, patch, { new: true });
    return doc ? toPublicReview(doc) : null;
  },
  async remove(reviewId) {
    await connectDatabase();
    const result = await Review.findByIdAndDelete(reviewId);
    return result !== null;
  },
  async adjustCounter(reviewId, field, delta) {
    await connectDatabase();
    const doc = await Review.findByIdAndUpdate(
      reviewId,
      { $inc: { [field]: delta } },
      { new: true },
    );
    return doc ? toPublicReview(doc) : null;
  },
};
