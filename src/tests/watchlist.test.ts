import { describe, expect, it } from "vitest";

import type { PublicUser } from "@/lib/db/models/user";
import type { PublicWatchlistItem } from "@/lib/db/models/watchlistItem";
import type { ProfileUserLookup } from "@/lib/services/profileService";
import {
  addToWatchlist,
  createInMemoryWatchlistStore,
  filterWatchlistItems,
  getWatchlistPageData,
  parseWatchlistSort,
  removeFromWatchlist,
  sortWatchlistItems,
  toggleWatchlistItem,
  watchlistSortLinks,
} from "@/lib/services/watchlistService";

const user = { id: "u1", username: "bhanu" };

const duneBook = {
  workId: "OL893415W",
  title: "Dune",
  authors: ["Frank Herbert"],
  coverId: 1001,
  coverImageUrl: null,
  firstPublishYear: 1965,
};

const hobbitBook = {
  workId: "OL27482W",
  title: "The Hobbit",
  authors: ["J.R.R. Tolkien"],
  coverId: 1002,
  coverImageUrl: null,
  firstPublishYear: 1937,
};

function makePublicUser(overrides: Partial<PublicUser> = {}): PublicUser {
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
      showStats: true,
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
    ...overrides,
  };
}

describe("watchlistService", () => {
  it("adds, updates idempotently, toggles, and removes items", async () => {
    const store = createInMemoryWatchlistStore();
    const added = await addToWatchlist(
      user,
      { book: duneBook, priority: "normal", note: "Summer read" },
      store,
    );
    expect(added.workId).toBe("OL893415W");
    expect(added.note).toBe("Summer read");

    // Re-adding updates without duplicating.
    const updated = await addToWatchlist(
      user,
      { book: duneBook, priority: "high", note: "Read next!" },
      store,
    );
    expect(updated.id).toBe(added.id);
    expect(updated.priority).toBe("high");
    expect(await store.countByUser("u1")).toBe(1);

    // Toggle removes existing item, then adds it back.
    const off = await toggleWatchlistItem(user, duneBook, store);
    expect(off.inWatchlist).toBe(false);
    expect(off.count).toBe(0);

    const on = await toggleWatchlistItem(user, hobbitBook, store);
    expect(on.inWatchlist).toBe(true);
    expect(on.count).toBe(1);

    expect(await removeFromWatchlist("u1", "OL27482W", store)).toBe(true);
    expect(await removeFromWatchlist("u1", "OL27482W", store)).toBe(false);
  });

  it("sorts and filters watchlist entries deterministically", () => {
    const items: PublicWatchlistItem[] = [
      {
        id: "1",
        userId: "u1",
        username: "bhanu",
        workId: "OL27482W",
        title: "The Hobbit",
        authors: ["J.R.R. Tolkien"],
        coverId: null,
        coverImageUrl: null,
        firstPublishYear: 1937,
        priority: "normal",
        note: "",
        addedAt: "2026-01-02T00:00:00.000Z",
      },
      {
        id: "2",
        userId: "u1",
        username: "bhanu",
        workId: "OL893415W",
        title: "Dune",
        authors: ["Frank Herbert"],
        coverId: null,
        coverImageUrl: null,
        firstPublishYear: 1965,
        priority: "high",
        note: "",
        addedAt: "2026-01-01T00:00:00.000Z",
      },
    ];

    expect(parseWatchlistSort("priority")).toBe("priority");
    expect(parseWatchlistSort("unknown")).toBe("added");
    expect(sortWatchlistItems(items, "title").map((i) => i.title)).toEqual([
      "Dune",
      "The Hobbit",
    ]);
    expect(sortWatchlistItems(items, "year-desc").map((i) => i.workId)).toEqual([
      "OL893415W",
      "OL27482W",
    ]);
    expect(sortWatchlistItems(items, "priority").map((i) => i.workId)).toEqual([
      "OL893415W",
      "OL27482W",
    ]);
    expect(filterWatchlistItems(items, "herbert")).toHaveLength(1);
    expect(watchlistSortLinks("bhanu", "priority").some((l) => l.active)).toBe(true);
  });

  it("enforces profile privacy for visitors while allowing self", async () => {
    const store = createInMemoryWatchlistStore();
    await addToWatchlist(user, { book: duneBook, priority: "normal", note: "" }, store);

    const lookup: ProfileUserLookup = {
      async findByUsername(username) {
        if (username !== "bhanu") return null;
        return makePublicUser({
          privacy: {
            isPrivate: true,
            showDiary: true,
            showStats: true,
            showReviews: true,
            showNetwork: true,
          },
        });
      },
    };

    const visitorView = await getWatchlistPageData(
      "bhanu",
      { id: "u2", username: "other" },
      { store, userLookup: lookup },
    );
    expect(visitorView.isPrivate).toBe(true);
    expect(visitorView.items).toEqual([]);

    const ownerView = await getWatchlistPageData("bhanu", user, {
      store,
      userLookup: lookup,
    });
    expect(ownerView.isPrivate).toBe(false);
    expect(ownerView.isSelf).toBe(true);
    expect(ownerView.items).toHaveLength(1);
  });
});
