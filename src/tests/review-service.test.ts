import { Types } from "mongoose";
import { describe, expect, it } from "vitest";

import {
  Review,
  countWords,
  readingTimeMinutes,
  toPublicReview,
} from "@/lib/db/models/review";
import {
  createInMemoryReadingLogStore,
  createReadingLog,
} from "@/lib/services/readingLogService";
import {
  createInMemoryReviewStore,
  createLogAndReview,
  createReviewForLog,
  deleteReview,
  getReview,
  sortByPopularity,
  updateReview,
} from "@/lib/services/reviewService";
import { createLogSchema } from "@/lib/validators/logs";

const USER = { id: new Types.ObjectId().toString(), username: "bhanu4125" };
const OTHER_ID = new Types.ObjectId().toString();

function logPayload(overrides: Record<string, unknown> = {}) {
  return createLogSchema.parse({
    book: {
      workId: "OL27482W",
      title: "The Hobbit",
      authors: ["J.R.R. Tolkien"],
      coverId: 14627509,
      coverImageUrl: null,
      firstPublishYear: 1937,
    },
    readDate: "2026-01-15",
    rating: 4.5,
    liked: true,
    tags: ["fantasy"],
    ...overrides,
  });
}

async function makeLog(store = createInMemoryReadingLogStore()) {
  const log = await createReadingLog(USER, logPayload(), store);
  return { log, store };
}

describe("review schema", () => {
  function makeReview(overrides: Record<string, unknown> = {}) {
    return new Review({
      logId: new Types.ObjectId(),
      userId: USER.id,
      username: "Bhanu4125",
      workId: "OL27482W",
      title: "The Hobbit",
      authors: ["J.R.R. Tolkien"],
      body: "A warm quest there and back again.",
      rating: 4.5,
      tags: ["Fantasy"],
      ...overrides,
    }) as InstanceType<typeof Review> & { validate(): Promise<void> };
  }

  it("validates, trims, and exposes urls/wordCount", async () => {
    const review = makeReview({ body: "  One two three four  " });
    await review.validate();
    expect(review.username).toBe("bhanu4125");
    expect(review.wordCount).toBe(4);
    expect(review.reviewUrl).toBe(`/review/${review._id.toString()}`);
    expect(review.bookUrl).toBe("/book/OL27482W");
    const pub = toPublicReview(review);
    expect(pub.wordCount).toBe(4);
    expect(pub).not.toHaveProperty("_id");
  });

  it("rejects empty bodies, bad work ids, and off-grid ratings", async () => {
    await expect(makeReview({ body: "   " }).validate()).rejects.toThrow(/required/i);
    await expect(makeReview({ workId: "nope" }).validate()).rejects.toThrow(/work id/i);
    await expect(makeReview({ rating: 3.3 }).validate()).rejects.toThrow(/half-star/i);
    await makeReview({ rating: null }).validate();
  });

  it("registers the review indexes", () => {
    const keys = Review.schema.indexes().map(([f]) => Object.keys(f));
    expect(keys).toEqual(
      expect.arrayContaining([
        ["userId", "createdAt"],
        ["workId", "createdAt"],
        ["likesCount", "createdAt"],
      ]),
    );
  });

  it("counts words and reading time", () => {
    expect(countWords("")).toBe(0);
    expect(countWords("  a  b\nc ")).toBe(3);
    expect(readingTimeMinutes(0)).toBe(0);
    expect(readingTimeMinutes(50)).toBe(1);
    expect(readingTimeMinutes(450)).toBe(3);
  });
});

