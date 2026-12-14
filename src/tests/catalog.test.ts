import { describe, expect, it } from "vitest";

import { GENRES, GENRE_SLUGS, MAX_GENRES, genreLabel, isGenreSlug } from "@/lib/catalog/genres";
import {
  MAX_FAVORITE_BOOKS,
  SHELF_SEARCH_LIMIT,
  STARTER_SHELF,
  searchStarterShelf,
} from "@/lib/catalog/starterShelf";
import { coverUrl } from "@/lib/utils/coverUrl";

describe("genre vocabulary", () => {
  it("uses kebab-case slugs with human labels", () => {
    for (const genre of GENRES) {
      expect(genre.slug).toMatch(/^[a-z0-9-]+$/);
      expect(genre.label.trim().length).toBeGreaterThan(0);
    }
  });

  it("never repeats a slug", () => {
    expect(new Set(GENRE_SLUGS).size).toBe(GENRES.length);
  });

  it("offers at least as many genres as a member may pick", () => {
    expect(GENRES.length).toBeGreaterThanOrEqual(MAX_GENRES);
    expect(MAX_GENRES).toBe(10);
  });

  it("resolves labels and recognises slugs", () => {
    expect(genreLabel("science-fiction")).toBe("Science Fiction");
    expect(genreLabel("not-a-genre")).toBe("not-a-genre");
    expect(isGenreSlug("memoir")).toBe(true);
    expect(isGenreSlug("memoirs")).toBe(false);
  });
});

describe("starter shelf", () => {
  it("carries at least twenty curated books", () => {
    expect(STARTER_SHELF.length).toBeGreaterThanOrEqual(20);
  });

  it("uses real Open Library work ids", () => {
    for (const book of STARTER_SHELF) {
      expect(book.workId).toMatch(/^OL\d+W$/);
      expect(book.title.trim().length).toBeGreaterThan(0);
      expect(book.author.trim().length).toBeGreaterThan(0);
      expect(book.coverId).toBeGreaterThan(0);
    }
  });

  it("never offers the same work twice", () => {
    const ids = STARTER_SHELF.map((book) => book.workId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("caps how many books may be pinned", () => {
    expect(MAX_FAVORITE_BOOKS).toBe(4);
  });

  it("returns the whole shelf for an empty query", () => {
    expect(searchStarterShelf("")).toHaveLength(STARTER_SHELF.length);
    expect(searchStarterShelf("   ")).toHaveLength(STARTER_SHELF.length);
  });

  it("matches titles case-insensitively", () => {
    const hits = searchStarterShelf("DUNE");
    expect(hits.map((book) => book.workId)).toContain("OL893414W");
  });

  it("matches authors", () => {
    const hits = searchStarterShelf("tolkien");
    expect(hits.length).toBeGreaterThanOrEqual(2);
    for (const hit of hits) {
      expect(hit.author.toLowerCase()).toContain("tolkien");
    }
  });

  it("respects the result limit", () => {
    expect(searchStarterShelf("the", 3)).toHaveLength(3);
  });

  it("returns nothing for a query with no matches", () => {
    expect(searchStarterShelf("zzzz-no-such-book")).toEqual([]);
  });

  it("defaults search results to the scannable limit", () => {
    expect(SHELF_SEARCH_LIMIT).toBeGreaterThan(0);
    expect(searchStarterShelf("the").length).toBeLessThanOrEqual(
      SHELF_SEARCH_LIMIT,
    );
  });
});

describe("coverUrl", () => {
  it("builds the Open Library cover URL at the requested size", () => {
    expect(coverUrl(11481354, "M")).toBe(
      "https://covers.openlibrary.org/b/id/11481354-M.jpg",
    );
    expect(coverUrl(11481354, "S")).toBe(
      "https://covers.openlibrary.org/b/id/11481354-S.jpg",
    );
    expect(coverUrl(11481354)).toBe(
      "https://covers.openlibrary.org/b/id/11481354-M.jpg",
    );
  });

  it("truncates fractional ids", () => {
    expect(coverUrl(12.7)).toBe("https://covers.openlibrary.org/b/id/12-M.jpg");
  });

  it("reports no cover for missing or unusable ids", () => {
    expect(coverUrl(null)).toBeNull();
    expect(coverUrl(undefined)).toBeNull();
    expect(coverUrl(0)).toBeNull();
    expect(coverUrl(-3)).toBeNull();
    expect(coverUrl(Number.NaN)).toBeNull();
    expect(coverUrl(Number.POSITIVE_INFINITY)).toBeNull();
  });
});
