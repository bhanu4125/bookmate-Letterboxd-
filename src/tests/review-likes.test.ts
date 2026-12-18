import { Types } from "mongoose";
import { describe, expect, it } from "vitest";

import { ActivityEvent } from "@/lib/db/models/activityEvent";
import { Like } from "@/lib/db/models/like";
import type { PublicReview } from "@/lib/db/models/review";
import { createInMemoryActivityStore, listActorActivity } from "@/lib/services/activityService";
import { createInMemoryCommentStore } from "@/lib/services/commentService";
import {
  createInMemoryLikeStore,
  hasLiked,
  listLikedReviewIds,
  toggleCommentLike,
  toggleReviewLike,
} from "@/lib/services/likeService";
import { createInMemoryReviewStore } from "@/lib/services/reviewService";

const AUTHOR = { id: new Types.ObjectId().toString(), username: "bhanu4125" };
const FAN = { id: new Types.ObjectId().toString(), username: "fanreader" };

function review(overrides: Partial<PublicReview> = {}): PublicReview {
  return {
    id: "review-1",
    logId: "log-1",
    userId: AUTHOR.id,
    username: "bhanu4125",
    workId: "OL27482W",
    title: "The Hobbit",
    authors: ["J.R.R. Tolkien"],
    coverId: null,
    coverImageUrl: null,
    body: "A warm quest.",
    containsSpoiler: false,
    rating: 4.5,
    liked: true,
    tags: [],
    likesCount: 0,
    commentsCount: 0,
    wordCount: 3,
    reviewUrl: "/review/review-1",
    bookUrl: "/book/OL27482W",
    profileUrl: "/bhanu4125",
    createdAt: "2026-01-15T12:00:00.000Z",
    updatedAt: "2026-01-15T12:00:00.000Z",
    ...overrides,
  };
}

describe("like and activity schemas", () => {
  it("validates likes with typed targets", async () => {
    const like = new Like({
      userId: FAN.id,
      username: "FanReader",
      targetType: "review",
      targetId: new Types.ObjectId(),
      targetAuthorId: AUTHOR.id,
    }) as InstanceType<typeof Like> & { validate(): Promise<void> };
    await like.validate();
    expect(like.username).toBe("fanreader");

    const bad = new Like({
      userId: FAN.id,
      username: "fanreader",
      targetType: "banana",
      targetId: new Types.ObjectId(),
    }) as typeof like;
    await expect(bad.validate()).rejects.toThrow(/target/i);
  });

  it("registers the one-like unique compound index", () => {
    const indexes = Like.schema.indexes();
    const unique = indexes.find(([, opts]) => opts.unique === true);
    expect(Object.keys(unique?.[0] ?? {})).toEqual(["userId", "targetType", "targetId"]);
  });

  it("validates activity events and registers feed indexes", async () => {
    const event = new ActivityEvent({
      type: "review-liked",
      actorId: FAN.id,
      actorUsername: "FanReader",
      subjectId: "review-1",
      subjectType: "review",
      subjectTitle: "The Hobbit",
      recipientId: AUTHOR.id,
    }) as InstanceType<typeof ActivityEvent> & { validate(): Promise<void> };
    await event.validate();
    expect(event.actorUsername).toBe("fanreader");
    const keys = ActivityEvent.schema.indexes().map(([f]) => Object.keys(f));
    expect(keys).toEqual(
      expect.arrayContaining([
        ["actorId", "createdAt"],
        ["recipientId", "createdAt"],
      ]),
    );
  });
});