describe("review service", () => {
  it("creates a review from a log and links both ways", async () => {
    const { log, store: logStore } = await makeLog();
    const reviewStore = createInMemoryReviewStore();
    const review = await createReviewForLog(
      USER.id,
      log,
      { logId: log.id, body: "Loved the riddles.", containsSpoiler: true, tags: ["Cozy"] },
      reviewStore,
      logStore,
    );
    expect(review.title).toBe("The Hobbit");
    expect(review.rating).toBe(4.5);
    expect(review.containsSpoiler).toBe(true);
    expect(review.tags).toEqual(["cozy"]);
    const linkedLog = await logStore.find(log.id);
    expect(linkedLog?.hasReview).toBe(true);
    expect(linkedLog?.reviewId).toBe(review.id);
  });

  it("enforces ownership, non-empty body, and one review per log", async () => {
    const { log, store: logStore } = await makeLog();
    const reviewStore = createInMemoryReviewStore();
    await expect(
      createReviewForLog(
        OTHER_ID,
        log,
        { logId: log.id, body: "Hi", containsSpoiler: false, tags: [] },
        reviewStore,
        logStore,
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      createReviewForLog(
        USER.id,
        log,
        { logId: log.id, body: "  ", containsSpoiler: false, tags: [] },
        reviewStore,
        logStore,
      ),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    await createReviewForLog(
      USER.id,
      log,
      { logId: log.id, body: "First take.", containsSpoiler: false, tags: [] },
      reviewStore,
      logStore,
    );
    await expect(
      createReviewForLog(
        USER.id,
        log,
        { logId: log.id, body: "Second.", containsSpoiler: false, tags: [] },
        reviewStore,
        logStore,
      ),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("creates a log and review in one call from the Log modal payload", async () => {
    const logStore = createInMemoryReadingLogStore();
    const reviewStore = createInMemoryReviewStore();
    const { log, review } = await createLogAndReview(
      USER,
      logPayload({ review: "There and back again.", containsSpoiler: false }),
      logStore,
      reviewStore,
    );
    expect(review?.body).toBe("There and back again.");
    expect(log.hasReview).toBe(true);

    const bare = await createLogAndReview(
      USER,
      logPayload({ readDate: "2026-01-16" }),
      logStore,
      reviewStore,
    );
    expect(bare.review).toBeNull();
  });

  it("edits and deletes only the author's review, unlinking the log", async () => {
    const { log, store: logStore } = await makeLog();
    const reviewStore = createInMemoryReviewStore();
    const review = await createReviewForLog(
      USER.id,
      log,
      { logId: log.id, body: "Draft thoughts here.", containsSpoiler: true, tags: [] },
      reviewStore,
      logStore,
    );

    await expect(
      updateReview(OTHER_ID, review.id, { body: "Hijacked." }, reviewStore),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    const updated = await updateReview(
      USER.id,
      review.id,
      { body: "Final thoughts here now.", containsSpoiler: false },
      reviewStore,
    );
    expect(updated.body).toBe("Final thoughts here now.");
    expect(updated.wordCount).toBe(4);
    expect(updated.containsSpoiler).toBe(false);

    await expect(getReview("missing", reviewStore)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    await deleteReview(USER.id, review.id, reviewStore, logStore);
    const unlinked = await logStore.find(log.id);
    expect(unlinked?.hasReview).toBe(false);
    expect(unlinked?.reviewId).toBeNull();
  });

  it("adjusts counters and ranks by popularity", async () => {
    const { log } = await makeLog();
    const reviewStore = createInMemoryReviewStore();
    const review = await createReviewForLog(
      USER.id,
      log,
      { logId: log.id, body: "Popular take.", containsSpoiler: false, tags: [] },
      reviewStore,
    );
    await reviewStore.adjustCounter(review.id, "likesCount", 5);
    await reviewStore.adjustCounter(review.id, "likesCount", -99);
    const after = await reviewStore.find(review.id);
    expect(after?.likesCount).toBe(0);

    const ranked = sortByPopularity([
      { ...review, id: "a", likesCount: 2 },
      { ...review, id: "b", likesCount: 9 },
    ]);
    expect(ranked.map((r) => r.id)).toEqual(["b", "a"]);
  });
});
