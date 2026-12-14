import { bookAggregator } from "@/lib/books/aggregator";
import type { FriendRating } from "@/lib/books/friendsRatings";
import type { EditionPage } from "@/lib/books/openlibrary/types";
import type { UnifiedBook } from "@/lib/books/types";
import {
  BOOK_TTL_MS,
  bookCache,
  bookDetailKey,
  withCache,
  type CacheStore,
} from "@/lib/cache/bookCache";
import { isDatabaseConfigured } from "@/lib/db/config";
import { connectDatabase } from "@/lib/db/connection";
import { Book } from "@/lib/db/models/book";
import type { BookStats } from "@/lib/db/models/book";
import { normalizeHistogram } from "@/lib/utils/ratingHistogram";

/** Zeroed member stats for books nobody has rated/logged yet. */
export const EMPTY_BOOK_STATS: BookStats = {
  ratingsCount: 0,
  averageRating: 0,
  histogram: Array.from({ length: 10 }, () => 0),
  logsCount: 0,
  watchlistCount: 0,
};

/** Source of member-derived counters for a work. */
export interface BookStatsProvider {
  getStats(workId: string): Promise<BookStats>;
}

/**
 * Mongo-backed stats provider.
 *
 * Degrades to empty stats when the database is unconfigured or the book
 * has not been persisted yet — the catalog page must never 500 because a
 * derived counter is missing.
 */
export const mongoBookStatsProvider: BookStatsProvider = {
  async getStats(workId) {
    if (!isDatabaseConfigured) {
      return EMPTY_BOOK_STATS;
    }
    try {
      await connectDatabase();
      const doc = await Book.findOne({ workId })
        .select("stats")
        .lean()
        .exec();
      const raw = doc?.stats as Partial<BookStats> | undefined;
      if (raw === undefined) {
        return EMPTY_BOOK_STATS;
      }
      return {
        ratingsCount: raw.ratingsCount ?? 0,
        averageRating: raw.averageRating ?? 0,
        histogram: normalizeHistogram(raw.histogram),
        logsCount: raw.logsCount ?? 0,
        watchlistCount: raw.watchlistCount ?? 0,
      };
    } catch (error) {
      console.error(`[books] stats lookup failed for ${workId}:`, error);
      return EMPTY_BOOK_STATS;
    }
  },
};

/** Source of social-graph ratings for a work (follow graph lands later). */
export interface FriendsRatingsProvider {
  getFriendRatings(
    workId: string,
    viewerUserId?: string | null,
  ): Promise<FriendRating[]>;
}

/**
 * Default provider until the follow graph ships: honestly empty. The
 * detail page renders the panel's empty state rather than fake friends.
 */
export const emptyFriendsRatingsProvider: FriendsRatingsProvider = {
  async getFriendRatings() {
    return [];
  },
};

export interface BookDetail {
  book: UnifiedBook;
  stats: BookStats;
  /** First editions page when requested via `editionLimit`, else `null`. */
  editions: EditionPage | null;
  friendsRatings: FriendRating[];
}

/** Aggregator slice the detail service needs (`getEditions` optional). */
export interface BookDetailAggregator {
  getBook(workId: string): Promise<UnifiedBook>;
  getEditions?: (
    workId: string,
    options?: { limit?: number; offset?: number },
  ) => Promise<EditionPage>;
}

export interface BookDetailDeps {
  aggregator?: BookDetailAggregator;
  cache?: CacheStore;
  statsProvider?: BookStatsProvider;
  friendsRatingsProvider?: FriendsRatingsProvider;
  /** Signed-in viewer, forwarded to the friends-ratings provider. */
  viewerUserId?: string | null;
  /** When set (> 0), also fetch this many editions for the selector. */
  editionLimit?: number;
}

/**
 * Fetches the merged book record (cached via the shared book cache) plus
 * its member stats. Upstream not-found errors propagate for the caller to
 * map (page → `notFound()`, API → 404 envelope).
 */
export async function fetchBookDetail(
  workId: string,
  deps: BookDetailDeps = {},
): Promise<BookDetail> {
  const aggregator = deps.aggregator ?? bookAggregator;
  const cache = deps.cache ?? bookCache;
  const statsProvider = deps.statsProvider ?? mongoBookStatsProvider;
  const friendsRatingsProvider =
    deps.friendsRatingsProvider ?? emptyFriendsRatingsProvider;

  const [book, stats, friendsRatings] = await Promise.all([
    withCache(cache, bookDetailKey(workId), BOOK_TTL_MS, () =>
      aggregator.getBook(workId),
    ),
    statsProvider.getStats(workId),
    friendsRatingsProvider
      .getFriendRatings(workId, deps.viewerUserId ?? null)
      .catch(() => [] as FriendRating[]),
  ]);

  let editions: EditionPage | null = null;
  if (
    deps.editionLimit !== undefined &&
    deps.editionLimit > 0 &&
    typeof aggregator.getEditions === "function"
  ) {
    editions = await aggregator
      .getEditions(workId, { limit: deps.editionLimit, offset: 0 })
      .catch(() => null);
  }

  return { book, stats, editions, friendsRatings };
}
