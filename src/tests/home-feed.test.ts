import { describe, expect, it } from "vitest";

import {
  decodeFeedCursor,
  encodeFeedCursor,
  feedCursorHref,
  parseFeedCursorParam,
} from "@/lib/services/feedService";
import type { PublicActivityEvent } from "@/lib/db/models/activityEvent";

function event(partial: Partial<PublicActivityEvent> = {}): PublicActivityEvent {
  return {
    id: "evt-1",
    type: "book-logged",
    actorId: "user-2",
    actorUsername: "reader2",
    subjectId: "OL1W",
    subjectType: "book",
    subjectTitle: "The Hobbit",
    bookWorkId: "OL1W",
    recipientId: null,
    createdAt: "2026-01-15T12:00:00.000Z",
    ...partial,
  };
}

describe("feed cursor helpers", () => {
  it("round-trips (timestamp, id) tuples, even with pipes in ids", () => {
    const cursor = encodeFeedCursor(event({ id: "evt|with-pipe" }));
    expect(cursor).toBe("2026-01-15T12:00:00.000Z|evt|with-pipe");
    expect(decodeFeedCursor(cursor)).toEqual({
      timestamp: "2026-01-15T12:00:00.000Z",
      id: "evt|with-pipe",
    });
    expect(decodeFeedCursor("2026-01-15T12:00:00.000Z")).toBeNull();
    expect(decodeFeedCursor("|x")).toBeNull();
  });

  it("parses ?cursor= params defensively", () => {
    expect(parseFeedCursorParam(undefined)).toBeUndefined();
    expect(parseFeedCursorParam("")).toBeUndefined();
    expect(parseFeedCursorParam(["abc|evt"])).toBe("abc|evt");
    expect(parseFeedCursorParam("x".repeat(500))).toHaveLength(128);
  });

  it("builds encoded load-more hrefs", () => {
    expect(feedCursorHref("2026-01-15T12:00:00.000Z|evt 1")).toBe(
      "/?cursor=2026-01-15T12%3A00%3A00.000Z%7Cevt%201",
    );
  });
});
