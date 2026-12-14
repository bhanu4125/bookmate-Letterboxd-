import { describe, expect, it } from "vitest";

import {
  BookAggregator,
  isSameBookHit,
  mergeSearchHit,
  mergeWorkWithGoogle,
  titleKey,
  type GoogleBooksLike,
  type OpenLibraryLike,
} from "@/lib/books";
import type { GoogleBook } from "@/lib/books/googlebooks";
import type {
  BookWork,
  BookWorkHit,
} from "@/lib/books/openlibrary";

/* ------------------------------------------------------------------ */
/* Fixtures                                                            */
/* ------------------------------------------------------------------ */

const WORK: BookWork = {
  workId: "OL27482W",
  title: "The Hobbit",
  subtitle: null,
  description: "Short OL blurb.",
  firstSentence: "In a hole in the ground there lived a hobbit.",
  coverIds: [14627509],
  firstPublishDate: "January 1938",
  firstPublishYear: 1938,
  subjects: ["Fantasy", "Hobbits"],
  subjectPlaces: ["Middle-earth"],
  subjectTimes: ["Third Age"],
  genres: ["Fantasy"],
  authorIds: ["OL26320A"],
  url: "https://openlibrary.org/works/OL27482W",
};

const GOOGLE: GoogleBook = {
  googleId: "zyTCAlFPjgYC",
  title: "The Hobbit",
  subtitle: "Or There and Back Again",
  authors: ["J.R.R. Tolkien"],
  publisher: "Houghton Mifflin Harcourt",
  publishedDate: "1937",
  publishYear: 1937,
  description:
    "A much longer Google description of Bilbo Baggins and his adventure.",
  pageCount: 310,
  categories: ["Fiction", "Fantasy"],
  language: "en",
  isbn10: ["0261102214"],
  isbn13: ["9780261102217"],
  thumbnailUrl: "https://books.google.com/thumb.jpg",
  smallThumbnailUrl: null,
  textSnippet: null,
  url: "https://books.google.com/books?id=zyTCAlFPjgYC",
};

const HIT: BookWorkHit = {
  workId: "OL27482W",
  title: "The Hobbit",
  authors: ["J.R.R. Tolkien"],
  coverId: 14627509,
  firstPublishYear: 1937,
  editionCount: 483,
  subjects: ["Fantasy"],
};

/* ------------------------------------------------------------------ */
/* Pure merge helpers                                                  */
/* ------------------------------------------------------------------ */

describe("titleKey", () => {
  it("normalizes titles for cross-source matching", () => {
    expect(titleKey("The Hobbit")).toBe("hobbit");
    expect(titleKey("  DUNE ")).toBe("dune");
    expect(titleKey("Harry Potter and the Sorcerer's Stone")).toBe(
      "harry potter and the sorcerer s stone",
    );
  });
});

describe("mergeWorkWithGoogle", () => {
  it("prefers the longer description and Google page count", () => {
    const merged = mergeWorkWithGoogle(WORK, GOOGLE, {
      isbn13: ["9780261102217"],
      editionCount: 483,
      pageCount: 999,
    });

    expect(merged.description).toContain("much longer");
    expect(merged.pageCount).toBe(310);
    expect(merged.editionCount).toBe(483);
    expect(merged.googleId).toBe("zyTCAlFPjgYC");
    expect(merged.coverImageUrl).toBe("https://books.google.com/thumb.jpg");
    expect(merged.authors).toEqual(["J.R.R. Tolkien"]);
  });

  it("unions categories case-insensitively", () => {
    const merged = mergeWorkWithGoogle(WORK, GOOGLE);

    expect(merged.categories).toEqual(["Fantasy", "Hobbits", "Fiction"]);
    expect(merged.subjects).toEqual(["Fantasy", "Hobbits"]);
    expect(merged.isbn13).toEqual(["9780261102217"]);
  });

  it("works Open-Library-only with OL cover and edition page count", () => {
    const merged = mergeWorkWithGoogle(WORK, null, {
      authors: ["J.R.R. Tolkien"],
      pageCount: 320,
      isbn13: ["9780000000002"],
    });

    expect(merged.description).toBe("Short OL blurb.");
    expect(merged.pageCount).toBe(320);
    expect(merged.googleId).toBeNull();
    expect(merged.coverImageUrl).toBe(
      "https://covers.openlibrary.org/b/id/14627509-L.jpg",
    );
    expect(merged.authors).toEqual(["J.R.R. Tolkien"]);
  });

  it("returns a null cover when neither source has one", () => {
    const merged = mergeWorkWithGoogle({ ...WORK, coverIds: [] }, null);

    expect(merged.coverImageUrl).toBeNull();
  });
});

describe("search hit matching", () => {
  it("matches on normalized title plus author surname", () => {
    expect(isSameBookHit(HIT, GOOGLE)).toBe(true);
    expect(isSameBookHit(HIT, { ...GOOGLE, title: "Dune" })).toBe(false);
    expect(
      isSameBookHit(HIT, { ...GOOGLE, authors: ["Someone Else"] }),
    ).toBe(false);
  });

  it("merges a matched Google book into an OL hit", () => {
    const merged = mergeSearchHit(HIT, GOOGLE);

    expect(merged).toMatchObject({
      workId: "OL27482W",
      googleId: "zyTCAlFPjgYC",
      authors: ["J.R.R. Tolkien"],
      editionCount: 483,
      thumbnailUrl: "https://books.google.com/thumb.jpg",
    });
    expect(merged.description).toContain("Bilbo");
  });

  it("falls back to the OL cover URL without Google data", () => {
    const merged = mergeSearchHit(HIT, null);

    expect(merged.thumbnailUrl).toBe(
      "https://covers.openlibrary.org/b/id/14627509-M.jpg",
    );
    expect(merged.googleId).toBeNull();
  });
});

