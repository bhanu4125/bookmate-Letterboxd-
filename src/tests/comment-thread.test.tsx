import { renderToStaticMarkup } from "react-dom/server";
import { Types } from "mongoose";
import { describe, expect, it, vi } from "vitest";

import { CommentThread } from "@/components/log/CommentThread";
import { Comment } from "@/lib/db/models/comment";
import type { PublicComment } from "@/lib/db/models/comment";
import {
  buildThread,
  createComment,
  createInMemoryCommentStore,
  deleteComment,
  listThread,
  updateComment,
  validateCommentBody,
} from "@/lib/services/commentService";
import { createInMemoryReviewStore } from "@/lib/services/reviewService";
import type { PublicReview } from "@/lib/db/models/review";

const AUTHOR = { id: new Types.ObjectId().toString(), username: "bhanu4125" };
const OTHER = { id: new Types.ObjectId().toString(), username: "reader2" };

const REVIEW: PublicReview = {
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
};

function pub(partial: Partial<PublicComment>): PublicComment {
  return {
    id: "c1",
    reviewId: "review-1",
    userId: AUTHOR.id,
    username: "bhanu4125",
    parentId: null,
    body: "text",
    likesCount: 0,
    isReply: false,
    editedAt: null,
    profileUrl: "/bhanu4125",
    createdAt: "2026-01-15T12:00:00.000Z",
    updatedAt: "2026-01-15T12:00:00.000Z",
    ...partial,
  };
}

describe("comment schema", () => {
  it("validates and normalises", async () => {
    const comment = new Comment({
      reviewId: new Types.ObjectId(),
      userId: AUTHOR.id,
      username: "Bhanu4125",
      body: "  Loved this take. ",
    }) as InstanceType<typeof Comment> & { validate(): Promise<void> };
    await comment.validate();
    expect(comment.body).toBe("Loved this take.");
    expect(comment.isReply).toBe(false);
  });

  it("rejects empty and over-long bodies", async () => {
    const base = {
      reviewId: new Types.ObjectId(),
      userId: AUTHOR.id,
      username: "bhanu4125",
    };
    await expect(
      new Comment({ ...base, body: "  " }).validate(),
    ).rejects.toThrow(/required/i);
    await expect(
      new Comment({ ...base, body: "x".repeat(2001) }).validate(),
    ).rejects.toThrow(/too long/i);
  });

  it("registers thread indexes", () => {
    const keys = Comment.schema.indexes().map(([f]) => Object.keys(f));
    expect(keys).toEqual(
      expect.arrayContaining([
        ["reviewId", "createdAt"],
        ["parentId", "createdAt"],
        ["userId", "createdAt"],
      ]),
    );
  });
});

describe("comment service", () => {
  it("posts top-level comments and replies, tracking the review counter", async () => {
    const store = createInMemoryCommentStore();
    const reviewStore = createInMemoryReviewStore([REVIEW]);
    const top = await createComment(AUTHOR, REVIEW, { body: "Great point." }, store, reviewStore);
    const reply = await createComment(
      OTHER,
      REVIEW,
      { body: "Agreed!", parentId: top.id },
      store,
      reviewStore,
    );
    expect(reply.isReply).toBe(true);
    expect(reply.parentId).toBe(top.id);
    const review = await reviewStore.find(REVIEW.id);
    expect(review?.commentsCount).toBe(2);
  });

  it("rejects deep nesting, foreign parents, and empty bodies", async () => {
    const store = createInMemoryCommentStore();
    const top = await createComment(AUTHOR, REVIEW, { body: "Top." }, store);
    const reply = await createComment(
      OTHER,
      REVIEW,
      { body: "Reply.", parentId: top.id },
      store,
    );
    await expect(
      createComment(AUTHOR, REVIEW, { body: "Too deep", parentId: reply.id }, store),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(
      createComment(AUTHOR, REVIEW, { body: "Orphan", parentId: "missing" }, store),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(() => validateCommentBody("   ")).toThrow(/required/i);
    expect(() => validateCommentBody("x".repeat(2001))).toThrow(/too long/i);
  });

  it("builds threads, promoting orphans and flattening deep replies", () => {
    const thread = buildThread([
      pub({ id: "r1", parentId: "c1", body: "reply", createdAt: "2026-01-15T12:01:00.000Z" }),
      pub({ id: "c1", body: "root" }),
      pub({ id: "orphan", parentId: "gone", createdAt: "2026-01-15T12:02:00.000Z" }),
      pub({ id: "deep", parentId: "r1", createdAt: "2026-01-15T12:03:00.000Z" }),
    ]);
    expect(thread.map((c) => c.id)).toEqual(["c1", "orphan"]);
    expect(thread[0]?.replies.map((r) => r.id)).toEqual(["r1", "deep"]);
  });

  it("edits and deletes with ownership, cascading replies and counter steps", async () => {
    const store = createInMemoryCommentStore();
    const reviewStore = createInMemoryReviewStore([REVIEW]);
    const top = await createComment(AUTHOR, REVIEW, { body: "Mine." }, store, reviewStore);
    await createComment(OTHER, REVIEW, { body: "Reply.", parentId: top.id }, store, reviewStore);

    await expect(updateComment(OTHER.id, top.id, "Hijack", store)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    const edited = await updateComment(AUTHOR.id, top.id, "Mine, edited.", store);
    expect(edited.body).toBe("Mine, edited.");
    expect(edited.editedAt).not.toBeNull();

    const removed = await deleteComment(AUTHOR.id, top.id, store, reviewStore);
    expect(removed).toBe(2);
    const thread = await listThread(REVIEW.id, store);
    expect(thread).toHaveLength(0);
    const review = await reviewStore.find(REVIEW.id);
    expect(review?.commentsCount).toBe(0);
  });
});

describe("CommentThread component", () => {
  it("renders roots, indented replies, and the composer", () => {
    const thread = buildThread([
      pub({ id: "c1", body: "Root thought" }),
      pub({ id: "r1", parentId: "c1", body: "Reply thought", userId: OTHER.id, username: "reader2" }),
    ]);
    const html = renderToStaticMarkup(
      <CommentThread thread={thread} currentUserId={AUTHOR.id} onPost={vi.fn()} onDelete={vi.fn()} />,
    );
    expect(html).toContain("Root thought");
    expect(html).toContain("Reply thought");
    expect(html).toContain("Comments");
    expect(html).toContain("Join the conversation");
    expect(html).toContain("Delete");
  });

  it("renders an honest empty state", () => {
    const html = renderToStaticMarkup(<CommentThread thread={[]} />);
    expect(html).toContain("No comments yet");
  });
});
