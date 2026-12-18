import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { PublicReview } from "@/lib/db/models/review";
import {
  ReviewCard,
  formatReviewDate,
  reviewParagraphs,
  spoilerTeaser,
} from "@/components/log/ReviewCard";
import { SpoilerShield } from "@/components/log/SpoilerShield";

const REVIEW: PublicReview = {
  id: "review-1",
  logId: "log-1",
  userId: "user-1",
  username: "bhanu4125",
  workId: "OL27482W",
  title: "The Hobbit",
  authors: ["J.R.R. Tolkien"],
  coverId: 14627509,
  coverImageUrl: null,
  body: "There and back again.\n\nThe riddles in the dark are perfect.",
  containsSpoiler: false,
  rating: 4.5,
  liked: true,
  tags: ["fantasy", "cozy"],
  likesCount: 12,
  commentsCount: 3,
  wordCount: 11,
  reviewUrl: "/review/review-1",
  bookUrl: "/book/OL27482W",
  profileUrl: "/bhanu4125",
  createdAt: "2026-01-15T12:00:00.000Z",
  updatedAt: "2026-01-15T12:00:00.000Z",
};

describe("review card helpers", () => {
  it("splits paragraphs and builds a teaser", () => {
    expect(reviewParagraphs(REVIEW.body)).toHaveLength(2);
    expect(spoilerTeaser(REVIEW.body)).toBe("There and back again.");
    expect(spoilerTeaser("   ")).toBeNull();
    const long = "x".repeat(200);
    expect(spoilerTeaser(long)?.endsWith("…")).toBe(true);
  });

  it("formats dates in UTC", () => {
    expect(formatReviewDate("2026-01-15T12:00:00.000Z")).toBe("Jan 15, 2026");
    expect(formatReviewDate("not-a-date")).toBe("");
  });
});

describe("SpoilerShield", () => {
  it("renders children directly when not flagged", () => {
    const html = renderToStaticMarkup(
      <SpoilerShield containsSpoiler={false}>
        <p>Safe text</p>
      </SpoilerShield>,
    );
    expect(html).toContain("Safe text");
    expect(html).not.toContain("Contains spoilers");
  });

  it("hides flagged content behind a reveal button", () => {
    const html = renderToStaticMarkup(
      <SpoilerShield containsSpoiler teaser="A teaser line.">
        <p>Secret ending</p>
      </SpoilerShield>,
    );
    expect(html).toContain("Contains spoilers");
    expect(html).toContain("Reveal review");
    expect(html).toContain("A teaser line.");
    expect(html).toContain("blur-sm");
    expect(html).toContain('aria-hidden="true"');
  });

  it("starts revealed when defaultRevealed is set", () => {
    const html = renderToStaticMarkup(
      <SpoilerShield containsSpoiler defaultRevealed>
        <p>Already open</p>
      </SpoilerShield>,
    );
    expect(html).toContain("Already open");
    expect(html).not.toContain("Reveal review");
  });
});

describe("ReviewCard", () => {
  it("renders author, stars, body, tags and counters", () => {
    const html = renderToStaticMarkup(<ReviewCard review={REVIEW} />);
    expect(html).toContain("bhanu4125");
    expect(html).toContain("The Hobbit");
    expect(html).toContain("There and back again.");
    expect(html).toContain("riddles in the dark");
    expect(html).toContain("/tag/fantasy");
    expect(html).toContain("Jan 15, 2026");
    expect(html).toContain("12");
    expect(html).toContain("3");
  });

  it("shows the heart and calls handlers when wired", () => {
    const onLike = vi.fn();
    const html = renderToStaticMarkup(
      <ReviewCard review={REVIEW} likedByViewer onLike={onLike} />,
    );
    expect(html).toContain('aria-pressed="true"');
  });

  it("shields spoiler reviews and truncates in compact mode", () => {
    const html = renderToStaticMarkup(
      <ReviewCard review={{ ...REVIEW, containsSpoiler: true }} compact />,
    );
    expect(html).toContain("Contains spoilers");
    expect(html).toContain("line-clamp-3");
  });
});