/* ------------------------------------------------------------------ */
/* Aggregator with fake clients                                        */
/* ------------------------------------------------------------------ */

function fakeOpenLibrary(
  overrides: Partial<OpenLibraryLike> = {},
): OpenLibraryLike {
  return {
    async getWork() {
      return WORK;
    },
    async getEditions() {
      return {
        workId: "OL27482W",
        total: 483,
        nextOffset: 1,
        editions: [
          {
            editionId: "OL1M",
            workId: "OL27482W",
            title: "The Hobbit",
            subtitle: null,
            description: null,
            coverIds: [14627509],
            isbn10: ["0261102214"],
            isbn13: ["9780261102217"],
            publishDate: "1937",
            publishYear: 1937,
            publishers: ["George Allen & Unwin"],
            pageCount: 310,
            languageCodes: ["eng"],
            format: "Hardcover",
            url: "https://openlibrary.org/books/OL1M",
          },
        ],
      };
    },
    async getEdition() {
      throw new Error("not used");
    },
    async getAuthor() {
      return { authorId: "OL26320A", name: "J.R.R. Tolkien" };
    },
    async searchWorks() {
      return { total: 1, hits: [HIT] };
    },
    ...overrides,
  };
}

function fakeGoogle(overrides: Partial<GoogleBooksLike> = {}): GoogleBooksLike {
  return {
    async getByIsbn() {
      return GOOGLE;
    },
    async searchVolumes() {
      return { totalItems: 1, books: [GOOGLE] };
    },
    ...overrides,
  };
}

describe("BookAggregator.getBook", () => {
  it("merges OL identity with Google enrichment by ISBN", async () => {
    let lookedUpIsbn: string | undefined;
    const aggregator = new BookAggregator({
      openLibrary: fakeOpenLibrary(),
      googleBooks: fakeGoogle({
        async getByIsbn(isbn) {
          lookedUpIsbn = isbn;
          return GOOGLE;
        },
      }),
    });

    const book = await aggregator.getBook("OL27482W");

    expect(lookedUpIsbn).toBe("9780261102217");
    expect(book.workId).toBe("OL27482W");
    expect(book.pageCount).toBe(310);
    expect(book.editionCount).toBe(483);
    expect(book.publishers).toContain("George Allen & Unwin");
    expect(book.publishers).toContain("Houghton Mifflin Harcourt");
    expect(book.languageCodes).toEqual(["eng"]);
  });

  it("degrades to Open-Library-only when Google fails", async () => {
    const aggregator = new BookAggregator({
      openLibrary: fakeOpenLibrary(),
      googleBooks: fakeGoogle({
        async getByIsbn() {
          throw new Error("quota exhausted");
        },
      }),
    });

    const book = await aggregator.getBook("OL27482W");

    expect(book.googleId).toBeNull();
    expect(book.pageCount).toBe(310); // from the scanned edition
    expect(book.authors).toEqual(["J.R.R. Tolkien"]); // resolved via OL author
  });

  it("propagates Open Library not-found errors", async () => {
    const aggregator = new BookAggregator({
      openLibrary: fakeOpenLibrary({
        async getWork() {
          throw new Error("no such work");
        },
      }),
      googleBooks: fakeGoogle(),
    });

    await expect(aggregator.getBook("OL1W")).rejects.toThrow("no such work");
  });
});

describe("BookAggregator.searchBooks", () => {
  it("merges matches and appends Google-only hits", async () => {
    const unmatched: GoogleBook = {
      ...GOOGLE,
      googleId: "only-google",
      title: "Google Only Book",
      authors: ["New Author"],
    };
    const aggregator = new BookAggregator({
      openLibrary: fakeOpenLibrary(),
      googleBooks: fakeGoogle({
        async searchVolumes() {
          return { totalItems: 2, books: [GOOGLE, unmatched] };
        },
      }),
    });

    const page = await aggregator.searchBooks("hobbit");

    expect(page.total).toBe(1);
    expect(page.hits).toHaveLength(2);
    expect(page.hits[0]).toMatchObject({
      workId: "OL27482W",
      googleId: "zyTCAlFPjgYC",
    });
    expect(page.hits[1]).toMatchObject({
      workId: null,
      googleId: "only-google",
      title: "Google Only Book",
    });
  });

  it("survives a Google outage with OL hits only", async () => {
    const aggregator = new BookAggregator({
      openLibrary: fakeOpenLibrary(),
      googleBooks: fakeGoogle({
        async searchVolumes() {
          throw new Error("down");
        },
      }),
    });

    const page = await aggregator.searchBooks("hobbit");

    expect(page.hits).toHaveLength(1);
    expect(page.hits[0]?.googleId).toBeNull();
  });
});

describe("BookAggregator.getEdition", () => {
  it("enriches an edition with Google page count when OL lacks one", async () => {
    const aggregator = new BookAggregator({
      openLibrary: fakeOpenLibrary({
        async getEdition() {
          return {
            editionId: "OL1M",
            workId: "OL27482W",
            title: "The Hobbit",
            subtitle: null,
            description: null,
            coverIds: [],
            isbn10: [],
            isbn13: ["9780261102217"],
            publishDate: "1937",
            publishYear: 1937,
            publishers: [],
            pageCount: null,
            languageCodes: ["eng"],
            format: null,
            url: "https://openlibrary.org/books/OL1M",
          };
        },
      }),
      googleBooks: fakeGoogle(),
    });

    const edition = await aggregator.getEdition("OL1M");

    expect(edition.pageCount).toBe(310);
    expect(edition.description).toContain("Bilbo");
    expect(edition.googleId).toBe("zyTCAlFPjgYC");
  });
});
