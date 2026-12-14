import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { FriendsRatings } from "@/components/book/FriendsRatings";
import {
  computeFriendSummary,
  histogramFromRatings,
  type FriendRating,
} from "@/lib/books/friendsRatings";
import { fetchBookDetail } from "@/lib/services/bookDetailService";
import { MemoryBookCache } from "@/lib/cache";
import type { UnifiedBook } from "@/lib/books/types";

const RATINGS: FriendRating[] = [
  {
    username: "bhanu4125",
    displayName: "Bhanu Reddy",
    avatarUrl: null,
    rating: 4.5,
    reviewSnippet: "A heist in space that earns every page.",
    ratedAtLabel: "Mar 2026",
  },
  {
    username: "sara_reads",
    displayName: "Sara",
    avatarUrl: null,
    rating: 5,
    reviewSnippet: null,
    ratedAtLabel: null,
  },
  {
    username: "quietreader",
    displayName: null,
    avatarUrl: null,
    rating: 3.5,
    reviewSnippet: "",
  },
];

describe("friend summary math", () => {
  it("buckets half-star ratings into the ten slots", () => {
    expect(histogramFromRatings([0.5, 5, 5, 3.5])).toEqual([
      1, 0, 0, 0, 0, 0, 1, 0, 0, 2,
    ]);
    expect(histogramFromRatings([0, 7, Number.NaN])).toEqual(Array(10).fill(0));
  });

  it("averages valid ratings and ignores invalid ones", () => {
    const summary = computeFriendSummary([
      ...RATINGS,
      { username: "broken", rating: 42 },
    ]);

    expect(summary.count).toBe(3);
    expect(summary.average).toBeCloseTo(13 / 3, 5);
    expect(summary.histogram.reduce((a, b) => a + b, 0)).toBe(3);
  });

  it("reports null average for an empty set", () => {
    expect(computeFriendSummary([])).toEqual({
      count: 0,
      average: null,
      histogram: Array(10).fill(0),
    });
  });
});

describe("FriendsRatings rendering", () => {
  it("renders member rows with stars, snippets, and summary", () => {
    const html = renderToStaticMarkup(
      <FriendsRatings ratings={RATINGS} currentUserRating={4.5} />,
    );

    expect(html).toContain("Friends’ ratings");
    expect(html).toContain("Bhanu Reddy");
    expect(html).toContain("@bhanu4125");
    expect(html).toContain('href="/@bhanu4125"');
    expect(html).toContain("A heist in space");
    expect(html).toContain("Mar 2026");
    expect(html).toContain("Your rating");
    expect(html).toContain("4.3");
    expect(html).toContain("(3 friends)");
  });

  it("caps visible rows with a +N more footer", () => {
    const html = renderToStaticMarkup(
      <FriendsRatings ratings={RATINGS} maxVisible={2} />,
    );

    expect(html).toContain("+1 more friend");
    expect(html).not.toContain("quietreader");
  });

  it("renders the honest empty state", () => {
    const html = renderToStaticMarkup(<FriendsRatings ratings={[]} />);

    expect(html).toContain("No friends have rated this yet");
    expect(html).toContain("members you follow");
  });

  it("falls back to the username when no display name exists", () => {
    const html = renderToStaticMarkup(
      <FriendsRatings
        ratings={[{ username: "quietreader", rating: 4, avatarUrl: null }]}
      />,
    );

    expect(html).toContain("quietreader");
  });
});

describe("fetchBookDetail friends ratings", () => {
  const BOOK: UnifiedBook = {
    workId: "OL27482W",
    title: "The Hobbit",
    subtitle: null,
    description: null,
    firstSentence: null,
    authors: [],
    authorIds: [],
    coverIds: [],
    coverImageUrl: null,
    googleId: null,
    googleThumbnailUrl: null,
    firstPublishDate: null,
    firstPublishYear: null,
    subjects: [],
    categories: [],
    genres: [],
    publishers: [],
    pageCount: null,
    isbn13: [],
    isbn10: [],
    languageCodes: [],
    editionCount: null,
    url: "https://openlibrary.org/works/OL27482W",
    googleUrl: null,
  };

  const emptyStats = {
    async getStats() {
      return {
        ratingsCount: 0,
        averageRating: 0,
        histogram: Array(10).fill(0),
        logsCount: 0,
        watchlistCount: 0,
      };
    },
  };

  it("forwards the viewer id and returns provider ratings", async () => {
    let seenViewer: string | null | undefined;
    const detail = await fetchBookDetail("OL27482W", {
      cache: new MemoryBookCache(),
      viewerUserId: "user-1",
      aggregator: {
        async getBook() {
          return BOOK;
        },
      },
      statsProvider: emptyStats,
      friendsRatingsProvider: {
        async getFriendRatings(_workId, viewerUserId) {
          seenViewer = viewerUserId;
          return RATINGS;
        },
      },
    });

    expect(seenViewer).toBe("user-1");
    expect(detail.friendsRatings).toHaveLength(3);
  });

  it("defaults to an empty list and survives provider failures", async () => {
    const base = {
      cache: new MemoryBookCache(),
      aggregator: {
        async getBook() {
          return BOOK;
        },
      },
      statsProvider: emptyStats,
    };

    const withDefault = await fetchBookDetail("OL27482W", base);
    expect(withDefault.friendsRatings).toEqual([]);

    const withFailing = await fetchBookDetail("OL27482W", {
      ...base,
      cache: new MemoryBookCache(),
      friendsRatingsProvider: {
        async getFriendRatings() {
          throw new Error("social graph down");
        },
      },
    });
    expect(withFailing.friendsRatings).toEqual([]);
  });
});
