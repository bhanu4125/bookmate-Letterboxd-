import { mongoReadingLogStore, type ReadingLogStore } from "@/lib/services/readingLogService";
import type { PublicReadingLog } from "@/lib/db/models/readingLog";

/**
 * TasteMatchCalculator — "how alike are two readers' shelves?"
 *
 * Pure math over rating maps, blended from two signals:
 *  - **Agreement**: 1 − (mean absolute rating difference / 4.5),
 *    so identical tastes score 1 even on few common books.
 *  - **Correlation**: Pearson r over common books when both
 *    readers varied their ratings (works like Letterboxd's
 *    compatibility graph), mapped from [−1, 1] to [0, 1].
 * Score = 60% agreement + 40% correlation (agreement alone when
 * correlation is undefined). Fewer than `MIN_COMMON` shared rated
 * books returns `score: null` — never fake precision. Tiers label
 * the band for badges (`>=85` Kindred spirits …).
 */

export const MIN_COMMON_BOOKS = 3;

/** One member's rating of one work. */
export interface RatingEntry {
  workId: string;
  rating: number;
}

/** Taste-match tier labels shown on badges. */
export type TasteTier =
  | "Kindred spirits"
  | "Great taste match"
  | "Compatible"
  | "Different shelves"
  | "Not enough overlap";

/** Full comparison result between two readers. */
export interface TasteMatchResult {
  /** 0–100, or `null` when overlap is too thin to judge. */
  score: number | null;
  tier: TasteTier;
  commonBooks: number;
  /** Mean absolute difference over common books (null if none). */
  meanDifference: number | null;
  /** Pearson r over common books (null when undefined). */
  correlation: number | null;
  /** Shared liked works (both hearted the same book). */
  sharedLikes: number;
  /** Work ids both members rated, sorted. */
  commonWorkIds: string[];
}

/** Builds a rating map from entries (later duplicates win, nulls skipped by caller). */
export function toRatingMap(entries: readonly RatingEntry[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const entry of entries) {
    if (entry.rating >= 0.5 && entry.rating <= 5) map.set(entry.workId, entry.rating);
  }
  return map;
}

/** Pearson correlation, or `null` when either side has zero variance / <2 points. */
export function pearsonCorrelation(xs: readonly number[], ys: readonly number[]): number | null {
  const n = xs.length;
  if (n < 2 || n !== ys.length) return null;
  const meanX = xs.reduce((s, v) => s + v, 0) / n;
  const meanY = ys.reduce((s, v) => s + v, 0) / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i += 1) {
    const dx = (xs[i] as number) - meanX;
    const dy = (ys[i] as number) - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  if (denX === 0 || denY === 0) return null;
  return num / Math.sqrt(denX * denY);
}

/** Tier label for a 0–100 score (null handled by caller path). */
export function tasteTier(score: number): TasteTier {
  if (score >= 85) return "Kindred spirits";
  if (score >= 70) return "Great taste match";
  if (score >= 55) return "Compatible";
  return "Different shelves";
}

/**
 * Compares two readers from rating entries and liked work sets.
 * Symmetric: `compareTaste(a, b)` equals `compareTaste(b, a)`.
 */
export function compareTaste(
  aRatings: readonly RatingEntry[],
  bRatings: readonly RatingEntry[],
  aLiked: readonly string[] = [],
  bLiked: readonly string[] = [],
): TasteMatchResult {
  const aMap = toRatingMap(aRatings);
  const bMap = toRatingMap(bRatings);
  const commonWorkIds = [...aMap.keys()].filter((id) => bMap.has(id)).sort();
  const commonBooks = commonWorkIds.length;

  const aSet = new Set(aLiked);
  const sharedLikes = [...new Set(bLiked)].filter((id) => aSet.has(id)).length;

  if (commonBooks < MIN_COMMON_BOOKS) {
    return {
      score: null,
      tier: "Not enough overlap",
      commonBooks,
      meanDifference:
        commonBooks === 0
          ? null
          : commonWorkIds.reduce((s, id) => s + Math.abs((aMap.get(id) ?? 0) - (bMap.get(id) ?? 0)), 0) /
            commonBooks,
      correlation: null,
      sharedLikes,
      commonWorkIds,
    };
  }

  const diffs = commonWorkIds.map((id) => Math.abs((aMap.get(id) ?? 0) - (bMap.get(id) ?? 0)));
  const meanDifference = diffs.reduce((s, v) => s + v, 0) / diffs.length;
  const agreement = 1 - meanDifference / 4.5;

  const correlation = pearsonCorrelation(
    commonWorkIds.map((id) => aMap.get(id) as number),
    commonWorkIds.map((id) => bMap.get(id) as number),
  );

  const blended =
    correlation === null
      ? agreement
      : 0.6 * agreement + 0.4 * ((correlation + 1) / 2);
  const score = Math.round(Math.max(0, Math.min(1, blended)) * 100);

  return {
    score,
    tier: tasteTier(score),
    commonBooks,
    meanDifference: Math.round(meanDifference * 100) / 100,
    correlation: correlation === null ? null : Math.round(correlation * 1000) / 1000,
    sharedLikes,
    commonWorkIds,
  };
}

/** Jaccard similarity of two genre sets (0–1; 0 when both empty). */
export function genreOverlap(a: readonly string[], b: readonly string[]): number {
  const setA = new Set(a.map((g) => g.toLowerCase()));
  const setB = new Set(b.map((g) => g.toLowerCase()));
  const union = new Set([...setA, ...setB]);
  if (union.size === 0) return 0;
  let shared = 0;
  for (const genre of setA) if (setB.has(genre)) shared += 1;
  return shared / union.size;
}

/** Extracts rated entries + liked works from diary logs. */
export function ratingsAndLikesFromLogs(
  logs: readonly PublicReadingLog[],
): { ratings: RatingEntry[]; liked: string[] } {
  const ratings: RatingEntry[] = [];
  const liked: string[] = [];
  for (const log of logs) {
    if (log.rating !== null) ratings.push({ workId: log.workId, rating: log.rating });
    if (log.liked) liked.push(log.workId);
  }
  return { ratings, liked };
}

/** Store-backed calculator: loads both readers' logs, then compares. */
export class TasteMatchCalculator {
  constructor(private readonly logStore: ReadingLogStore = mongoReadingLogStore) {}

  async compare(userIdA: string, userIdB: string): Promise<TasteMatchResult> {
    const [logsA, logsB] = await Promise.all([
      this.logStore.listByUser(userIdA, 1000),
      this.logStore.listByUser(userIdB, 1000),
    ]);
    const a = ratingsAndLikesFromLogs(logsA);
    const b = ratingsAndLikesFromLogs(logsB);
    return compareTaste(a.ratings, b.ratings, a.liked, b.liked);
  }
}

/** Convenience one-shot using a supplied store. */
export async function computeTasteMatch(
  userIdA: string,
  userIdB: string,
  store: ReadingLogStore = mongoReadingLogStore,
): Promise<TasteMatchResult> {
  return new TasteMatchCalculator(store).compare(userIdA, userIdB);
}
