import { bookAggregator, titleKey } from "@/lib/books/aggregator";
import {
  isSearchable,
  normalizeSearchQuery,
} from "@/lib/books/searchQuery";
import type { UnifiedSearchHit, UnifiedSearchPage } from "@/lib/books/types";
import {
  SEARCH_TTL_MS,
  bookCache,
  bookSearchKey,
  withCache,
  type CacheStore,
} from "@/lib/cache/bookCache";

/**
 * Book search service: the pipeline between a raw query string and ranked,
 * filtered, cached results.
 *
 * Flow: normalize → minimum-length gate → cached aggregator search →
 * relevance ranking → genre/year filters. The debounce pipeline
 * (`src/lib/utils/debounce.ts`) sits in front of this in interactive
 * surfaces so keystrokes coalesce into one service call per pause.
 */

export {
  MIN_SEARCH_LENGTH,
  isSearchable,
  normalizeSearchQuery,
} from "@/lib/books/searchQuery";

/** Default upstream page size for interactive search. */
export const DEFAULT_SEARCH_LIMIT = 20;
/** Hard cap on a single search page. */
export const MAX_SEARCH_LIMIT = 50;

export interface BookSearchInput {
  limit?: number;
  offset?: number;
  /** Genre slug/label to filter by (compared case/space-insensitively). */
  genre?: string;
  yearFrom?: number;
  yearTo?: number;
}

export interface BookSearchResult {
  query: string;
  /** Upstream total, or the filtered page count when filters are active. */
  total: number;
  hits: UnifiedSearchHit[];
  /** True when the raw page came from cache rather than upstream. */
  cached: boolean;
}

/** The slice of the aggregator the service depends on. */
export interface BookSearcher {
  searchBooks(
    query: string,
    options?: { limit?: number; offset?: number },
  ): Promise<UnifiedSearchPage>;
}

export interface BookSearchServiceOptions {
  searcher?: BookSearcher;
  cache?: CacheStore;
  cacheTtlMs?: number;
}

/* ------------------------------------------------------------------ */
/* Ranking + filtering (pure)                                          */
/* ------------------------------------------------------------------ */

/** Relevance score for one hit against a normalized query. */
export function scoreHit(hit: UnifiedSearchHit, normalizedQuery: string): number {
  const queryKey = titleKey(normalizedQuery);
  const hitKey = titleKey(hit.title);
  let score = 0;

  if (hitKey === queryKey) {
    score += 50;
  } else if (hitKey.startsWith(queryKey)) {
    score += 30;
  } else if (hitKey.includes(queryKey)) {
    score += 15;
  }

  const authorText = hit.authors.join(" ").toLowerCase();
  if (normalizedQuery !== "" && authorText.includes(normalizedQuery.toLowerCase())) {
    score += 10;
  }
  if (hit.workId !== null) {
    score += 5;
  }
  if (hit.coverId !== null || hit.thumbnailUrl !== null) {
    score += 3;
  }
  if (hit.editionCount !== null) {
    score += Math.min(5, Math.log10(hit.editionCount + 1));
  }
  return score;
}

/** Stable descending relevance sort; equal scores keep upstream order. */
export function rankSearchHits(
  hits: UnifiedSearchHit[],
  query: string,
): UnifiedSearchHit[] {
  const normalized = normalizeSearchQuery(query);
  return hits
    .map((hit, index) => ({ hit, index, score: scoreHit(hit, normalized) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((entry) => entry.hit);
}

/** Normalizes a genre/category string for comparison. */
function genreKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/** Filters hits by genre label and inclusive publication-year range. */
export function filterSearchHits(
  hits: UnifiedSearchHit[],
  filters: Pick<BookSearchInput, "genre" | "yearFrom" | "yearTo">,
): UnifiedSearchHit[] {
  const genre = filters.genre !== undefined ? genreKey(filters.genre) : null;

  return hits.filter((hit) => {
    if (genre !== null && genre !== "") {
      const matches = hit.categories.some(
        (category) => genreKey(category) === genre,
      );
      if (!matches) {
        return false;
      }
    }
    if (filters.yearFrom !== undefined && filters.yearTo !== undefined) {
      if (
        hit.firstPublishYear === null ||
        hit.firstPublishYear < filters.yearFrom ||
        hit.firstPublishYear > filters.yearTo
      ) {
        return false;
      }
    } else if (filters.yearFrom !== undefined) {
      if (hit.firstPublishYear === null || hit.firstPublishYear < filters.yearFrom) {
        return false;
      }
    } else if (filters.yearTo !== undefined) {
      if (hit.firstPublishYear === null || hit.firstPublishYear > filters.yearTo) {
        return false;
      }
    }
    return true;
  });
}

/* ------------------------------------------------------------------ */
/* Service                                                             */
/* ------------------------------------------------------------------ */

export class BookSearchService {
  private readonly searcher: BookSearcher;
  private readonly cache: CacheStore;
  private readonly cacheTtlMs: number;

  constructor(options: BookSearchServiceOptions = {}) {
    this.searcher = options.searcher ?? bookAggregator;
    this.cache = options.cache ?? bookCache;
    this.cacheTtlMs = options.cacheTtlMs ?? SEARCH_TTL_MS;
  }

  async search(query: string, input: BookSearchInput = {}): Promise<BookSearchResult> {
    const normalized = normalizeSearchQuery(query);
    if (!isSearchable(normalized)) {
      return { query: normalized, total: 0, hits: [], cached: false };
    }

    const limit = clamp(input.limit ?? DEFAULT_SEARCH_LIMIT, 1, MAX_SEARCH_LIMIT);
    const offset = Math.max(0, Math.trunc(input.offset ?? 0));
    const key = bookSearchKey(normalized, limit, offset);

    let loadedFromUpstream = false;
    const page = await withCache(this.cache, key, this.cacheTtlMs, async () => {
      loadedFromUpstream = true;
      return this.searcher.searchBooks(normalized, { limit, offset });
    });

    const ranked = rankSearchHits(page.hits, normalized);
    const filtered = filterSearchHits(ranked, input);
    const hasFilters =
      input.genre !== undefined ||
      input.yearFrom !== undefined ||
      input.yearTo !== undefined;

    return {
      query: normalized,
      total: hasFilters ? filtered.length : page.total,
      hits: filtered,
      cached: !loadedFromUpstream,
    };
  }
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

/** Shared service wired to the real aggregator and cache. */
export const bookSearchService = new BookSearchService();
