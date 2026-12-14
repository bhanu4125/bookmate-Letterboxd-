/**
 * Open Library adapter — the canonical source for work grouping, edition
 * data, and cover ids. The aggregator in `src/lib/books` composes this
 * with the Google Books adapter.
 */
export { OpenLibraryClient, OpenLibraryError, openLibrary } from "./client";
export type { OpenLibraryClientOptions, OpenLibraryFailure } from "./client";
export {
  NormalizeError,
  normalizeAuthor,
  normalizeEdition,
  normalizeEditionPage,
  normalizeSearchHit,
  normalizeSearchPage,
  normalizeWork,
  parseText,
  parseYear,
} from "./normalize";
export type {
  BookEdition,
  BookWork,
  BookWorkHit,
  EditionPage,
  EditionPageOptions,
  RawAuthor,
  RawEdition,
  RawEditionPage,
  RawSearchDoc,
  RawSearchPage,
  RawText,
  RawWork,
  WorkSearchOptions,
  WorkSearchPage,
} from "./types";
