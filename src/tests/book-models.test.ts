import { describe, expect, it } from "vitest";

import {
  Book,
  Edition,
  toPublicBook,
  toPublicEdition,
  unifiedBookToData,
  unifiedEditionToData,
  type BookDocument,
  type EditionDocument,
} from "@/lib/db/models";
import type { UnifiedBook, UnifiedEdition } from "@/lib/books/types";

/** In-memory documents — no MongoDB connection required. */
type TestBook = BookDocument & { validate(): Promise<void> };
type TestEdition = EditionDocument & { validate(): Promise<void> };

function makeBook(overrides: Record<string, unknown> = {}): TestBook {
  return new Book({
    workId: "OL27482W",
    title: "The Hobbit",
    url: "https://openlibrary.org/works/OL27482W",
    ...overrides,
  }) as unknown as TestBook;
}

function makeEdition(overrides: Record<string, unknown> = {}): TestEdition {
  return new Edition({
    editionId: "OL63861672M",
    workId: "OL27482W",
    title: "The Hobbit",
    url: "https://openlibrary.org/books/OL63861672M",
    ...overrides,
  }) as unknown as TestEdition;
}

const UNIFIED: UnifiedBook = {
  workId: "OL27482W",
  title: "The Hobbit",
  subtitle: null,
  description: "A tale of high adventure.",
  firstSentence: "In a hole in the ground…",
  authors: ["J.R.R. Tolkien"],
  authorIds: ["OL26320A"],
  coverIds: [14627509],
  coverImageUrl: "https://covers.openlibrary.org/b/id/14627509-L.jpg",
  googleId: "zyTCAlFPjgYC",
  googleThumbnailUrl: "https://books.google.com/thumb.jpg",
  firstPublishDate: "January 1938",
  firstPublishYear: 1938,
  subjects: ["Fantasy"],
  categories: ["Fantasy", "Fiction"],
  genres: ["Fantasy"],
  publishers: ["George Allen & Unwin"],
  pageCount: 310,
  isbn13: ["9780261102217"],
  isbn10: ["0261102214"],
  languageCodes: ["eng"],
  editionCount: 483,
  url: "https://openlibrary.org/works/OL27482W",
  googleUrl: "https://books.google.com/books?id=zyTCAlFPjgYC",
};

describe("book schema", () => {
  it("is strict with timestamps and defaults catalog lists to empty", async () => {
    const book = makeBook();

    expect(Book.schema.get("strict")).toBe(true);
    expect(Book.schema.get("timestamps")).toBe(true);
    await book.validate();

    expect([...book.authors]).toEqual([]);
    expect(book.stats.ratingsCount).toBe(0);
    expect(book.stats.histogram).toHaveLength(10);
    expect(book.source).toBe("aggregated");
  });

  it("requires a well-formed work id and title", async () => {
    await expect(makeBook({ workId: "1984" }).validate()).rejects.toThrow(
      /work id/i,
    );
    await expect(makeBook({ title: "" }).validate()).rejects.toThrow(/title/i);
  });

  it("normalizes lists and cover ids on validate", async () => {
    const book = makeBook({
      authors: [" J.R.R. Tolkien ", "j.r.r. tolkien", ""],
      categories: ["Fantasy", "fantasy", "Fiction"],
      coverIds: [14627509, 14627509, 0, -3, 12.5],
      isbn13: ["9780261102217", "9780261102217"],
    });

    await book.validate();

    expect([...book.authors]).toEqual(["J.R.R. Tolkien"]);
    expect([...book.categories]).toEqual(["Fantasy", "Fiction"]);
    expect([...book.coverIds]).toEqual([14627509]);
    expect([...book.isbn13]).toEqual(["9780261102217"]);
  });

  it("pads partial histograms and clamps the average rating", async () => {
    const book = makeBook({
      stats: { ratingsCount: 3, averageRating: 9, histogram: [1, 2, 3] },
    });

    await book.validate();

    expect(book.stats.histogram).toHaveLength(10);
    expect(book.stats.histogram.slice(0, 3)).toEqual([1, 2, 3]);
    expect(book.stats.averageRating).toBe(5);
  });

  it("registers the catalog indexes", () => {
    const keys = Book.schema
      .indexes()
      .map(([fields]) => Object.keys(fields));

    expect(keys).toEqual(
      expect.arrayContaining([
        ["workId"],
        ["title", "authors", "subtitle"],
        ["firstPublishYear"],
        ["categories"],
        ["stats.averageRating", "stats.ratingsCount"],
        ["isbn13"],
        ["googleId"],
      ]),
    );
    expect(Book.schema.path("workId")?.options.unique).toBe(true);
  });

  it("exposes bookUrl and primaryCoverId virtuals", async () => {
    const book = makeBook({ coverIds: [42, 7] });
    await book.validate();

    expect(book.bookUrl).toBe("/book/OL27482W");
    expect(book.primaryCoverId).toBe(42);
    expect(makeBook().primaryCoverId).toBeNull();
  });
});

