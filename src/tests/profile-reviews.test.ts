import { Types } from "mongoose";
import { describe, expect, it } from "vitest";

import type { PublicReview } from "@/lib/db/models/review";
import type { PublicUser } from "@/lib/db/models/user";
import {
  canViewReviews,
  createProfileReviewsLookup,
  getProfileReviewsPageData,
  parseProfileReviewsSort,
  sortProfileReviews,
} from "@/lib/services/profileReviewsService";
import { createInMemoryReviewStore } from "@/lib/services/reviewService";

const OWNER_ID = new Types.ObjectId().toString();
const VIEWER_ID = new Types.ObjectId().toString();

function user(partial: Partial<PublicUser> = {}): PublicUser {
  return {
    id: OWNER_ID,
    username: "bhanu4125",
    name: "Bhanu",
    bio: "",
    image: null,
    role: "member",
    favoriteGenres: [],
    favoriteBooks: [],
    stats: { booksRead: 0, pagesRead: 0, ratingsGiven: 0, reviewsWritten: 0, listsCreated: 0, followers: 0, following: 0 },
    privacy: { isPrivate: false, showDiary: true, showStats: true, showReviews: true, showNetwork: true },
    profileUrl: "/bhanu4125",
    initials: "B",
    isOnboarded: true,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    ...partial,
  };
}

function review(partial: Partial<PublicReview> & { id: string }): PublicReview {
  return {
    logId: "log-1",
    userId: OWNER_ID,
    username: "bhanu4125",
    workId: "OL1W",
    title: "Book",
    authors: [],
    coverId: null,
    coverImageUrl: null,
    body: "Text.",
    containsSpoiler: false,
    rating: 4,
    liked: false,
    tags: [],
    likesCount: 0,
    commentsCount: 0,
    wordCount: 1,
    reviewUrl: "/review/x",
    bookUrl: "/book/OL1W",
    profileUrl: "/bhanu4125",
    createdAt: "2026-01-01T12:00:00.000Z",
    updatedAt: "2026-01-01T12:00:00.000Z",
    ...partial,
  };
}

const REVIEWS: PublicReview[] = [
  review({ id: "old-popular", likesCount: 50, createdAt: "2025-01-01T12:00:00.000Z" }),
  review({ id: "new-quiet", likesCount: 1, createdAt: "2026-06-01T12:00:00.000Z" }),
  review({ id: "mid", likesCount: 10, createdAt: "2026-01-01T12:00:00.000Z" }),
];

describe("profile reviews helpers", () => {
  it("sorts recent vs popular", () => {
    expect(sortProfileReviews(REVIEWS, "recent").map((r) => r.id)).toEqual([
      "new-quiet",
      "mid",
      "old-popular",
    ]);
    expect(sortProfileReviews(REVIEWS, "popular").map((r) => r.id)).toEqual([
      "old-popular",
      "mid",
      "new-quiet",
    ]);
    expect(parseProfileReviewsSort("popular")).toBe("popular");
    expect(parseProfileReviewsSort(undefined)).toBe("recent");
    expect(parseProfileReviewsSort("bogus")).toBe("recent");
  });

  it("gates on the showReviews privacy switch", () => {
    expect(canViewReviews({ showReviews: true }, false)).toBe(true);
    expect(canViewReviews({ showReviews: false }, false)).toBe(false);
    expect(canViewReviews({ showReviews: false }, true)).toBe(true);
    expect(canViewReviews(undefined, false)).toBe(true);
  });
});

describe("getProfileReviewsPageData", () => {
  it("returns sorted reviews for a public profile", async () => {
    const data = await getProfileReviewsPageData("bhanu4125", { id: VIEWER_ID }, {
      sort: "popular",
      reviewStore: createInMemoryReviewStore(REVIEWS),
      userLookup: createProfileReviewsLookup([user()]),
    });
    expect(data.userFound).toBe(true);
    expect(data.hidden).toBe(false);
    expect(data.reviews.map((r) => r.id)).toEqual(["old-popular", "mid", "new-quiet"]);
  });

  it("hides reviews when the owner turned them private (but not for self)", async () => {
    const hiddenUser = user({
      privacy: { isPrivate: false, showDiary: true, showStats: true, showReviews: false, showNetwork: true },
    });
    const lookup = createProfileReviewsLookup([hiddenUser]);
    const store = createInMemoryReviewStore(REVIEWS);

    const visitor = await getProfileReviewsPageData("bhanu4125", { id: VIEWER_ID }, {
      reviewStore: store,
      userLookup: lookup,
    });
    expect(visitor.hidden).toBe(true);
    expect(visitor.reviews).toEqual([]);
    expect(visitor.userFound).toBe(true);

    const self = await getProfileReviewsPageData("bhanu4125", { id: OWNER_ID }, {
      reviewStore: store,
      userLookup: lookup,
    });
    expect(self.hidden).toBe(false);
    expect(self.isSelf).toBe(true);
    expect(self.reviews).toHaveLength(3);
  });

  it("returns userFound=false for unknown handles", async () => {
    const data = await getProfileReviewsPageData("ghostuser", null, {
      reviewStore: createInMemoryReviewStore(),
      userLookup: createProfileReviewsLookup([user()]),
    });
    expect(data.userFound).toBe(false);
  });
});
