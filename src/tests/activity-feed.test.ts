import { Types } from "mongoose";
import { describe, expect, it } from "vitest";

import type { PublicActivityEvent } from "@/lib/db/models/activityEvent";
import {
  createInMemoryActivityStore,
  recordActivity,
} from "@/lib/services/activityService";
import {
  feedEventTypes,
  getFeedForUser,
  getGlobalFeed,
  mergeFeedEvents,
  paginateFeed,
} from "@/lib/services/feedService";
import {
  createInMemoryFollowStore,
  toggleFollow,
} from "@/lib/services/followService";
import { createInMemoryReadingLogStore, createReadingLog } from "@/lib/services/readingLogService";
import { createLogSchema } from "@/lib/validators/logs";

const ME = { id: new Types.ObjectId().toString(), username: "bhanu4125" };
const YOU = { id: new Types.ObjectId().toString(), username: "reader2" };
const STRANGER = { id: new Types.ObjectId().toString(), username: "stranger" };

function event(partial: Partial<PublicActivityEvent> & { id: string }): PublicActivityEvent {
  return {
    type: "book-logged",
    actorId: YOU.id,
    actorUsername: "reader2",
    subjectId: "OL1W",
    subjectType: "book",
    subjectTitle: "First",
    bookWorkId: "OL1W",
    recipientId: null,
    createdAt: "2026-01-01T12:00:00.000Z",
    ...partial,
  };
}

describe("feed merge/pagination helpers", () => {
  it("merges streams deduped and newest-first", () => {
    const merged = mergeFeedEvents([
      [event({ id: "a", createdAt: "2026-01-01T12:00:00.000Z" })],
      [
        event({ id: "a", createdAt: "2026-01-01T12:00:00.000Z" }),
        event({ id: "b", createdAt: "2026-01-03T12:00:00.000Z" }),
        event({ id: "c", createdAt: "2026-01-02T12:00:00.000Z" }),
      ],
    ]);
    expect(merged.map((e) => e.id)).toEqual(["b", "c", "a"]);
  });

  it("paginates with an ISO cursor and reports the end", () => {
    const all = [
      event({ id: "e3", createdAt: "2026-01-03T12:00:00.000Z" }),
      event({ id: "e2", createdAt: "2026-01-02T12:00:00.000Z" }),
      event({ id: "e1", createdAt: "2026-01-01T12:00:00.000Z" }),
    ];
    const page1 = paginateFeed(all, { limit: 2 });
    expect(page1.events.map((e) => e.id)).toEqual(["e3", "e2"]);
    expect(page1.nextCursor).toBe("2026-01-02T12:00:00.000Z|e2");

    const page2 = paginateFeed(all, { limit: 2, cursor: page1.nextCursor ?? undefined });
    expect(page2.events.map((e) => e.id)).toEqual(["e1"]);
    expect(page2.nextCursor).toBeNull();
  });

  it("paginates exactly through same-millisecond events", () => {
    const stamp = "2026-01-02T12:00:00.000Z";
    const all = mergeFeedEvents([
      [event({ id: "b", createdAt: stamp }), event({ id: "a", createdAt: stamp }), event({ id: "c", createdAt: stamp })],
    ]);
    expect(all.map((e) => e.id)).toEqual(["c", "b", "a"]);
    const p1 = paginateFeed(all, { limit: 1 });
    const p2 = paginateFeed(all, { limit: 1, cursor: p1.nextCursor ?? undefined });
    const p3 = paginateFeed(all, { limit: 1, cursor: p2.nextCursor ?? undefined });
    expect(p1.events[0]?.id).toBe("c");
    expect(p2.events[0]?.id).toBe("b");
    expect(p3.events[0]?.id).toBe("a");
    expect(p3.nextCursor).toBeNull();
  });

  it("clamps limits and lists distinct types", () => {
    const all = [event({ id: "a" }), event({ id: "b", type: "review-liked" })];
    expect(paginateFeed(all, { limit: 0 }).events).toHaveLength(1);
    expect(paginateFeed(all, { limit: 500 }).events).toHaveLength(2);
    expect(feedEventTypes(all)).toEqual(["book-logged", "review-liked"]);
  });
});

