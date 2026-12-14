import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  EditionSelector,
  formatEditionMeta,
  sortEditionsForDisplay,
} from "@/components/book/EditionSelector";
import type { BookEdition } from "@/lib/books/openlibrary/types";
import { fetchBookDetail } from "@/lib/services/bookDetailService";
import { MemoryBookCache } from "@/lib/cache";
import type { UnifiedBook } from "@/lib/books/types";

function edition(overrides: Partial<BookEdition> = {}): BookEdition {
  return {
    editionId: "OL1M",
    workId: "OL27482W",
    title: "The Hobbit",
    subtitle: null,
    description: null,
    coverIds: [14627509],
    isbn10: [],
    isbn13: ["9780261102217"],
    publishDate: "1937",
    publishYear: 1937,
    publishers: ["George Allen & Unwin"],
    pageCount: 310,
    languageCodes: ["eng"],
    format: "Hardcover",
    url: "https://openlibrary.org/books/OL1M",
    ...overrides,
  };
}

const EDITIONS: BookEdition[] = [
  edition({ editionId: "OL-old", publishYear: 1937, format: "Hardcover", title: "First Edition" }),
  edition({ editionId: "OL-new-ebook", publishYear: 2012, format: "eBook", title: "Ebook Edition", coverIds: [] }),
  edition({ editionId: "OL-new-paper", publishYear: 2012, format: "Paperback", title: "Paperback Edition" }),
  edition({ editionId: "OL-undated", publishYear: null, format: null, title: "Undated Edition" }),
];

describe("sortEditionsForDisplay", () => {
  it("orders newest first, undated last, paperback before ebook per year", () => {
    const sorted = sortEditionsForDisplay(EDITIONS);

    expect(sorted.map((entry) => entry.editionId)).toEqual([
      "OL-new-paper",
      "OL-new-ebook",
      "OL-old",
      "OL-undated",
    ]);
  });

  it("does not mutate the input array", () => {
    const input = [...EDITIONS];
    sortEditionsForDisplay(input);
    expect(input.map((entry) => entry.editionId)).toEqual(
      EDITIONS.map((entry) => entry.editionId),
    );
  });
});

describe("formatEditionMeta", () => {
  it("joins format, year, publisher, pages, and ISBN", () => {
    expect(formatEditionMeta(edition())).toBe(
      "Hardcover · 1937 · George Allen & Unwin · 310 pp. · ISBN 9780261102217",
    );
  });

  it("omits missing pieces", () => {
    expect(
      formatEditionMeta(
        edition({ format: null, publishYear: null, publishers: [], pageCount: null, isbn13: [], isbn10: [] }),
      ),
    ).toBe("");
  });
});

describe("EditionSelector rendering", () => {
  it("renders selectable rows newest-first with covers and meta", () => {
    const html = renderToStaticMarkup(<EditionSelector editions={EDITIONS} />);

    expect(html.match(/<button/g)).toHaveLength(4);
    expect(html.indexOf("Paperback Edition")).toBeLessThan(
      html.indexOf("First Edition"),
    );
    expect(html).toContain("14627509-S.jpg");
    expect(html).toContain("ISBN 9780261102217");
  });

  it("marks the controlled selection with ring and check", () => {
    const html = renderToStaticMarkup(
      <EditionSelector editions={EDITIONS} selectedEditionId="OL-old" />,
    );

    expect(html).toContain("border-accent-green");
    expect(html).toContain("Selected");
    expect(html).toContain('aria-pressed="true"');
  });

  it("shows the hidden-edition count", () => {
    const html = renderToStaticMarkup(
      <EditionSelector editions={EDITIONS} totalEditions={483} />,
    );

    expect(html).toContain("Showing 4 of 483 editions");
  });

  it("renders an honest empty state", () => {
    const html = renderToStaticMarkup(<EditionSelector editions={[]} />);

    expect(html).toContain("No editions recorded");
    expect(html).not.toContain("<button");
  });
});

describe("fetchBookDetail editions", () => {
  const BOOK: UnifiedBook = {
    workId: "OL27482W",
    title: "The Hobbit",
    subtitle: null,
    description: null,
    firstSentence: null,
    authors: ["J.R.R. Tolkien"],
    authorIds: [],
    coverIds: [],
    coverImageUrl: null,
    googleId: null,
    googleThumbnailUrl: null,
    firstPublishDate: "1937",
    firstPublishYear: 1937,
    subjects: [],
    categories: [],
    genres: [],
    publishers: [],
    pageCount: null,
    isbn13: [],
    isbn10: [],
    languageCodes: [],
    editionCount: 483,
    url: "https://openlibrary.org/works/OL27482W",
    googleUrl: null,
  };

  it("includes the first editions page when editionLimit is set", async () => {
    const detail = await fetchBookDetail("OL27482W", {
      editionLimit: 20,
      cache: new MemoryBookCache(),
      aggregator: {
        async getBook() {
          return BOOK;
        },
        async getEditions(_id, options) {
          expect(options).toEqual({ limit: 20, offset: 0 });
          return { workId: "OL27482W", total: 483, nextOffset: 20, editions: EDITIONS };
        },
      },
      statsProvider: {
        async getStats() {
          return {
            ratingsCount: 0,
            averageRating: 0,
            histogram: Array(10).fill(0),
            logsCount: 0,
            watchlistCount: 0,
          };
        },
      },
    });

    expect(detail.editions?.total).toBe(483);
    expect(detail.editions?.editions).toHaveLength(4);
  });

  it("degrades to null editions when the editions call fails", async () => {
    const detail = await fetchBookDetail("OL27482W", {
      editionLimit: 20,
      cache: new MemoryBookCache(),
      aggregator: {
        async getBook() {
          return BOOK;
        },
        async getEditions() {
          throw new Error("upstream down");
        },
      },
      statsProvider: {
        async getStats() {
          return {
            ratingsCount: 0,
            averageRating: 0,
            histogram: Array(10).fill(0),
            logsCount: 0,
            watchlistCount: 0,
          };
        },
      },
    });

    expect(detail.editions).toBeNull();
    expect(detail.book.title).toBe("The Hobbit");
  });
});
