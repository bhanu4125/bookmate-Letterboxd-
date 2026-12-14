/**
 * Book data layer entry point.
 *
 * `openlibrary/` and `googlebooks/` are the source adapters; the aggregator
 * merges them into the unified shapes in `./types.ts` that the rest of
 * Bookmate (models, API routes, components) consumes.
 */
export {
  BookAggregator,
  bookAggregator,
  isSameBookHit,
  mergeSearchHit,
  mergeWorkWithGoogle,
  titleKey,
} from "./aggregator";
export type {
  BookAggregatorOptions,
  GoogleBooksLike,
  MergeExtras,
  OpenLibraryLike,
} from "./aggregator";
export type {
  UnifiedBook,
  UnifiedEdition,
  UnifiedSearchHit,
  UnifiedSearchPage,
} from "./types";
export { coverForBook, resolveCover } from "./coverResolver";
export type {
  CoverableBook,
  CoverSourceKind,
  CoverSources,
  ResolvedCover,
} from "./coverResolver";
export {
  FALLBACK_PALETTES,
  fallbackCoverSpec,
  hashString,
  wrapTitle,
} from "./fallbackCover";
export type { FallbackCoverSpec, FallbackPalette } from "./fallbackCover";
export {
  bookCoverImageUrl,
  bookJsonLd,
  bookMetaDescription,
  buildBookMetadata,
  serializeJsonLd,
  truncateDescription,
} from "./bookMetadata";
export type { BookMetadataOptions } from "./bookMetadata";
