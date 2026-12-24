import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  viewer: null as { id: string; username: string } | null,
}));

vi.mock("@/lib/auth/guards", () => ({
  getSessionOrNull: async () =>
    mocks.viewer ? { user: mocks.viewer } : null,
}));

vi.mock("@/lib/services/readingLogService", async (importOriginal) => {
  const actual = await importOriginal<
    typeof import("@/lib/services/readingLogService")
  >();
  return {
    ...actual,
    listLogsForUser: async () => [
      {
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
        source: "manual" as const,
        diaryUrl: "/review/log1",
        bookUrl: "/book/OL893414W",
        profileUrl: "/bhanu",
        createdAt: "2026-01-10T12:00:00.000Z",
        updatedAt: "2026-01-10T12:00:00.000Z",
      },
    ],
  };
});

vi.mock("@/lib/services/settingsService", async (importOriginal) => {
  const actual = await importOriginal<
    typeof import("@/lib/services/settingsService")
  >();
  return {
    ...actual,
    getSettingsForUser: async () => ({
      id: "u1",
      username: "bhanu",
      name: "Bhanu",
      bio: "",
      image: null,
      favoriteGenres: ["science-fiction"],
      favoriteBooks: [],
      privacy: {
        isPrivate: false,
        showDiary: true,
        showStats: true,
        showReviews: true,
        showNetwork: true,
      },
    }),
  };
});

import { GET } from "@/app/api/recommendations/route";
import { BecauseYouReadShelves } from "@/components/book/RecommendationShelf";
import {
  buildBecauseYouReadShelves,
  computeRecommendations,
} from "@/lib/services/recommendationEngine";

describe("GET /api/recommendations & RecommendationShelf", () => {
  beforeEach(() => {
    mocks.viewer = null;
  });

  it("returns curated starter recommendations for anonymous visitors", async () => {
    const res = await GET(
      new Request("https://bookmate.example/api/recommendations"),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      data: { recommendations: unknown[]; shelves: unknown[] };
    };
    expect(body.data.recommendations.length).toBeGreaterThan(0);
    expect(body.data.shelves).toEqual([]);
  });

  it("returns personalized recommendations and Because-You-Read shelves when signed in", async () => {
    mocks.viewer = { id: "u1", username: "bhanu" };
    const res = await GET(
      new Request("https://bookmate.example/api/recommendations"),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      data: {
        recommendations: { workId: string }[];
        shelves: { anchorTitle: string }[];
      };
    };
    expect(body.data.recommendations.some((r) => r.workId === "OL893414W")).toBe(
      false,
    );
    expect(body.data.shelves[0]?.anchorTitle).toBe("Dune");

    const recs = computeRecommendations({ userLogs: [], limit: 3 });
    const shelves = buildBecauseYouReadShelves({ userLogs: [] });
    const html = renderToStaticMarkup(
      <BecauseYouReadShelves
        recommendations={recs}
        shelves={shelves}
        signedIn={false}
      />,
    );
    expect(html).toContain("Curated Starter Picks");
  });
});
