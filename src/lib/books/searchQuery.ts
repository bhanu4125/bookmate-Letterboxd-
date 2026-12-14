/**
 * Pure search-query helpers shared by the search service (server) and the
 * debounced client hook — kept dependency-free so neither side pulls the
 * other's runtime (adapters, cache) into its bundle.
 */

/** Queries shorter than this never reach upstream. */
export const MIN_SEARCH_LENGTH = 2;

/** Trims and collapses whitespace; preserves display casing. */
export function normalizeSearchQuery(query: string): string {
  return query.trim().replace(/\s+/g, " ");
}

/** True when a normalized query is long enough to be worth sending. */
export function isSearchable(query: string): boolean {
  return normalizeSearchQuery(query).length >= MIN_SEARCH_LENGTH;
}
