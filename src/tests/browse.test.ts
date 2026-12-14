import { describe, expect, it } from "vitest";

import { GENRE_SLUGS } from "@/lib/catalog/genres";
import { MOODS, moodBySlug, moodMatchesBook } from "@/lib/catalog/moods";
import {
  browseBooks,
  countActiveFilters,
  decadesForBooks,
  filterCatalogBooks,
  inMemoryCatalogStore,
  parseBrowseFilters,
  seedCatalogBooks,
  type CatalogBook,
} from "@/lib/services/browseService";

function book(overrides: Partial<CatalogBook> = {}): CatalogBook {
  return {
    workId: "OL1W",
    title: "A Book",
    authors: ["An Author"],
    coverIds: [1],
    coverImageUrl: null,
    googleThumbnailUrl: null,
    isbn13: [],
    isbn10: [],
    categories: ["fantasy"],
    genres: ["fantasy"],
    subjects: ["Magic"],
    firstPublishYear: 1994,
    pageCount: 300,
    averageRating: 0,
    ratingsCount: 0,
    ...overrides,
  };
}

const CATALOG: CatalogBook[] = [
  book({ workId: "OL1W", title: "Old Fantasy", firstPublishYear: 1954, genres: ["fantasy"], categories: ["fantasy"], averageRating: 4.6, ratingsCount: 900 }),
  book({ workId: "OL2W", title: "Space Novel", firstPublishYear: 1965, genres: ["science-fiction"], categories: ["Science Fiction"], subjects: ["Space travel"], averageRating: 4.2, ratingsCount: 500 }),
  book({ workId: "OL3W", title: "Modern Romance", firstPublishYear: 2021, genres: ["romance"], categories: ["romance"], subjects: ["Love"], averageRating: 3.8, ratingsCount: 40 }),
  book({ workId: "OL4W", title: "Dark Thriller", firstPublishYear: 2012, genres: ["thriller"], categories: ["thriller"], subjects: ["Murder"], averageRating: 4.9, ratingsCount: 1200 }),
];

const NO_FILTERS = parseBrowseFilters({});

describe("mood vocabulary", () => {
  it("uses kebab slugs and valid genre slugs", () => {
    for (const mood of MOODS) {
      expect(mood.slug).toMatch(/^[a-z0-9-]+$/);
      expect(mood.label.trim().length).toBeGreaterThan(0);
      for (const genre of mood.genres) {
        expect(GENRE_SLUGS).toContain(genre);
      }
    }
    expect(new Set(MOODS.map((mood) => mood.slug)).size).toBe(MOODS.length);
  });

  it("matches books by genre and by subject keyword", () => {
    const magical = moodBySlug("magical");
    const dark = moodBySlug("dark");
    expect(magical).toBeDefined();
    expect(dark).toBeDefined();
    if (magical) {
      expect(moodMatchesBook(magical, ["Fantasy"])).toBe(true);
      expect(moodMatchesBook(magical, ["Magic"])).toBe(true);
      expect(moodMatchesBook(magical, ["history"])).toBe(false);
    }
    if (dark) {
      expect(moodMatchesBook(dark, ["Murder"])).toBe(true);
    }
  });
});

describe("parseBrowseFilters", () => {
  it("defaults cleanly on empty params", () => {
    expect(parseBrowseFilters({})).toEqual({
      query: "",
      genre: null,
      mood: null,
      decade: null,
      minRating: 0,
      sort: "title",
    });
  });

  it("validates decade, rating, and sort values", () => {
    const filters = parseBrowseFilters({
      q: "  dune  ",
      genre: "science-fiction",
      mood: "dark",
      decade: "1997",
      minRating: "4.24",
      sort: "bogus",
    });

    expect(filters.query).toBe("dune");
    expect(filters.decade).toBe(1990);
    expect(filters.minRating).toBe(4);
    expect(filters.sort).toBe("title");
    // query + genre + mood + decade + rating (sort is not a filter)
    expect(countActiveFilters(filters)).toBe(5);
  });

  it("rejects out-of-range decades and ratings", () => {
    const filters = parseBrowseFilters({ decade: "500", minRating: "99" });
    expect(filters.decade).toBeNull();
    expect(filters.minRating).toBe(5);
  });
});

describe("filterCatalogBooks", () => {
  it("filters by decade", () => {
    const result = filterCatalogBooks(CATALOG, {
      ...NO_FILTERS,
      decade: 1950,
    });
    expect(result.map((entry) => entry.title)).toEqual(["Old Fantasy"]);
  });

  it("filters by genre slug or label", () => {
    const bySlug = filterCatalogBooks(CATALOG, {
      ...NO_FILTERS,
      genre: "science-fiction",
    });
    const byLabel = filterCatalogBooks(CATALOG, {
      ...NO_FILTERS,
      genre: "Science Fiction",
    });
    expect(bySlug.map((entry) => entry.title)).toEqual(["Space Novel"]);
    expect(byLabel.map((entry) => entry.title)).toEqual(["Space Novel"]);
  });

  it("filters by mood and by minimum rating", () => {
    const dark = filterCatalogBooks(CATALOG, {
      ...NO_FILTERS,
      mood: "dark",
    });
    expect(dark.map((entry) => entry.title)).toEqual(["Dark Thriller"]);

    const rated = filterCatalogBooks(CATALOG, {
      ...NO_FILTERS,
      minRating: 4.5,
    });
    expect(rated.map((entry) => entry.title)).toEqual([
      "Dark Thriller",
      "Old Fantasy",
    ]);
  });

  it("matches free text against titles and authors", () => {
    const result = filterCatalogBooks(CATALOG, {
      ...NO_FILTERS,
      query: "romance",
    });
    expect(result.map((entry) => entry.title)).toEqual(["Modern Romance"]);
  });

  it("sorts by year and rating", () => {
    const byYear = filterCatalogBooks(CATALOG, {
      ...NO_FILTERS,
      sort: "year-desc",
    });
    expect(byYear.map((entry) => entry.firstPublishYear)).toEqual([
      2021, 2012, 1965, 1954,
    ]);

    const byRating = filterCatalogBooks(CATALOG, {
      ...NO_FILTERS,
      sort: "rating-desc",
    });
    expect(byRating[0]?.title).toBe("Dark Thriller");
  });

  it("derives decades newest-first", () => {
    expect(decadesForBooks(CATALOG)).toEqual([2020, 2010, 1960, 1950]);
  });
});

describe("browseBooks service", () => {
  it("runs filters through the store seam and reports decades", async () => {
    const result = await browseBooks(
      { ...NO_FILTERS, decade: 2010 },
      { store: inMemoryCatalogStore(CATALOG) },
    );

    expect(result.books.map((entry) => entry.title)).toEqual(["Dark Thriller"]);
    expect(result.total).toBe(1);
    expect(result.decades).toContain(2020);
    expect(result.activeFilterCount).toBe(1);
  });

  it("falls back to the seed set when the store fails", async () => {
    const result = await browseBooks(NO_FILTERS, {
      store: {
        async listBooks() {
          throw new Error("mongo down");
        },
      },
    });

    expect(result.books.length).toBe(seedCatalogBooks().length);
    expect(result.books.length).toBeGreaterThan(0);
  });

  it("seed catalog carries valid decades and genres", () => {
    const seeds = seedCatalogBooks();
    expect(seeds.length).toBeGreaterThanOrEqual(20);
    for (const decade of decadesForBooks(seeds)) {
      expect(decade % 10).toBe(0);
    }
  });
});
