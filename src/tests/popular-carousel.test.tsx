import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  ActivityTicker,
  PopularThisWeek,
  popularityLabel,
} from "@/components/social/PopularThisWeek";
import type { CatalogBook } from "@/lib/services/browseService";
import {
  getPopularThisWeek,
  popularityScore,
  rankPopularBooks,
  seedPopularStore,
} from "@/lib/services/popularService";
import type { PublicActivityEvent } from "@/lib/db/models/activityEvent";

function book(partial: Partial<CatalogBook> & { workId: string }): CatalogBook {
  return {
    title: partial.workId,
    authors: ["An Author"],
    coverIds: [],
    coverImageUrl: null,
    googleThumbnailUrl: null,
    isbn13: [],
    isbn10: [],
    categories: [],
    genres: [],
    subjects: [],
    firstPublishYear: 2000,
    pageCount: null,
    averageRating: 0,
    ratingsCount: 0,
    ...partial,
  };
}

const BOOKS: CatalogBook[] = [
  book({ workId: "OL1W", title: "Quiet Gem", averageRating: 5, ratingsCount: 3 }),
  book({ workId: "OL2W", title: "Beloved Classic", averageRating: 4.5, ratingsCount: 200 }),
  book({ workId: "OL3W", title: "Unrated", averageRating: 0, ratingsCount: 0 }),
  book({ workId: "OL4W", title: "Solid Hit", averageRating: 4, ratingsCount: 100 }),
];

describe("popular ranking", () => {
  it("weights volume by average rating and excludes unrated", () => {
    expect(popularityScore({ ratingsCount: 200, averageRating: 4.5 })).toBe(900);
    expect(popularityScore({ ratingsCount: 10, averageRating: 0 })).toBe(10);
    const ranked = rankPopularBooks(BOOKS);
    expect(ranked.map((b) => b.workId)).toEqual(["OL2W", "OL4W", "OL1W"]);
  });

  it("breaks ties by title and respects the limit", () => {
    const tied = [
      book({ workId: "OL1W", title: "Beta", averageRating: 4, ratingsCount: 10 }),
      book({ workId: "OL2W", title: "Alpha", averageRating: 4, ratingsCount: 10 }),
    ];
    expect(rankPopularBooks(tied).map((b) => b.title)).toEqual(["Alpha", "Beta"]);
    expect(rankPopularBooks(BOOKS, 2)).toHaveLength(2);
    expect(rankPopularBooks(BOOKS, 0)).toHaveLength(1);
  });

  it("loads from an injected store with seed fallback", async () => {
    const fromStore = await getPopularThisWeek(2, {
      async listBooks() {
        return BOOKS;
      },
    });
    expect(fromStore.map((b) => b.workId)).toEqual(["OL2W", "OL4W"]);

    // The seed catalog carries no member ratings yet, so both the
    // failure fallback and the seed store rank empty — the rail
    // hides itself rather than inventing popularity.
    const failing = await getPopularThisWeek(3, {
      async listBooks() {
        throw new Error("boom");
      },
    });
    expect(failing).toEqual([]);

    const seeded = await getPopularThisWeek(10, seedPopularStore());
    expect(seeded).toEqual([]);
  });
});

describe("PopularThisWeek", () => {
  it("renders ranked tiles with scores", () => {
    expect(popularityLabel(BOOKS[1] as CatalogBook)).toBe("200 ratings");
    const html = renderToStaticMarkup(<PopularThisWeek books={rankPopularBooks(BOOKS)} />);
    expect(html).toContain("Popular this week");
    expect(html).toContain("Beloved Classic");
    expect(html).toContain(">1<");
    expect(html).toContain("200 ratings");
    expect(html).toContain("4.5");
  });

  it("renders nothing for an empty ranking", () => {
    expect(renderToStaticMarkup(<PopularThisWeek books={[]} />)).toBe("");
  });
});

function event(partial: Partial<PublicActivityEvent> = {}): PublicActivityEvent {
  return {
    id: "evt-1",
    type: "book-logged",
    actorId: "user-2",
    actorUsername: "reader2",
    subjectId: "OL1W",
    subjectType: "book",
    subjectTitle: "The Hobbit",
    bookWorkId: "OL1W",
    recipientId: null,
    createdAt: "2026-01-15T12:00:00.000Z",
    ...partial,
  };
}

describe("ActivityTicker", () => {
  it("renders recent activity items", () => {
    const html = renderToStaticMarkup(
      <ActivityTicker events={[event(), event({ id: "evt-2", subjectTitle: "Dune" })]} />,
    );
    expect(html).toContain("Latest activity");
    expect(html).toContain("reader2");
    expect(html).toContain("The Hobbit");
    expect(html).toContain("Dune");
  });

  it("renders nothing when empty", () => {
    expect(renderToStaticMarkup(<ActivityTicker events={[]} />)).toBe("");
  });
});
