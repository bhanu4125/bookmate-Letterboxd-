import type { Metadata } from "next";

import { resolveCover } from "./coverResolver";
import type { UnifiedBook } from "./types";

/**
 * Social/SEO metadata builders for book pages.
 *
 * `buildBookMetadata` feeds Next's `generateMetadata` (Open Graph +
 * Twitter cards with the real cover as the share image); `bookJsonLd`
 * produces the schema.org `Book` structured-data block search engines
 * read. Both are pure given a unified record.
 */

export interface BookMetadataOptions {
  /** Used for the canonical book URL when a site origin is known. */
  siteUrl?: string | null;
  averageRating?: number | null;
  ratingsCount?: number | null;
}

function siteOrigin(options: BookMetadataOptions): string | null {
  const raw =
    options.siteUrl ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    process.env.AUTH_URL ??
    null;
  if (raw === null || raw.trim() === "") {
    return null;
  }
  return raw.replace(/\/+$/, "");
}

function bookPath(book: UnifiedBook, options: BookMetadataOptions): string {
  const relative = `/book/${book.workId}`;
  const origin = siteOrigin(options);
  return origin !== null ? `${origin}${relative}` : relative;
}

/** Best cover URL for share cards, or `null` when no artwork exists. */
export function bookCoverImageUrl(book: UnifiedBook): string | null {
  return resolveCover(
    {
      coverIds: book.coverIds,
      thumbnailUrl: book.googleThumbnailUrl ?? book.coverImageUrl,
      isbn13: book.isbn13,
      isbn10: book.isbn10,
    },
    "L",
  ).url;
}

/** Collapses whitespace and truncates to `max` chars with an ellipsis. */
export function truncateDescription(
  text: string,
  max = 160,
): string {
  const collapsed = text.replace(/\s+/g, " ").trim();
  if (collapsed.length <= max) {
    return collapsed;
  }
  return `${collapsed.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

/** Metadata description: the book's blurb, or a title/byline fallback. */
export function bookMetaDescription(book: UnifiedBook): string {
  const raw =
    book.description ??
    `${book.title}${book.authors[0] ? ` by ${book.authors[0]}` : ""}`;
  return truncateDescription(raw, 160);
}

/** Builds the full Next.js metadata object for a book page. */
export function buildBookMetadata(
  book: UnifiedBook,
  options: BookMetadataOptions = {},
): Metadata {
  const description = bookMetaDescription(book);
  const cover = bookCoverImageUrl(book);
  const url = bookPath(book, options);
  const title = book.title;

  return {
    title,
    description,
    keywords: book.categories.length > 0 ? book.categories : undefined,
    openGraph: {
      title,
      description,
      type: "book",
      url,
      authors: book.authors.length > 0 ? book.authors : undefined,
      images:
        cover !== null
          ? [{ url: cover, width: 400, height: 600, alt: `Cover of ${title}` }]
          : undefined,
    },
    twitter: {
      card: cover !== null ? "summary_large_image" : "summary",
      title,
      description,
      images: cover !== null ? [cover] : undefined,
    },
  };
}

/* ------------------------------------------------------------------ */
/* JSON-LD structured data                                             */
/* ------------------------------------------------------------------ */

/** schema.org `Book` block for rich results. */
export function bookJsonLd(
  book: UnifiedBook,
  options: BookMetadataOptions = {},
): Record<string, unknown> {
  const isbn = book.isbn13[0] ?? book.isbn10[0] ?? null;
  const jsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Book",
    name: book.title,
    url: bookPath(book, options),
  };

  if (book.subtitle !== null) {
    jsonLd.alternateName = book.subtitle;
  }
  if (book.authors.length > 0) {
    jsonLd.author = book.authors.map((name) => ({
      "@type": "Person",
      name,
    }));
  }
  if (book.description !== null) {
    jsonLd.description = truncateDescription(book.description, 500);
  }
  if (isbn !== null) {
    jsonLd.isbn = isbn;
  }
  if (book.pageCount !== null) {
    jsonLd.numberOfPages = book.pageCount;
  }
  const published = book.firstPublishDate ?? book.firstPublishYear;
  if (published !== null && published !== undefined) {
    jsonLd.datePublished = String(published);
  }
  if (book.categories.length > 0) {
    jsonLd.genre = book.categories;
  }
  if (
    options.ratingsCount !== null &&
    options.ratingsCount !== undefined &&
    options.ratingsCount > 0 &&
    options.averageRating !== null &&
    options.averageRating !== undefined &&
    options.averageRating > 0
  ) {
    jsonLd.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: Number(options.averageRating.toFixed(1)),
      bestRating: 5,
      ratingCount: Math.trunc(options.ratingsCount),
    };
  }
  return jsonLd;
}

/**
 * Serializes JSON-LD safely for inline `<script>` embedding: `<` is
 * escaped so a title/description can never break out of the script tag.
 */
export function serializeJsonLd(value: Record<string, unknown>): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
