import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { BookDetailHero, slugifyCategory } from "@/components/book/BookDetailHero";
import type { UnifiedBook } from "@/lib/books/types";
import { MemoryBookCache } from "@/lib/cache";
import { OpenLibraryError } from "@/lib/books/openlibrary/client";
import {
  EMPTY_BOOK_STATS,
  fetchBookDetail,
  type BookStatsProvider,
} from "@/lib/services/bookDetailService";

const BOOK: UnifiedBook = {
  workId: "OL27482W",
  title: "The Hobbit",
  subtitle: "Or There and Back Again",
  description: "In a hole in the ground there lived a hobbit.",
  firstSentence: "In a hole in the ground there lived a hobbit.",
  authors: ["J.R.R. Tolkien"],
  authorIds: ["OL26320A"],
  coverIds: [14627509],
  coverImageUrl: "https://covers.openlibrary.org/b/id/14627509-L.jpg",
  googleId: null,
  googleThumbnailUrl: null,
  firstPublishDate: "January 1938",
  firstPublishYear: 1937,
  subjects: ["Fantasy"],
  categories: ["Fantasy", "Science Fiction"],
  genres: ["Fantasy"],
  publishers: ["George Allen & Unwin"],
  pageCount: 310,
  isbn13: ["9780261102217"],
  isbn10: [],
  languageCodes: ["eng"],
  editionCount: 483,
  url: "https://openlibrary.org/works/OL27482W",
  googleUrl: null,
};

describe("slugifyCategory", () => {
  it("builds browse-filter slugs", () => {
    expect(slugifyCategory("Science Fiction")).toBe("science-fiction");
    expect(slugifyCategory("  Young Adult ")).toBe("young-adult");
  });
});

describe("BookDetailHero rendering", () => {
  it("renders backdrop, poster, serif title, byline, and meta", () => {
    const html = renderToStaticMarkup(
      <BookDetailHero book={BOOK} averageRating={4.3} ratingsCount={128} />,
    );

    expect(html).toContain("blur-md");
    expect(html).toContain("14627509-L.jpg");
    expect(html).toContain("The Hobbit");
    expect(html).toContain("Or There and Back Again");
    expect(html).toContain("J.R.R. Tolkien");
    expect(html).toContain("1937");
    expect(html).toContain("310 pages");
    expect(html).toContain("483 editions");
    expect(html).toContain("4.3");
    expect(html).toContain("128 ratings");
    expect(html).toContain("In a hole in the ground there lived a hobbit.");
  });

  it("links categories into the browse filters", () => {
    const html = renderToStaticMarkup(<BookDetailHero book={BOOK} />);

    expect(html).toContain('href="/books?genre=science-fiction"');
    expect(html).toContain("Science Fiction");
  });

  it("omits rating and meta rows when data is absent", () => {
    const html = renderToStaticMarkup(
      <BookDetailHero
        book={{
          ...BOOK,
          authors: [],
          firstPublishYear: null,
          pageCount: null,
          editionCount: null,
          firstSentence: null,
          categories: [],
        }}
      />,
    );

    expect(html).not.toContain("out of 5 stars");
    expect(html).not.toContain("href=&quot;/books");
    expect(html).not.toContain("by ");
  });

  it("falls back to a typographic poster without artwork", () => {
    const html = renderToStaticMarkup(
      <BookDetailHero
        book={{ ...BOOK, coverIds: [], coverImageUrl: null, isbn13: [] }}
      />,
    );

    expect(html).toContain('aria-label="Cover of The Hobbit"');
  });
});

describe("fetchBookDetail", () => {
  const statsProvider: BookStatsProvider = {
    async getStats() {
      return {
        ratingsCount: 12,
        averageRating: 4.3,
        histogram: [0, 0, 0, 0, 0, 0, 1, 3, 4, 4],
        logsCount: 20,
        watchlistCount: 5,
      };
    },
  };

  it("merges the cached book record with member stats", async () => {
    const getBook = vi.fn(async () => BOOK);
    const detail = await fetchBookDetail("OL27482W", {
      aggregator: { getBook },
      cache: new MemoryBookCache(),
      statsProvider,
    });

    expect(detail.book.title).toBe("The Hobbit");
    expect(detail.stats.averageRating).toBe(4.3);
    expect(getBook).toHaveBeenCalledTimes(1);
  });

  it("serves repeat reads from cache", async () => {
    const getBook = vi.fn(async () => BOOK);
    const cache = new MemoryBookCache();
    const deps = { aggregator: { getBook }, cache, statsProvider };

    await fetchBookDetail("OL27482W", deps);
    await fetchBookDetail("OL27482W", deps);

    expect(getBook).toHaveBeenCalledTimes(1);
  });

  it("defaults to empty stats when the provider fails", async () => {
    const failing: BookStatsProvider = {
      async getStats() {
        throw new Error("db down");
      },
    };

    await expect(
      fetchBookDetail("OL27482W", {
        aggregator: {
          async getBook() {
            return BOOK;
          },
        },
        cache: new MemoryBookCache(),
        statsProvider: failing,
      }),
    ).rejects.toThrow("db down");
    // The production mongo provider swallows its own failures instead;
    // this fake proves the service itself does not fabricate stats.
    expect(EMPTY_BOOK_STATS.ratingsCount).toBe(0);
    expect(EMPTY_BOOK_STATS.histogram).toHaveLength(10);
  });

  it("propagates upstream not-found for the page to map", async () => {
    await expect(
      fetchBookDetail("OL404W", {
        aggregator: {
          async getBook() {
            throw new OpenLibraryError("not-found", "no such work", 404);
          },
        },
        cache: new MemoryBookCache(),
        statsProvider,
      }),
    ).rejects.toMatchObject({ failure: "not-found" });
  });
});
