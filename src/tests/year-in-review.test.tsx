import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  YearInReviewCard,
  buildYearInReviewSummary,
} from "@/components/stats/YearInReviewCard";
import type { PublicReadingLog } from "@/lib/db/models/readingLog";
import { computeReadingStats } from "@/lib/services/statsService";

function makeLog(overrides: Partial<PublicReadingLog> = {}): PublicReadingLog {
  return {
    id: "log_1",
    userId: "u1",
    username: "bhanu",
    workId: "OL893415W",
    title: "Dune",
    authors: ["Frank Herbert"],
    coverId: 1001,
    coverImageUrl: null,
    firstPublishYear: 1965,
    readDate: "2026-01-10T12:00:00.000Z",
    isRewatch: false,
    rating: 5,
    liked: true,
    tags: ["sci-fi"],
    reviewId: null,
    hasReview: true,
    source: "manual",
    diaryUrl: "/review/log_1",
    bookUrl: "/book/OL893415W",
    profileUrl: "/bhanu",
    createdAt: "2026-01-10T12:00:00.000Z",
    updatedAt: "2026-01-10T12:00:00.000Z",
    ...overrides,
  };
}

describe("YearInReviewCard", () => {
  it("builds year-scoped summary and renders empty state cleanly", () => {
    const emptyStats = computeReadingStats([], { year: 2026 });
    const summary = buildYearInReviewSummary("bhanu", emptyStats);
    expect(summary.yearLabel).toBe("2026");
    expect(summary.statsHref).toBe("/bhanu/stats?year=2026");

    const html = renderToStaticMarkup(
      <YearInReviewCard username="bhanu" stats={emptyStats} />,
    );
    expect(html).toContain("No books logged for 2026 yet");
  });

  it("renders headline metrics, first/latest reads, and highest-rated book", () => {
    const stats = computeReadingStats(
      [
        makeLog({ id: "1", title: "Dune", workId: "OL893415W", rating: 5 }),
        makeLog({
          id: "2",
          title: "The Hobbit",
          workId: "OL27482W",
          readDate: "2026-06-15T12:00:00.000Z",
          rating: 4,
          liked: false,
          hasReview: false,
        }),
      ],
      { year: 2026 },
    );

    const html = renderToStaticMarkup(
      <YearInReviewCard username="bhanu" stats={stats} />,
    );
    expect(html).toContain("2026 Reading");
    expect(html).toContain("Top tag: sci-fi");
    expect(html).toContain("First read:");
    expect(html).toContain("The Hobbit");
  });
});