describe("toggleReviewLike", () => {
  it("likes, unlikes, and moves the counter both ways", async () => {
    const likeStore = createInMemoryLikeStore();
    const reviewStore = createInMemoryReviewStore([review()]);
    const activityStore = createInMemoryActivityStore();
    const target = review();

    const liked = await toggleReviewLike(FAN, target, likeStore, reviewStore, activityStore);
    expect(liked.liked).toBe(true);
    expect(liked.likeCount).toBe(1);
    expect(await hasLiked(FAN.id, "review", target.id, likeStore)).toBe(true);
    expect(await listLikedReviewIds(FAN.id, likeStore)).toEqual([target.id]);

    const unliked = await toggleReviewLike(FAN, liked.target, likeStore, reviewStore, activityStore);
    expect(unliked.liked).toBe(false);
    expect(unliked.likeCount).toBe(0);
    expect(await hasLiked(FAN.id, "review", target.id, likeStore)).toBe(false);
  });

  it("records a review-liked activity event with the author as recipient", async () => {
    const likeStore = createInMemoryLikeStore();
    const reviewStore = createInMemoryReviewStore([review()]);
    const activityStore = createInMemoryActivityStore();
    await toggleReviewLike(FAN, review(), likeStore, reviewStore, activityStore);

    const events = await activityStore.listByRecipient(AUTHOR.id, 10);
    expect(events).toHaveLength(1);
    expect(events[0]?.type).toBe("review-liked");
    expect(events[0]?.actorUsername).toBe("fanreader");
    expect(events[0]?.bookWorkId).toBe("OL27482W");
  });

  it("records no recipient for self-likes", async () => {
    const likeStore = createInMemoryLikeStore();
    const reviewStore = createInMemoryReviewStore([review()]);
    const activityStore = createInMemoryActivityStore();
    await toggleReviewLike(AUTHOR, review(), likeStore, reviewStore, activityStore);
    const mine = await listActorActivity(AUTHOR.id, 10, activityStore);
    expect(mine).toHaveLength(1);
    expect(mine[0]?.recipientId).toBeNull();
  });

  it("floors the counter at zero when unliking a drifted target", async () => {
    const likeStore = createInMemoryLikeStore();
    const reviewStore = createInMemoryReviewStore([review({ likesCount: 0 })]);
    const activityStore = createInMemoryActivityStore();
    const liked = await toggleReviewLike(FAN, review(), likeStore, reviewStore, activityStore);
    // Simulate counter drift, then unlike: count must not go negative.
    await reviewStore.adjustCounter("review-1", "likesCount", -1);
    const unliked = await toggleReviewLike(FAN, liked.target, likeStore, reviewStore, activityStore);
    expect(unliked.likeCount).toBe(0);
  });

  it("keeps likes per-member (two fans = two hearts)", async () => {
    const likeStore = createInMemoryLikeStore();
    const reviewStore = createInMemoryReviewStore([review()]);
    const activityStore = createInMemoryActivityStore();
    const second = { id: new Types.ObjectId().toString(), username: "secondfan" };
    await toggleReviewLike(FAN, review(), likeStore, reviewStore, activityStore);
    const result = await toggleReviewLike(second, review(), likeStore, reviewStore, activityStore);
    // Second fan liked the stored review whose counter is now 1.
    expect(result.likeCount).toBe(2);
    expect(await likeStore.countForTarget("review", "review-1")).toBe(2);
  });
});

describe("toggleCommentLike", () => {
  it("toggles comment hearts without touching review counters", async () => {
    const likeStore = createInMemoryLikeStore();
    const commentStore = createInMemoryCommentStore();
    const activityStore = createInMemoryActivityStore();
    const comment = await commentStore.insert({
      reviewId: "review-1",
      userId: AUTHOR.id,
      username: "bhanu4125",
      parentId: null,
      body: "Nice point.",
    });
    const liked = await toggleCommentLike(FAN, comment, likeStore, commentStore, activityStore);
    expect(liked.liked).toBe(true);
    expect(liked.target.likesCount).toBe(1);
    const unliked = await toggleCommentLike(FAN, liked.target, likeStore, commentStore, activityStore);
    expect(unliked.liked).toBe(false);
    expect(unliked.target.likesCount).toBe(0);
  });
});
