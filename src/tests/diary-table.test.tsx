import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  DiaryTable,
  buildDiaryGroups,
  diaryYearStats,
  formatDiaryDay,
  formatMonthLabel,
} from "@/components/log/DiaryTable";
import type { PublicReadingLog } from "@/lib/db/models/readingLog";

function log(partial: Partial<PublicReadingLog>): PublicReadingLog {
  return {
    id: "log-1",
    userId: "user-1",
    username: "bhanu4125",
    workId: "OL27482W",
    title: "The Hobbit",
    authors: ["J.R.R. Tolkien"],
    coverId: null,
    coverImageUrl: null,
    firstPublishYear: 1937,
    readDate: "2026-01-15T12:00:00.000Z",
    isRewatch: false,
    rating: 4.5,
    liked: false,
    tags: [],
    reviewId: null,
    hasReview: false,
    source: "manual",
    diaryUrl: "/review/log-1",
    bookUrl: "/book/OL27482W",
    profileUrl: "/bhanu4125",
    createdAt: "2026-01-15T12:00:00.000Z",
    updatedAt: "2026-01-15T12:00:00.000Z",
    ...partial,
  };
}

const LOGS: PublicReadingLog[] = [
  log({ id: "a", readDate: "2026-01-15T12:00:00.000Z", tags: ["fantasy"], liked: true }),
  log({
    id: "b",
    workId: "OL45804W",
    title: "1984",
    authors: ["George Orwell"],
    readDate: "2026-01-20T12:00:00.000Z",
    rating: null,
    isRewatch: true,
    hasReview: true,
    reviewId: "review-9",
  }),
  log({
    id: "c",
    title: "The Hobbit",
    readDate: "2025-12-01T12:00:00.000Z",
  }),
];

describe("diary grouping helpers", () => {
  it("groups by year then month, newest first", () => {
    const groups = buildDiaryGroups(LOGS);
    expect(groups.map((g) => g.year)).toEqual([2026, 2025]);
    expect(groups[0]?.months[0]?.month).toBe(1);
    expect(groups[0]?.months[0]?.logs.map((l) => l.id)).toEqual(["b", "a"]);
  });

  it("counts distinct books per year (re-reads once)", () => {
    const groups = buildDiaryGroups(LOGS);
    expect(groups[0]?.booksRead).toBe(2);
    expect(groups[0]?.entries).toBe(2);
    expect(groups[1]?.booksRead).toBe(1);
  });

  it("summarises years and best year", () => {
    const stats = diaryYearStats(buildDiaryGroups(LOGS));
    expect(stats.years).toBe(2);
    expect(stats.totalEntries).toBe(3);
    expect(stats.bestYear).toBe(2026);
    expect(diaryYearStats([])).toEqual({ years: 0, totalEntries: 0, bestYear: null });
  });

  it("formats diary days and month labels", () => {
    expect(formatDiaryDay("2026-01-05T12:00:00.000Z")).toBe("Jan 5");
    expect(formatDiaryDay("nope")).toBe("");
    expect(formatMonthLabel(2026, 1)).toBe("January 2026");
    expect(formatMonthLabel(2026, 12)).toBe("December 2026");
  });
});

describe("DiaryTable", () => {
  it("renders year sections, month heads, rows, heart, re-read and review link", () => {
    const html = renderToStaticMarkup(<DiaryTable logs={LOGS} username="bhanu4125" />);
    expect(html).toContain("2026");
    expect(html).toContain("January 2026");
    expect(html).toContain("December 2025");
    expect(html).toContain("The Hobbit");
    expect(html).toContain("1984");
    expect(html).toContain("Re-read");
    expect(html).toContain("♥");
    expect(html).toContain("/review/review-9");
    expect(html).toContain("#fantasy");
    expect(html).toContain("3");
  });

  it("renders an honest empty state with the username", () => {
    const html = renderToStaticMarkup(<DiaryTable logs={[]} username="someone" />);
    expect(html).toContain("No diary entries yet");
    expect(html).toContain("someone hasn");
  });
});
