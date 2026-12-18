import { describe, expect, it } from "vitest";

import type { PublicReadingLog } from "@/lib/db/models/readingLog";
import type { PublicUser } from "@/lib/db/models/user";
import type { ProfileUserLookup } from "@/lib/services/profileService";
import { createInMemoryReadingLogStore } from "@/lib/services/readingLogService";
import {
  computeReadingStats,
  getMemberReadingStats,
} from "@/lib/services/statsService";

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
    rating: 4.5,
    liked: true,
    tags: ["sci-fi"],
    reviewId: null,
    hasReview: false,
    source: "manual",
    diaryUrl: "/review/log_1",
    bookUrl: "/book/OL893415W",
    profileUrl: "/bhanu",
    createdAt: "2026-01-10T12:00:00.000Z",
    updatedAt: "2026-01-10T12:00:00.000Z",
    ...overrides,
  };
}

describe("statsService", () => {
  it("handles empty log history without NaN", () => {
    const empty = computeReadingStats([]);
    expect(empty.totalLogs).toBe(0);
    expect(empty.averageRating).toBeNull();
    expect(empty.medianRating).toBeNull();
    expect(empty.ratingHistogram).toEqual(Array(10).fill(0));
    expect(empty.monthlyCounts).toEqual(Array(12).fill(0));
  });

  it("computes averages, medians, decades, genres, authors, and year filters", () => {
    const logs: PublicReadingLog[] = [
      makeLog({
        id: "1",
        workId: "OL893415W",
        title: "Dune",
        authors: ["Frank Herbert"],
        firstPublishYear: 1965,
        readDate: "2026-01-10T12:00:00.000Z",
        rating: 5,
        liked: true,
        tags: ["sci-fi", "classic"],
      }),
      makeLog({
        id: "2",
        workId: "OL27482W",
        title: "The Hobbit",
        authors: ["J.R.R. Tolkien"],
        firstPublishYear: 1937,
        readDate: "2026-03-05T12:00:00.000Z",
        rating: 4,
        liked: false,
        hasReview: true,
        tags: ["fantasy"],
      }),
      makeLog({
        id: "3",
        workId: "OL893415W",
        title: "Dune",
        authors: ["Frank Herbert"],
        firstPublishYear: 1965,
        readDate: "2025-11-20T12:00:00.000Z",
        isRewatch: true,
        rating: 4.5,
        tags: ["sci-fi"],
      }),
    ];

    const allTime = computeReadingStats(logs, {
      pageCountByWorkId: { OL893415W: 412, OL27482W: 310 },
    });
    expect(allTime.availableYears).toEqual([2026, 2025]);
    expect(allTime.totalLogs).toBe(3);
    expect(allTime.uniqueWorks).toBe(2);
    expect(allTime.rereadsCount).toBe(1);
    expect(allTime.totalPages).toBe(412 + 310 + 412);
    expect(allTime.averageRating).toBe(4.5);
    expect(allTime.medianRating).toBe(4.5);
    expect(allTime.ratingHistogram[9]).toBe(1); // 5.0
    expect(allTime.ratingHistogram[8]).toBe(1); // 4.5
    expect(allTime.ratingHistogram[7]).toBe(1); // 4.0
    expect(allTime.topAuthors[0]?.author).toBe("Frank Herbert");
    expect(allTime.topAuthors[0]?.count).toBe(2);

    const only2026 = computeReadingStats(logs, { year: 2026 });
    expect(only2026.totalLogs).toBe(2);
    expect(only2026.monthlyCounts[0]).toBe(1); // Jan
    expect(only2026.monthlyCounts[2]).toBe(1); // Mar
  });

  it("enforces showStats privacy switch for non-owner viewers", async () => {
    const logStore = createInMemoryReadingLogStore();
    const userLookup: ProfileUserLookup = {
      async findByUsername(username) {
        if (username !== "bhanu") return null;
        return {
          id: "u1",
          username: "bhanu",
          role: "member",
          name: "Bhanu",
          bio: "",
          image: null,
          favoriteGenres: [],
          favoriteBooks: [],
          privacy: {
            isPrivate: false,
            showDiary: true,
            showStats: false,
            showReviews: true,
            showNetwork: true,
          },
          stats: {
            booksRead: 0,
            pagesRead: 0,
            ratingsGiven: 0,
            reviewsWritten: 0,
            listsCreated: 0,
            followers: 0,
            following: 0,
          },
          profileUrl: "/bhanu",
          initials: "BH",
          isOnboarded: true,
          createdAt: new Date("2026-01-01T00:00:00.000Z"),
        } satisfies PublicUser;
      },
    };

    const visitor = await getMemberReadingStats(
      "bhanu",
      { id: "u2", username: "other" },
      { logStore, userLookup },
    );
    expect(visitor.isPrivate).toBe(true);
    expect(visitor.stats).toBeNull();

    const owner = await getMemberReadingStats(
      "bhanu",
      { id: "u1", username: "bhanu" },
      { logStore, userLookup },
    );
    expect(owner.isPrivate).toBe(false);
    expect(owner.stats?.totalLogs).toBe(0);
  });
});
