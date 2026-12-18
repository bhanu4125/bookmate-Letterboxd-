import { Types } from "mongoose";
import { describe, expect, it } from "vitest";

import type { PublicUser } from "@/lib/db/models/user";
import type { PublicReadingLog } from "@/lib/db/models/readingLog";
import {
  createInMemoryActivityStore,
  recordActivity,
} from "@/lib/services/activityService";
import {
  createInMemoryFollowStore,
  toggleFollow,
} from "@/lib/services/followService";
import { createInMemoryReadingListStore } from "@/lib/services/listService";
import {
  createInMemoryProfileLookup,
  computeProfileStats,
  getProfilePageData,
  profileBackdropUrl,
} from "@/lib/services/profileService";
import { createInMemoryReviewStore } from "@/lib/services/reviewService";
import {
  createInMemoryReadingLogStore,
  createReadingLog,
} from "@/lib/services/readingLogService";
import { createLogSchema } from "@/lib/validators/logs";

const ME = { id: new Types.ObjectId().toString(), username: "bhanu stats" };

function user(partial: Partial<PublicUser> = {}): PublicUser {
  return {
    id: ME.id,
    username: "bhanu4125",
    name: "Bhanu",
    bio: "Reads too much.",
    image: null,
    role: "member",
    favoriteGenres: ["Fantasy"],
    favoriteBooks: [
      { workId: "OL1W", title: "Fav One", author: "A", coverId: 42 },
      { workId: "OL2W", title: "Fav Two", author: "B", coverId: null },
    ],
    stats: {
      booksRead: 999,
      pagesRead: 0,
      ratingsGiven: 999,
      reviewsWritten: 999,
      listsCreated: 999,
      followers: 999,
      following: 999,
    },
    privacy: {
      isPrivate: false,
      showDiary: true,
      showStats: true,
      showReviews: true,
      showNetwork: true,
    },
    profileUrl: "/bhanu4125",
    initials: "B",
    isOnboarded: true,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    ...partial,
  };
}

function log(partial: Partial<PublicReadingLog>): PublicReadingLog {
  return {
    id: "log-x",
    userId: ME.id,
    username: "bhanu4125",
    workId: "OL1W",
    title: "Book",
    authors: [],
    coverId: null,
    coverImageUrl: null,
    firstPublishYear: null,
    readDate: "2026-01-15T12:00:00.000Z",
    isRewatch: false,
    rating: 4,
    liked: false,
    tags: [],
    reviewId: null,
    hasReview: false,
    source: "manual",
    diaryUrl: "/review/log-x",
    bookUrl: "/book/OL1W",
    profileUrl: "/bhanu4125",
    createdAt: "2026-01-15T12:00:00.000Z",
    updatedAt: "2026-01-15T12:00:00.000Z",
    ...partial,
  };
}

describe("computeProfileStats", () => {
  it("derives stats live from logs + counts (stored counters ignored)", () => {
    const stats = computeProfileStats(
      [
        log({ id: "1", workId: "OL1W", rating: 5 }),
        log({ id: "2", workId: "OL1W", rating: 3, isRewatch: true }),
        log({ id: "3", workId: "OL2W", rating: null }),
        log({ id: "4", workId: "OL3W", rating: 4 }),
      ],
      { reviewsWritten: 7, listsCreated: 2, followers: 11, following: 3 },
    );
    expect(stats.booksRead).toBe(3);
    expect(stats.ratingsGiven).toBe(3);
    expect(stats.averageGiven).toBe(4);
    expect(stats.reviewsWritten).toBe(7);
    expect(stats.followers).toBe(11);
  });

  it("handles empty diaries", () => {
    const stats = computeProfileStats([], {
      reviewsWritten: 0,
      listsCreated: 0,
      followers: 0,
      following: 0,
    });
    expect(stats).toEqual({
      booksRead: 0,
      ratingsGiven: 0,
      reviewsWritten: 0,
      listsCreated: 0,
      followers: 0,
      following: 0,
      averageGiven: null,
    });
  });
});

describe("profileBackdropUrl", () => {
  it("prefers favorite covers, then recent log covers, else null", () => {
    expect(profileBackdropUrl(user(), [])).toBe(
      "https://covers.openlibrary.org/b/id/42-L.jpg",
    );
    const noFavCover = user({
      favoriteBooks: [{ workId: "OL1W", title: "X", author: "", coverId: null }],
    });
    expect(
      profileBackdropUrl(noFavCover, [
        log({ coverImageUrl: "https://covers.example/log.jpg" }),
      ]),
    ).toBe("https://covers.example/log.jpg");
    expect(profileBackdropUrl(noFavCover, [])).toBeNull();
  });
});

describe("getProfilePageData", () => {
  it("aggregates user, live stats, recents and viewer-follows", async () => {
    const profile = user();
    const viewer = { id: new Types.ObjectId().toString(), username: "viewer1" };
    const logStore = createInMemoryReadingLogStore();
    const mk = (workId: string, title: string, rating: number | null, date: string) =>
      createLogSchema.parse({
        book: { workId, title, authors: ["A"], coverId: null, coverImageUrl: null, firstPublishYear: 2000 },
        readDate: date,
        rating,
        liked: false,
        tags: [],
        review: "",
        containsSpoiler: false,
        isRewatch: false,
      });
    await createReadingLog({ id: ME.id, username: "bhanu4125" }, mk("OL1W", "First", 5, "2026-01-01"), logStore);
    await createReadingLog({ id: ME.id, username: "bhanu4125" }, mk("OL2W", "Second", 4, "2026-02-01"), logStore);

    const followStore = createInMemoryFollowStore();
    const activityStore = createInMemoryActivityStore();
    await toggleFollow(viewer, { id: ME.id, username: "bhanu4125" }, followStore, activityStore);
    await recordActivity(
      { type: "book-logged", actorId: ME.id, actorUsername: "bhanu4125", subjectId: "OL1W", subjectType: "book", subjectTitle: "First" },
      activityStore,
    );

    const data = await getProfilePageData("bhanu4125", viewer, {
      logStore,
      reviewStore: createInMemoryReviewStore(),
      followStore,
      listStore: createInMemoryReadingListStore(),
      activityStore,
      userLookup: createInMemoryProfileLookup([profile]),
    });

    expect(data.userFound).toBe(true);
    expect(data.user?.username).toBe("bhanu4125");
    // Live stats win over the stored 999 counters on the fixture.
    expect(data.stats?.booksRead).toBe(2);
    expect(data.stats?.followers).toBe(1);
    expect(data.stats?.averageGiven).toBe(4.5);
    expect(data.recentLogs.map((l) => l.title)).toEqual(["Second", "First"]);
    expect(data.recentActivity).toHaveLength(1);
    expect(data.viewerFollows).toBe(true);
    expect(data.isSelf).toBe(false);
  });

  it("marks self-views and returns not-found for unknown handles", async () => {
    const profile = user();
    const stores = {
      logStore: createInMemoryReadingLogStore(),
      reviewStore: createInMemoryReviewStore(),
      followStore: createInMemoryFollowStore(),
      listStore: createInMemoryReadingListStore(),
      activityStore: createInMemoryActivityStore(),
      userLookup: createInMemoryProfileLookup([profile]),
    };
    const self = await getProfilePageData("bhanu4125", { id: ME.id, username: "bhanu4125" }, stores);
    expect(self.isSelf).toBe(true);
    expect(self.viewerFollows).toBeNull();

    const missing = await getProfilePageData("ghostuser", null, stores);
    expect(missing.userFound).toBe(false);
    expect(missing.user).toBeNull();
    expect(missing.stats).toBeNull();
  });
});
