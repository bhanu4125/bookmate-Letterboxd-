import { describe, expect, it } from "vitest";

import type { PublicReadingLog } from "@/lib/db/models/readingLog";
import {
  buildBecauseYouReadShelves,
  computeRecommendations,
} from "@/lib/services/recommendationEngine";

function makeLog(overrides: Partial<PublicReadingLog> = {}): PublicReadingLog {
  return {
    id: "log1",
    userId: "u1",
    username: "bhanu",
    workId: "OL893414W",
    title: "Dune",
    authors: ["Frank Herbert"],
    coverId: 11481354,
    coverImageUrl: null,
    firstPublishYear: 1965,
    readDate: "2026-01-10T12:00:00.000Z",
    isRewatch: false,
    rating: 5,
    liked: true,
    tags: ["science-fiction"],
    reviewId: null,
    hasReview: false,
    source: "manual",
    diaryUrl: "/review/log1",
    bookUrl: "/book/OL893414W",
    profileUrl: "/bhanu",
    createdAt: "2026-01-10T12:00:00.000Z",
    updatedAt: "2026-01-10T12:00:00.000Z",
    ...overrides,
  };
}

describe("RecommendationEngine", () => {
  it("excludes read and watchlisted works and ranks genre/peer matches first", () => {
    const recs = computeRecommendations({
      userLogs: [makeLog({ workId: "OL893414W" })],
      watchlistWorkIds: ["OL64365W"],
      favoriteGenres: ["science-fiction"],
      peerSignals: [
        {
          workId: "OL21745884W",
          weight: 8,
          label: "Loved by 90% taste match",
        },
      ],
      limit: 6,
    });

    expect(recs).toHaveLength(6);
    expect(recs.some((r) => r.workId === "OL893414W")).toBe(false);
    expect(recs.some((r) => r.workId === "OL64365W")).toBe(false);
    expect(recs[0]?.workId).toBe("OL21745884W");
    expect(recs[0]?.reason).toBe("Loved by 90% taste match");
  });

  it("provides deterministic cold-start recommendations and Because-You-Read shelves", () => {
    const cold = computeRecommendations({ userLogs: [], limit: 4 });
    expect(cold).toHaveLength(4);
    expect(cold[0]?.reason).toBe("Popular on Bookmate");

    const shelves = buildBecauseYouReadShelves({
      userLogs: [makeLog({ workId: "OL893414W", title: "Dune", rating: 5 })],
      maxShelves: 1,
      perShelf: 3,
    });
    expect(shelves).toHaveLength(1);
    expect(shelves[0]?.anchorTitle).toBe("Dune");
    expect(shelves[0]?.items).toHaveLength(3);
  });
});
