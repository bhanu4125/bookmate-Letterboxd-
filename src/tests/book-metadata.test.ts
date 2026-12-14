import { describe, expect, it } from "vitest";
import type { Metadata } from "next";

import {
  bookJsonLd,
  bookMetaDescription,
  buildBookMetadata,
  serializeJsonLd,
  truncateDescription,
} from "@/lib/books/bookMetadata";
import type { UnifiedBook } from "@/lib/books/types";

const BOOK: UnifiedBook = {
  workId: "OL27482W",
  title: "The Hobbit",
  subtitle: "Or There and Back Again",
  description: "In a hole in the ground there lived a hobbit.",
  firstSentence: null,
  authors: ["J.R.R. Tolkien"],
  authorIds: ["OL26320A"],
  coverIds: [14627509],
  coverImageUrl: "https://covers.openlibrary.org/b/id/14627509-L.jpg",
  googleId: null,
  googleThumbnailUrl: null,
  firstPublishDate: "January 1938",
  firstPublishYear: 1937,
  subjects: ["Fantasy"],
  categories: ["Fantasy", "Adventure"],
  genres: ["Fantasy"],
  publishers: [],
  pageCount: 310,
  isbn13: ["9780261102217"],
  isbn10: ["0261102214"],
  languageCodes: ["eng"],
  editionCount: 483,
  url: "https://openlibrary.org/works/OL27482W",
  googleUrl: null,
};

describe("truncateDescription", () => {
  it("collapses whitespace and truncates with an ellipsis", () => {
    expect(truncateDescription("  a   b\n c ")).toBe("a b c");

    const long = "word ".repeat(50).trim();
    const truncated = truncateDescription(long, 50);
    expect(truncated.length).toBeLessThanOrEqual(50);
    expect(truncated.endsWith("…")).toBe(true);
  });
});

describe("bookMetaDescription", () => {
  it("prefers the book description", () => {
    expect(bookMetaDescription(BOOK)).toBe(
      "In a hole in the ground there lived a hobbit.",
    );
  });

  it("falls back to title and first author", () => {
    expect(
      bookMetaDescription({ ...BOOK, description: null }),
    ).toBe("The Hobbit by J.R.R. Tolkien");
    expect(
      bookMetaDescription({ ...BOOK, description: null, authors: [] }),
    ).toBe("The Hobbit");
  });
});

describe("buildBookMetadata", () => {
  function openGraphOf(metadata: Metadata) {
    return metadata.openGraph as {
      title?: string;
      type?: string;
      url?: string;
      authors?: string[];
      images?: { url: string; width?: number; height?: number; alt?: string }[];
    };
  }

  function twitterOf(metadata: Metadata) {
    return metadata.twitter as {
      card?: string;
      images?: string[];
    };
  }

  it("builds book Open Graph with the cover as share image", () => {
    const metadata = buildBookMetadata(BOOK, {
      siteUrl: "https://bookmate.example/",
    });
    const og = openGraphOf(metadata);

    expect(metadata.title).toBe("The Hobbit");
    expect(og.type).toBe("book");
    expect(og.url).toBe("https://bookmate.example/book/OL27482W");
    expect(og.authors).toEqual(["J.R.R. Tolkien"]);
    expect(og.images).toEqual([
      {
        url: "https://covers.openlibrary.org/b/id/14627509-L.jpg",
        width: 400,
        height: 600,
        alt: "Cover of The Hobbit",
      },
    ]);
    expect(metadata.keywords).toEqual(["Fantasy", "Adventure"]);
    expect(twitterOf(metadata).card).toBe("summary_large_image");
  });

  it("uses a plain summary card without artwork", () => {
    const metadata = buildBookMetadata({
      ...BOOK,
      coverIds: [],
      coverImageUrl: null,
      isbn13: [],
      isbn10: [],
    });

    expect(twitterOf(metadata).card).toBe("summary");
    expect(openGraphOf(metadata).images).toBeUndefined();
    expect(openGraphOf(metadata).url).toBe("/book/OL27482W");
  });

  it("prefers the Google thumbnail for share images", () => {
    const metadata = buildBookMetadata({
      ...BOOK,
      googleThumbnailUrl: "https://books.google.com/thumb.jpg",
    });

    expect(openGraphOf(metadata).images?.[0]?.url).toContain(
      "books.google.com",
    );
  });
});

describe("bookJsonLd", () => {
  it("emits a schema.org Book with aggregate rating", () => {
    const jsonLd = bookJsonLd(BOOK, {
      siteUrl: "https://bookmate.example",
      averageRating: 4.26,
      ratingsCount: 128,
    });

    expect(jsonLd).toMatchObject({
      "@context": "https://schema.org",
      "@type": "Book",
      name: "The Hobbit",
      alternateName: "Or There and Back Again",
      isbn: "9780261102217",
      numberOfPages: 310,
      datePublished: "January 1938",
      aggregateRating: {
        "@type": "AggregateRating",
        ratingValue: 4.3,
        bestRating: 5,
        ratingCount: 128,
      },
    });
    expect(jsonLd.author).toEqual([
      { "@type": "Person", name: "J.R.R. Tolkien" },
    ]);
  });

  it("omits aggregateRating without member ratings", () => {
    const jsonLd = bookJsonLd({ ...BOOK, isbn13: [] });

    expect(jsonLd).not.toHaveProperty("aggregateRating");
    expect(jsonLd.isbn).toBe("0261102214"); // falls back to ISBN-10
  });

  it("serializes safely for inline script embedding", () => {
    const serialized = serializeJsonLd(
      bookJsonLd({
        ...BOOK,
        title: "Evil </script><script>alert(1)</script>",
      }),
    );

    expect(serialized).not.toContain("</script>");
    expect(serialized).toContain("\\u003c/script>");
    expect(JSON.parse(serialized).name).toContain("Evil");
  });
});