describe("getFeedForUser", () => {
  async function setup() {
    const activityStore = createInMemoryActivityStore();
    const followStore = createInMemoryFollowStore();
    await toggleFollow(ME, YOU, followStore, createInMemoryActivityStore());

    await recordActivity(
      { type: "book-logged", actorId: YOU.id, actorUsername: "reader2", subjectId: "OL1W", subjectType: "book", subjectTitle: "First" },
      activityStore,
    );
    await recordActivity(
      { type: "book-logged", actorId: STRANGER.id, actorUsername: "stranger", subjectId: "OL2W", subjectType: "book", subjectTitle: "Stranger Book" },
      activityStore,
    );
    await recordActivity(
      { type: "review-created", actorId: ME.id, actorUsername: "bhanu4125", subjectId: "r1", subjectType: "review", subjectTitle: "Mine" },
      activityStore,
    );
    return { activityStore, followStore };
  }

  it("merges own + followed actors, excluding strangers", async () => {
    const { activityStore, followStore } = await setup();
    const feed = await getFeedForUser(ME.id, { activityStore, followStore });
    expect(feed.events.map((e) => e.subjectTitle)).toEqual(
      expect.arrayContaining(["First", "Mine"]),
    );
    expect(feed.events.some((e) => e.subjectTitle === "Stranger Book")).toBe(false);
  });

  it("excludes self events when includeSelf is false", async () => {
    const { activityStore, followStore } = await setup();
    const feed = await getFeedForUser(ME.id, { activityStore, followStore, includeSelf: false });
    expect(feed.events.map((e) => e.subjectTitle)).toEqual(["First"]);
  });

  it("cursor-paginates across pages", async () => {
    const { activityStore, followStore } = await setup();
    const page1 = await getFeedForUser(ME.id, { activityStore, followStore, limit: 1 });
    expect(page1.events).toHaveLength(1);
    expect(page1.nextCursor).toBeTruthy();
    const page2 = await getFeedForUser(ME.id, {
      activityStore,
      followStore,
      limit: 10,
      cursor: page1.nextCursor ?? undefined,
    });
    expect(page2.events).toHaveLength(1);
    expect(page2.events[0]?.id).not.toBe(page1.events[0]?.id);
  });

  it("returns empty feed for a user following nobody with no events", async () => {
    const feed = await getFeedForUser(STRANGER.id, {
      activityStore: createInMemoryActivityStore(),
      followStore: createInMemoryFollowStore(),
    });
    expect(feed).toEqual({ events: [], nextCursor: null });
  });

  it("global feed returns recent events across actors", async () => {
    const { activityStore } = await setup();
    const feed = await getGlobalFeed({ activityStore, limit: 10 });
    expect(feed.events).toHaveLength(3);
  });
});

describe("activity emission wiring", () => {
  it("logs emit book-logged events when an activity store is supplied", async () => {
    const logStore = createInMemoryReadingLogStore();
    const activityStore = createInMemoryActivityStore();
    await createReadingLog(
      ME,
      createLogSchema.parse({
        book: { workId: "OL27482W", title: "The Hobbit", authors: ["J.R.R. Tolkien"], coverId: null, coverImageUrl: null, firstPublishYear: 1937 },
        readDate: "2026-01-15",
        rating: 5,
        liked: true,
        tags: [],
        review: "",
        containsSpoiler: false,
        isRewatch: false,
      }),
      logStore,
      activityStore,
    );
    const events = await activityStore.listByActor(ME.id, 10);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ type: "book-logged", subjectTitle: "The Hobbit" });
  });

  it("logs emit nothing by default (no activity store)", async () => {
    const logStore = createInMemoryReadingLogStore();
    const activityStore = createInMemoryActivityStore();
    await createReadingLog(
      ME,
      createLogSchema.parse({
        book: { workId: "OL27482W", title: "The Hobbit", authors: [], coverId: null, coverImageUrl: null, firstPublishYear: null },
        readDate: "2026-01-15",
        rating: null,
        liked: false,
        tags: [],
        review: "",
        containsSpoiler: false,
        isRewatch: false,
      }),
      logStore,
    );
    expect(await activityStore.listRecent(10)).toEqual([]);
  });
});
