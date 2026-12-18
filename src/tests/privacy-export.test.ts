import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  user: {
    id: "64b7f0d2c2a4a1b8c3d4e5f6",
    username: "bhanu4125",
    name: "Bhanu",
    email: "bhanu@example.com",
    image: null,
  },
  signedIn: true,
}));

vi.mock("@/lib/auth/guards", () => ({
  requireApiUser: async () => {
    if (!mocks.signedIn) {
      const { ApiError } = await import("@/lib/api");
      throw new ApiError("UNAUTHORIZED", "Sign in to continue");
    }
    return mocks.user;
  },
}));

vi.mock("@/lib/services/settingsService", async (importOriginal) => {
  const actual = await importOriginal<
    typeof import("@/lib/services/settingsService")
  >();
  const store = actual.createInMemorySettingsStore([
    {
      id: "64b7f0d2c2a4a1b8c3d4e5f6",
      username: "bhanu4125",
      name: "Bhanu",
      bio: "",
      image: null,
      favoriteGenres: [],
      favoriteBooks: [],
      privacy: {
        isPrivate: false,
        showDiary: true,
        showStats: true,
        showReviews: true,
        showNetwork: true,
      },
    },
  ]);
  return {
    ...actual,
    updatePrivacySettings: (
      userId: string,
      input: Parameters<typeof actual.updatePrivacySettings>[1],
    ) => actual.updatePrivacySettings(userId, input, store),
  };
});

vi.mock("@/lib/services/readingLogService", async (importOriginal) => {
  const actual = await importOriginal<
    typeof import("@/lib/services/readingLogService")
  >();
  return {
    ...actual,
    listLogsForUser: async () => [
      {
        id: "log1",
        userId: "64b7f0d2c2a4a1b8c3d4e5f6",
        username: "bhanu4125",
        workId: "OL893415W",
        title: "Dune, Part 1",
        authors: ["Frank Herbert"],
        coverId: 1001,
        coverImageUrl: null,
        firstPublishYear: 1965,
        readDate: "2026-02-10T12:00:00.000Z",
        isRewatch: false,
        rating: 4.5,
        liked: true,
        tags: ["sci-fi", "classic"],
        reviewId: "rev1",
        hasReview: true,
        source: "manual" as const,
        diaryUrl: "/review/log1",
        bookUrl: "/book/OL893415W",
        profileUrl: "/bhanu4125",
        createdAt: "2026-02-10T12:00:00.000Z",
        updatedAt: "2026-02-10T12:00:00.000Z",
      },
    ],
  };
});

vi.mock("@/lib/services/reviewService", async (importOriginal) => {
  const actual = await importOriginal<
    typeof import("@/lib/services/reviewService")
  >();
  return {
    ...actual,
    mongoReviewStore: {
      ...actual.mongoReviewStore,
      listByUser: async () => [
        {
          id: "rev1",
          logId: "log1",
          userId: "64b7f0d2c2a4a1b8c3d4e5f6",
          username: "bhanu4125",
          workId: "OL893415W",
          title: "Dune, Part 1",
          authors: ["Frank Herbert"],
          coverId: 1001,
          coverImageUrl: null,
          body: '=SUM(1,2) "spice must flow"',
          containsSpoiler: false,
          rating: 4.5,
          liked: true,
          tags: ["sci-fi"],
          likesCount: 0,
          commentsCount: 0,
          wordCount: 4,
          readingTimeMinutes: 1,
          createdAt: "2026-02-10T12:00:00.000Z",
          updatedAt: "2026-02-10T12:00:00.000Z",
        },
      ],
    },
  };
});

import { GET as EXPORT_CSV } from "@/app/api/export/csv/route";
import { PATCH as PATCH_PRIVACY } from "@/app/api/settings/privacy/route";
import { buildReadingLogsCsv, escapeCsvCell } from "@/lib/services/csvExport";

describe("privacy settings & CSV export", () => {
  beforeEach(() => {
    mocks.signedIn = true;
  });

  it("escapes quotes, commas, and neutralizes spreadsheet formula prefixes", () => {
    expect(escapeCsvCell('Hello, "World"')).toBe('"Hello, ""World"""');
    expect(escapeCsvCell("=cmd|'/C calc'!A0")).toBe("'=cmd|'/C calc'!A0");
    expect(escapeCsvCell("+123")).toBe("'+123");
    expect(escapeCsvCell(null)).toBe("");
    expect(buildReadingLogsCsv([])).toBe(
      "WorkId,Title,Authors,Year,Rating,Liked,ReadDate,Reread,Tags,Review,Spoiler\r\n",
    );
  });

  it("updates privacy flags via PATCH /api/settings/privacy", async () => {
    const res = await PATCH_PRIVACY(
      new Request("https://bookmate.example/api/settings/privacy", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ isPrivate: true, showStats: false }),
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      data: { isPrivate: boolean; showStats: boolean; showDiary: boolean };
    };
    expect(body.data.isPrivate).toBe(true);
    expect(body.data.showStats).toBe(false);
    expect(body.data.showDiary).toBe(true);
  });

  it("exports diary + reviews as attachment CSV with formula protection", async () => {
    const res = await EXPORT_CSV();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/csv");
    expect(res.headers.get("content-disposition")).toContain(
      "bookmate-bhanu4125.csv",
    );
    const csv = await res.text();
    expect(csv).toContain('"Dune, Part 1"');
    expect(csv).toContain(`"'=SUM(1,2) ""spice must flow"""`);
  });
});
