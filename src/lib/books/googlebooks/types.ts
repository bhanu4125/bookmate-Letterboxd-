/**
 * Google Books wire types and Bookmate's normalized shapes.
 *
 * Raw types mirror `GET /books/v1/volumes`, where almost everything under
 * `volumeInfo` is optional. Normalizers in `./normalize.ts` produce the
 * strict `GoogleBook` records the aggregator merges with Open Library data.
 */

/** `volumeInfo.industryIdentifiers[]` entry. */
export interface RawIndustryIdentifier {
  type?: string;
  identifier?: string;
}

/** `volumeInfo.imageLinks`. */
export interface RawImageLinks {
  smallThumbnail?: string;
  thumbnail?: string;
}

/** `items[].volumeInfo` — every field optional in practice. */
export interface RawVolumeInfo {
  title?: string;
  subtitle?: string;
  authors?: string[];
  publisher?: string;
  publishedDate?: string;
  description?: string;
  pageCount?: number;
  categories?: string[];
  language?: string;
  industryIdentifiers?: RawIndustryIdentifier[];
  imageLinks?: RawImageLinks;
}

/** One `items[]` entry of a volumes search/list response. */
export interface RawVolume {
  id?: string;
  volumeInfo?: RawVolumeInfo;
  searchInfo?: { textSnippet?: string };
}

/** `GET /volumes?q=…` envelope. */
export interface RawVolumeList {
  totalItems?: number;
  items?: RawVolume[];
}

/* ------------------------------------------------------------------ */
/* Normalized shapes consumed by the rest of Bookmate                  */
/* ------------------------------------------------------------------ */

/** A Google Books volume, normalized. */
export interface GoogleBook {
  /** Google's volume id, e.g. `zyTCAlFPjgYC`. */
  googleId: string;
  title: string;
  subtitle: string | null;
  authors: string[];
  publisher: string | null;
  /** Raw date string, e.g. `1937` or `2005-05-02`. */
  publishedDate: string | null;
  publishYear: number | null;
  /** Plain text — HTML tags from the API are stripped. */
  description: string | null;
  pageCount: number | null;
  categories: string[];
  /** BCP-47-ish code as sent, e.g. `en`. */
  language: string | null;
  isbn10: string[];
  isbn13: string[];
  /** Best available cover URL (thumbnail preferred), upgraded to https. */
  thumbnailUrl: string | null;
  smallThumbnailUrl: string | null;
  /** Search snippet when this came from a search, else `null`. */
  textSnippet: string | null;
  url: string;
}

/** Options for a Google Books text search. */
export interface VolumeSearchOptions {
  maxResults?: number;
  startIndex?: number;
}

/** One page of Google Books search results. */
export interface GoogleBookPage {
  totalItems: number;
  books: GoogleBook[];
}
