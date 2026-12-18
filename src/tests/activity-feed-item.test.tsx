import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  ActivityFeedItem,
  ActivityFeedList,
  activityGlyph,
  activityGlyphClass,
  activitySubjectHref,
  activityVerb,
  formatRelativeTime,
} from "@/components/social/ActivityFeedItem";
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

describe("activity text helpers", () => {
  it("resolves subject hrefs by type", () => {
    expect(activitySubjectHref(event())).toBe("/book/OL1W");
    expect(activitySubjectHref(event({ subjectType: "review", subjectId: "r9" }))).toBe("/review/r9");
    expect(activitySubjectHref(event({ subjectType: "list", subjectId: "best-fantasy" }))).toBe("/list/best-fantasy");
    expect(
      activitySubjectHref(event({ subjectType: "user", subjectId: "user-9", subjectTitle: "someone" })),
    ).toBe("/someone");
    expect(activitySubjectHref(event({ subjectType: "comment", subjectId: "c1" }))).toBe("/review/c1");
  });

  it("phrases verbs per type", () => {
    expect(activityVerb(event({ type: "book-logged" }))).toBe("logged");
    expect(activityVerb(event({ type: "review-created" }))).toBe("reviewed");
    expect(activityVerb(event({ type: "review-liked" }))).toContain("liked");
    expect(activityVerb(event({ type: "comment-created" }))).toContain("commented");
    expect(activityVerb(event({ type: "user-followed" }))).toBe("followed");
    expect(activityVerb(event({ type: "list-created" }))).toBe("created the list");
  });

  it("glyphs and accent classes follow Letterboxd colors", () => {
    expect(activityGlyph(event({ type: "review-liked" }))).toBe("♥");
    expect(activityGlyphClass(event({ type: "review-liked" }))).toBe("text-accent-orange");
    expect(activityGlyph(event({ type: "book-logged" }))).toBe("✓");
    expect(activityGlyphClass(event({ type: "book-logged" }))).toBe("text-accent-green");
    expect(activityGlyphClass(event({ type: "user-followed" }))).toBe("text-accent-blue");
  });

  it("formats relative times across scales", () => {
    const now = new Date("2026-01-15T12:30:00.000Z");
    expect(formatRelativeTime("2026-01-15T12:29:30.000Z", now)).toBe("just now");
    expect(formatRelativeTime("2026-01-15T12:25:00.000Z", now)).toBe("5m");
    expect(formatRelativeTime("2026-01-15T09:30:00.000Z", now)).toBe("3h");
    expect(formatRelativeTime("2026-01-13T12:30:00.000Z", now)).toBe("2d");
    expect(formatRelativeTime("2025-12-01T12:30:00.000Z", now)).toBe("Dec 1");
    expect(formatRelativeTime("not-a-date", now)).toBe("");
  });
});

describe("ActivityFeedItem", () => {
  it("renders actor, verb, subject link and time", () => {
    const html = renderToStaticMarkup(<ActivityFeedItem event={event()} />);
    expect(html).toContain("reader2");
    expect(html).toContain("logged");
    expect(html).toContain("The Hobbit");
    expect(html).toContain("/book/OL1W");
    expect(html).toContain("Jan 15");
  });

  it("says You for the viewer's own events", () => {
    const html = renderToStaticMarkup(
      <ActivityFeedItem event={event()} currentUserId="user-2" />,
    );
    expect(html).toContain(">You<");
  });

  it("renders review-liked rows with the orange heart", () => {
    const html = renderToStaticMarkup(
      <ActivityFeedItem
        event={event({
          type: "review-liked",
          subjectType: "review",
          subjectId: "r1",
          subjectTitle: "1984",
          bookWorkId: "OL45804W",
        })}
      />,
    );
    expect(html).toContain("liked the review of");
    expect(html).toContain("/review/r1");
    expect(html).toContain("♥");
  });
});

describe("ActivityFeedList", () => {
  it("renders items and counts", () => {
    const html = renderToStaticMarkup(
      <ActivityFeedList events={[event({ id: "a" }), event({ id: "b", subjectTitle: "Dune" })]} />,
    );
    expect(html).toContain("The Hobbit");
    expect(html).toContain("Dune");
  });

  it("renders the empty state", () => {
    const html = renderToStaticMarkup(<ActivityFeedList events={[]} />);
    expect(html).toContain("Nothing here yet");
  });
});
