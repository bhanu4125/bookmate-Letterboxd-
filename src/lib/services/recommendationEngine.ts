import type { UnifiedBook } from "@/lib/books/types";
import type { PublicReadingLog } from "@/lib/db/models/readingLog";
import { SEED_CATALOG } from "@/lib/db/seedCatalog";

/**
 * Pure personalized RecommendationEngine service.
 *
 * Combines genre, author, and decade affinities derived from a member's
 * high-rated reading logs and favourite genres with optional collaborative
 * taste-match peer signals, while strictly excluding already-read and
 * watchlisted works.
 */

export interface PeerBookSignal {
  workId: string;
  weight: number;
  label?: string;
}

export interface RecommendationItem {
  workId: string;
  title: string;
  authors: string[];
  coverId: number | null;
  coverImageUrl: string | null;
  firstPublishYear: number | null;
  genres: string[];
  score: number;
  reason: string;
}

export interface BecauseYouReadShelf {
  anchorWorkId: string;
  anchorTitle: string;
  items: RecommendationItem[];
}

export interface RecommendationInput {
  userLogs: readonly PublicReadingLog[];
  favoriteGenres?: readonly string[];
  watchlistWorkIds?: readonly string[];
  catalog?: readonly UnifiedBook[];
  peerSignals?: readonly PeerBookSignal[];
  limit?: number;
}

/** Computes ranked personalized recommendations with transparent reason labels. */
export function computeRecommendations(
  input: RecommendationInput,
): RecommendationItem[] {
  const catalog = input.catalog ?? SEED_CATALOG;
  const limit = input.limit ?? 12;

  const excluded = new Set<string>(input.watchlistWorkIds ?? []);
  for (const log of input.userLogs) {
    excluded.add(log.workId);
  }

  const catalogByWork = new Map<string, UnifiedBook>();
  for (const book of catalog) {
    catalogByWork.set(book.workId, book);
  }

  const genreWeights = new Map<string, number>();
  for (const slug of input.favoriteGenres ?? []) {
    const key = slug.trim().toLowerCase();
    if (key) genreWeights.set(key, (genreWeights.get(key) ?? 0) + 2.5);
  }

  const authorWeights = new Map<string, number>();
  const decadeWeights = new Map<number, number>();

  for (const log of input.userLogs) {
    const ratingBoost =
      log.rating !== null ? Math.max(0, log.rating - 2.5) : log.liked ? 1.5 : 0.5;
    const boost = ratingBoost + (log.liked ? 1.0 : 0);
    if (boost <= 0) continue;

    for (const author of log.authors) {
      const aKey = author.trim().toLowerCase();
      if (aKey) {
        authorWeights.set(aKey, (authorWeights.get(aKey) ?? 0) + boost * 2.0);
      }
    }

    const bookMeta = catalogByWork.get(log.workId);
    const genres = bookMeta?.genres.length ? bookMeta.genres : log.tags;
    for (const g of genres) {
      const gKey = g.trim().toLowerCase();
      if (gKey) {
        genreWeights.set(gKey, (genreWeights.get(gKey) ?? 0) + boost);
      }
    }

    const year = log.firstPublishYear ?? bookMeta?.firstPublishYear ?? null;
    if (year !== null) {
      const decade = Math.floor(year / 10) * 10;
      decadeWeights.set(decade, (decadeWeights.get(decade) ?? 0) + boost * 0.5);
    }
  }

  const peerMap = new Map<string, PeerBookSignal>();
  for (const sig of input.peerSignals ?? []) {
    const prev = peerMap.get(sig.workId);
    if (!prev || sig.weight > prev.weight) {
      peerMap.set(sig.workId, sig);
    }
  }

  const scored: RecommendationItem[] = [];
  for (let idx = 0; idx < catalog.length; idx += 1) {
    const book = catalog[idx];
    if (!book || excluded.has(book.workId)) continue;

    let score = 0;
    let bestReason = "Popular on Bookmate";
    let bestReasonWeight = 0;

    for (const author of book.authors) {
      const w = authorWeights.get(author.trim().toLowerCase()) ?? 0;
      if (w > 0) {
        score += w;
        if (w > bestReasonWeight) {
          bestReasonWeight = w;
          bestReason = `By ${author}`;
        }
      }
    }

    for (const g of book.genres) {
      const w = genreWeights.get(g.trim().toLowerCase()) ?? 0;
      if (w > 0) {
        score += w;
        if (w > bestReasonWeight) {
          bestReasonWeight = w;
          bestReason = `Matches your interest in ${g.replace(/-/g, " ")}`;
        }
      }
    }

    if (book.firstPublishYear !== null) {
      const dec = Math.floor(book.firstPublishYear / 10) * 10;
      score += decadeWeights.get(dec) ?? 0;
    }

    const peer = peerMap.get(book.workId);
    if (peer && peer.weight > 0) {
      score += peer.weight;
      if (peer.weight > bestReasonWeight) {
        bestReasonWeight = peer.weight;
        bestReason = peer.label ?? "Loved by readers with similar taste";
      }
    }

    // Gentle deterministic tie-breaker preserving starter-catalog curation.
    const tieBreak = (catalog.length - idx) * 0.001;
    scored.push({
      workId: book.workId,
      title: book.title,
      authors: [...book.authors],
      coverId: book.coverIds[0] ?? null,
      coverImageUrl: book.coverImageUrl,
      firstPublishYear: book.firstPublishYear,
      genres: [...book.genres],
      score: Math.round((score + tieBreak) * 1000) / 1000,
      reason: bestReason,
    });
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, limit);
}

/** Builds up to `maxShelves` "Because you read <Anchor>" shelves. */
export function buildBecauseYouReadShelves(
  input: Pick<
    RecommendationInput,
    "userLogs" | "watchlistWorkIds" | "catalog"
  > & { maxShelves?: number; perShelf?: number },
): BecauseYouReadShelf[] {
  const maxShelves = input.maxShelves ?? 2;
  const perShelf = input.perShelf ?? 6;
  const catalog = input.catalog ?? SEED_CATALOG;

  const anchors = [...input.userLogs]
    .filter((l) => (l.rating !== null && l.rating >= 4) || l.liked)
    .sort(
      (a, b) =>
        (b.rating ?? 0) - (a.rating ?? 0) ||
        Date.parse(b.readDate) - Date.parse(a.readDate),
    );

  const seenAnchors = new Set<string>();
  const shelves: BecauseYouReadShelf[] = [];

  for (const anchor of anchors) {
    if (seenAnchors.has(anchor.workId)) continue;
    seenAnchors.add(anchor.workId);

    const anchorCatalog = catalog.find((b) => b.workId === anchor.workId);
    const seedGenres = anchorCatalog?.genres.length
      ? anchorCatalog.genres
      : anchor.tags;
    if (seedGenres.length === 0 && anchor.authors.length === 0) continue;

    const items = computeRecommendations({
      userLogs: [anchor, ...input.userLogs],
      favoriteGenres: seedGenres,
      watchlistWorkIds: input.watchlistWorkIds,
      catalog,
      limit: perShelf,
    });

    if (items.length > 0) {
      shelves.push({
        anchorWorkId: anchor.workId,
        anchorTitle: anchor.title,
        items,
      });
    }
    if (shelves.length >= maxShelves) break;
  }

  return shelves;
}
