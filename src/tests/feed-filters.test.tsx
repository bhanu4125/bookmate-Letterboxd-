import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { PublicActivityEvent } from "@/lib/db/models/activityEvent";
import { filterActivityEvents } from "@/lib/services/feedService";
import { FeedFilterTabs } from "@/components/social/FeedFilterTabs";

const SAMPLE_EVENTS: PublicActivityEvent[] = [
  {
    id: "e1",
    type: "book-logged",
    actorId: "u1",
    actorUsername: "alice",
    subjectId: "w1",
    subjectType: "log",
    subjectTitle: "Dune",
    bookWorkId: "OL1W",
    recipientId: null,
    createdAt: "2026-01-05T00:00:00.000Z",
  },
  {
    id: "e2",
    type: "review-created",
    actorId: "u2",
    actorUsername: "bob",
    subjectId: "r1",
    subjectType: "review",
    subjectTitle: "Dune",
    bookWorkId: "OL1W",
    recipientId: null,
    createdAt: "2026-01-04T00:00:00.000Z",
  },
  {
    id: "e3",
    type: "list-created",
    actorId: "u1",
    actorUsername: "alice",
    subjectId: "l1",
    subjectType: "list",
    subjectTitle: "Sci-Fi Classics",
    bookWorkId: null,
    recipientId: null,
    createdAt: "2026-01-03T00:00:00.000Z",
  },
  {
    id: "e4",
    type: "comment-created",
    actorId: "u3",
    actorUsername: "carol",
    subjectId: "c1",
    subjectType: "comment",
    subjectTitle: "Great point!",
    bookWorkId: "OL1W",
    recipientId: "u2",
    createdAt: "2026-01-02T00:00:00.000Z",
  },
];

describe("Activity feed filters", () => {
  it("filters events by all, logs, reviews, and lists", () => {
    expect(filterActivityEvents(SAMPLE_EVENTS, "all")).toHaveLength(4);
    expect(filterActivityEvents(SAMPLE_EVENTS, "logs").map((e) => e.id)).toEqual(["e1"]);
    expect(filterActivityEvents(SAMPLE_EVENTS, "reviews").map((e) => e.id)).toEqual([
      "e2",
      "e4",
    ]);
    expect(filterActivityEvents(SAMPLE_EVENTS, "lists").map((e) => e.id)).toEqual(["e3"]);
  });

  it("renders FeedFilterTabs with selected state and optional counts", () => {
    const html = renderToStaticMarkup(
      <FeedFilterTabs
        activeFilter="reviews"
        counts={{ all: 4, logs: 1, reviews: 2, lists: 1 }}
      />
    );
    expect(html).toContain('role="tablist"');
    expect(html).toContain("Reviews");
    expect(html).toContain("(2)");
    expect(html).toContain('aria-selected="true"');
  });
});
