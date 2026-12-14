/**
 * Open Library wire types and Bookmate's normalized shapes.
 *
 * Raw types mirror what `openlibrary.org` actually sends — optional almost
 * everywhere, because the API happily omits fields. Normalizers in
 * `./normalize.ts` turn these into the strict `BookWork`/`BookEdition`
 * records the rest of Bookmate consumes.
 */

/** Open Library renders text as either a plain string or a typed wrapper. */
export type RawText = string | { type?: string; value?: string } | null;

/** `GET /works/{id}.json` */
export interface RawWork {
  key?: string;
  title?: string;
  subtitle?: string;
  description?: RawText;
  first_sentence?: RawText;
  covers?: number[];
  first_publish_date?: string;
  subjects?: string[];
  subject_places?: string[];
  subject_times?: string[];
  genres?: string[];
  authors?: { author?: { key?: string } }[];
}

/** One entry of `GET /works/{id}/editions.json`. */
export interface RawEdition {
  key?: string;
  title?: string;
  subtitle?: string;
  description?: RawText;
  covers?: number[];
  isbn_10?: string[];
  isbn_13?: string[];
  publish_date?: string;
  publishers?: string[];
  number_of_pages?: number | string;
  languages?: { key?: string }[];
  works?: { key?: string }[];
  physical_format?: string;
  edition_name?: string;
}

/** `GET /works/{id}/editions.json` envelope. */
export interface RawEditionPage {
  size?: number;
  entries?: RawEdition[];
  links?: { next?: string };
}

/* ------------------------------------------------------------------ */
/* Normalized shapes consumed by the rest of Bookmate                  */
/* ------------------------------------------------------------------ */

/** A work: the canonical grouping Open Library keys everything to. */
export interface BookWork {
  /** Bare id, e.g. `OL27482W`. */
  workId: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  firstSentence: string | null;
  coverIds: number[];
  /** Raw Open Library date string, e.g. `January 1938`. */
  firstPublishDate: string | null;
  /** Four-digit year parsed out of `firstPublishDate`, when present. */
  firstPublishYear: number | null;
  subjects: string[];
  subjectPlaces: string[];
  subjectTimes: string[];
  genres: string[];
  /** Bare author ids, e.g. `OL26320A`. */
  authorIds: string[];
  /** Canonical Open Library URL for the work. */
  url: string;
}

/** A single edition of a work: the copy you can actually buy or borrow. */
export interface BookEdition {
  /** Bare id, e.g. `OL63861672M`. */
  editionId: string;
  /** Owning work id, when Open Library links one. */
  workId: string | null;
  title: string;
  subtitle: string | null;
  description: string | null;
  coverIds: number[];
  isbn10: string[];
  isbn13: string[];
  /** Raw Open Library date string, e.g. `2005-05-02` or `September 2005`. */
  publishDate: string | null;
  publishYear: number | null;
  publishers: string[];
  pageCount: number | null;
  /** ISO 639-3 codes, e.g. `eng`. */
  languageCodes: string[];
  /** Physical format when recorded, e.g. `Paperback`. */
  format: string | null;
  url: string;
}

/** One page of editions for a work. */
export interface EditionPage {
  workId: string;
  /** Total editions Open Library holds for the work. */
  total: number;
  editions: BookEdition[];
  /** Offset to request next, or `null` when the page is the last. */
  nextOffset: number | null;
}

/** One `docs[]` entry of `GET /search.json`. */
export interface RawSearchDoc {
  key?: string;
  title?: string;
  author_name?: string[];
  cover_i?: number;
  first_publish_year?: number;
  edition_count?: number;
  subject?: string[];
}

/** `GET /search.json` envelope. */
export interface RawSearchPage {
  numFound?: number;
  num_found?: number;
  start?: number;
  docs?: RawSearchDoc[];
}

/** `GET /authors/{id}.json` */
export interface RawAuthor {
  key?: string;
  name?: string;
}

/** A normalized search hit — the lightweight shape search surfaces need. */
export interface BookWorkHit {
  workId: string;
  title: string;
  authors: string[];
  coverId: number | null;
  firstPublishYear: number | null;
  editionCount: number | null;
  subjects: string[];
}

/** One normalized page of search hits. */
export interface WorkSearchPage {
  total: number;
  /** Offset the page starts at, as reported by Open Library. */
  start: number;
  hits: BookWorkHit[];
}

/** Query options for `searchWorks`. */
export interface WorkSearchOptions {
  limit?: number;
  offset?: number;
}

/** Query options for `getEditions`. */
export interface EditionPageOptions {
  /** Page size; Open Library caps this server-side (500). */
  limit?: number;
  offset?: number;
}
