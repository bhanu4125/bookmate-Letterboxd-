import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import {
  LogBookModal,
  createLogDraft,
  draftToPayload,
  parseTagInput,
  todayIsoDay,
  validateLogDraft,
  type LoggableBook,
} from "@/components/log/LogBookModal";

const BOOK: LoggableBook = {
  workId: "OL27482W",
  title: "The Hobbit",
  authors: ["J.R.R. Tolkien"],
  coverId: 14627509,
  coverImageUrl: "https://covers.openlibrary.org/b/id/14627509-L.jpg",
  firstPublishYear: 1937,
};

describe("log draft helpers", () => {
  it("defaults to today, unrated and unliked", () => {
    const now = new Date("2026-01-15T10:00:00Z");
    const draft = createLogDraft(now);
    expect(draft.readDate).toBe("2026-01-15");
    expect(draft.rating).toBeNull();
    expect(draft.liked).toBe(false);
    expect(draft.isRewatch).toBe(false);
    expect(todayIsoDay(now)).toBe("2026-01-15");
  });

  it("parses comma-separated tags with normalisation", () => {
    expect(parseTagInput("Comfort Read, fantasy,,FANTASY,  cozy ")).toEqual([
      "comfort-read",
      "fantasy",
      "cozy",
    ]);
    expect(parseTagInput("")).toEqual([]);
  });

  it("rejects future dates, off-grid ratings, and over-long reviews", () => {
    const now = new Date("2026-01-15T10:00:00Z");
    const base = createLogDraft(now);
    expect(validateLogDraft(base, now)).toEqual({});
    expect(validateLogDraft({ ...base, readDate: "2026-01-16" }, now).readDate).toMatch(
      /future/i,
    );
    expect(validateLogDraft({ ...base, readDate: "not-a-date" }, now).readDate).toBeDefined();
    expect(validateLogDraft({ ...base, rating: 3.3 }, now).rating).toBeDefined();
    expect(validateLogDraft({ ...base, rating: 0 }, now).rating).toBeDefined();
    expect(
      validateLogDraft({ ...base, review: "x".repeat(20001) }, now).review,
    ).toBeDefined();
    expect(
      validateLogDraft(
        { ...base, tagsText: Array.from({ length: 13 }, (_, i) => `t${i}`).join(",") },
        now,
      ).tagsText,
    ).toBeDefined();
  });

  it("builds the API payload, dropping spoiler flag without a review", () => {
    const draft = {
      ...createLogDraft(new Date("2026-01-15T10:00:00Z")),
      rating: 4.5,
      liked: true,
      isRewatch: true,
      review: "  A warm quest. ",
      containsSpoiler: true,
      tagsText: "Comfort, fantasy",
    };
    const payload = draftToPayload(BOOK, draft);
    expect(payload.book.title).toBe("The Hobbit");
    expect(payload.rating).toBe(4.5);
    expect(payload.review).toBe("A warm quest.");
    expect(payload.containsSpoiler).toBe(true);
    expect(payload.tags).toEqual(["comfort", "fantasy"]);

    const noReview = draftToPayload(BOOK, { ...draft, review: "   " });
    expect(noReview.containsSpoiler).toBe(false);
  });
});

describe("LogBookModal", () => {
  it("renders the diary form when open", () => {
    const html = renderToStaticMarkup(
      <LogBookModal open onClose={vi.fn()} book={BOOK} />,
    );
    expect(html).toContain("I read…");
    expect(html).toContain("Read on");
    expect(html).toContain('id="log-read-date"');
    expect(html).toContain('id="log-review"');
    expect(html).toContain('id="log-tags"');
    expect(html).toContain("Re-read");
    expect(html).toContain("Contains spoilers");
    expect(html).toContain("Save");
    expect(html).toContain("The Hobbit");
  });

  it("renders nothing when closed", () => {
    const html = renderToStaticMarkup(
      <LogBookModal open={false} onClose={vi.fn()} book={BOOK} />,
    );
    expect(html).not.toContain("I read…");
  });

  it("renders a typographic fallback when the book has no cover", () => {
    const html = renderToStaticMarkup(
      <LogBookModal
        open
        onClose={vi.fn()}
        book={{ ...BOOK, coverImageUrl: null, coverId: null }}
      />,
    );
    expect(html).toContain("The Hobbit");
    expect(html).not.toContain("<img");
  });
});