describe("toPublicBook / unifiedBookToData", () => {
  it("projects a document onto the public shape with stats", async () => {
    const book = makeBook({
      authors: ["J.R.R. Tolkien"],
      stats: { ratingsCount: 12, averageRating: 4.3, histogram: [0, 0, 1, 2] },
    });
    await book.validate();

    const pub = toPublicBook(book);

    expect(pub.workId).toBe("OL27482W");
    expect(pub.stats.ratingsCount).toBe(12);
    expect(pub.stats.averageRating).toBe(4.3);
    expect(pub.stats.histogram).toHaveLength(10);
    expect(pub.bookUrl).toBe("/book/OL27482W");
    expect(pub).not.toHaveProperty("_id");
  });

  it("round-trips unified records through document data", async () => {
    const data = unifiedBookToData(UNIFIED);
    const book = makeBook(data);
    await book.validate();

    const pub = toPublicBook(book);

    expect(pub.title).toBe(UNIFIED.title);
    expect(pub.pageCount).toBe(310);
    expect(pub.editionCount).toBe(483);
    expect(pub.isbn13).toEqual(["9780261102217"]);
    expect(data).not.toHaveProperty("stats");
  });
});

describe("edition schema", () => {
  it("requires well-formed edition and work ids", async () => {
    await expect(makeEdition({ editionId: "OL1W" }).validate()).rejects.toThrow(
      /edition id/i,
    );
    await expect(makeEdition({ workId: "nope" }).validate()).rejects.toThrow(
      /work id/i,
    );
    await makeEdition().validate();
  });

  it("detects ebook formats and dedupes lists", async () => {
    const edition = makeEdition({
      format: "eBook",
      isbn13: ["9780261102217", "9780261102217"],
      coverIds: [5, 5, 0],
    });
    await edition.validate();

    expect(edition.isEbook).toBe(true);
    expect([...edition.isbn13]).toEqual(["9780261102217"]);
    expect([...edition.coverIds]).toEqual([5]);
    expect(makeEdition({ format: "Paperback" }).isEbook).toBe(false);
  });

  it("registers the edition-list and ISBN indexes", () => {
    const keys = Edition.schema
      .indexes()
      .map(([fields]) => Object.keys(fields));

    expect(keys).toEqual(
      expect.arrayContaining([
        ["editionId"],
        ["workId", "publishYear"],
        ["isbn13"],
        ["isbn10"],
      ]),
    );
  });

  it("projects to the unified edition shape", async () => {
    const unified: UnifiedEdition = {
      editionId: "OL63861672M",
      workId: "OL27482W",
      title: "The Hobbit",
      subtitle: null,
      description: null,
      coverIds: [15767655],
      isbn10: ["0261102214"],
      isbn13: ["9780261102217"],
      publishDate: "1937",
      publishYear: 1937,
      publishers: ["George Allen & Unwin"],
      pageCount: 310,
      languageCodes: ["eng"],
      format: "Hardcover",
      url: "https://openlibrary.org/books/OL63861672M",
      googleId: "zyTCAlFPjgYC",
      googleThumbnailUrl: "https://books.google.com/thumb.jpg",
    };

    const edition = makeEdition(unifiedEditionToData(unified));
    await edition.validate();

    expect(toPublicEdition(edition)).toEqual(unified);
  });
});
