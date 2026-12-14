/**
 * Google Books adapter — the rich-metadata source (descriptions, page
 * counts, categories, ISBNs). The aggregator in `src/lib/books` merges
 * these records onto Open Library works.
 */
export { GoogleBooksClient, GoogleBooksError, googleBooks } from "./client";
export type {
  GoogleBooksClientOptions,
  GoogleBooksFailure,
} from "./client";
export {
  GoogleNormalizeError,
  normalizeVolume,
  normalizeVolumeList,
  stripHtml,
} from "./normalize";
export type {
  GoogleBook,
  GoogleBookPage,
  RawImageLinks,
  RawIndustryIdentifier,
  RawVolume,
  RawVolumeInfo,
  RawVolumeList,
  VolumeSearchOptions,
} from "./types";
