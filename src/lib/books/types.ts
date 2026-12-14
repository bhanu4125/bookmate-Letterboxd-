import type { BookEdition } from "./openlibrary/types";

/**
 * The unified book shapes every Bookmate surface consumes.
 *
 * Open Library is canonical for identity (`workId`, covers, subjects);
 * Google Books enriches descriptions, page counts, categories, and ISBNs
 * when it has them. The aggregator (`./aggregator.ts`) produces these.
 */

/** A fully merged book record for detail pages. */
export interface UnifiedBook {
  /** Canonical Open Library work id, e.g. `OL27482W`. */
  workId: string;
  title: string;
  subtitle: string | null;
  /** Longest available description (Google usually wins on length). */
  description: string | null;
  firstSentence: string | null;
  authors: string[];
  authorIds: string[];
  coverIds: number[];
  /** Google thumbnail when available, else the first OL cover as a URL. */
  coverImageUrl: string | null;
  googleId: string | null;
  googleThumbnailUrl: string | null;
  firstPublishDate: string | null;
  firstPublishYear: number | null;
  subjects: string[];
  /** Subjects + Google categories, de-duplicated case-insensitively. */
  categories: string[];
  genres: string[];
  publishers: string[];
  pageCount: number | null;
  isbn13: string[];
  isbn10: string[];
  languageCodes: string[];
  editionCount: number | null;
  /** Canonical Open Library URL. */
  url: string;
  googleUrl: string | null;
}

/** A merged search result — may exist in only one source. */
export interface UnifiedSearchHit {
  /** `null` for Google-only hits with no Open Library work yet. */
  workId: string | null;
  googleId: string | null;
  title: string;
  authors: string[];
  coverId: number | null;
  thumbnailUrl: string | null;
  firstPublishYear: number | null;
  editionCount: number | null;
  description: string | null;
  /** OL subjects unioned with Google categories (for genre filtering). */
  categories: string[];
}

/** One page of merged search results. */
export interface UnifiedSearchPage {
  query: string;
  /** Open Library's total (canonical), or the Google total when OL failed. */
  total: number;
  hits: UnifiedSearchHit[];
}

/** An edition enriched with whatever Google knows about its ISBN. */
export interface UnifiedEdition extends BookEdition {
  googleId: string | null;
  googleThumbnailUrl: string | null;
}
