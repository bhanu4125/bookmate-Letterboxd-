import type { PublicReadingLog } from "@/lib/db/models/readingLog";
import {
  mongoProfileUserLookup,
  type ProfileUserLookup,
} from "@/lib/services/profileService";
import {
  mongoReadingLogStore,
  type ReadingLogStore,
} from "@/lib/services/readingLogService";

/**
 * Reading statistics aggregation service (`statsService`).
 *
 * Pure reducers turn a member's `ReadingLog` history (+ optional catalog
 * page-count/genre enrichment) into calendar heatmaps, rating histograms,
 * decade/genre breakdowns, and top-author rankings.
 */

export interface BucketStat {
  key: string;
  label: string;
  count: number;
  avgRating: number | null;
}

export interface AuthorStat {
  author: string;
  count: number;
  avgRating: number | null;
  titles: string[];
}

export interface ReadingStatsSummary {
  year: number | null;
  availableYears: number[];
  totalLogs: number;
  uniqueWorks: number;
  rereadsCount: number;
  likedCount: number;
  reviewedCount: number;
  totalPages: number;
  ratingsCount: number;
  averageRating: number | null;
  medianRating: number | null;
  /** Ten buckets from 0.5★ (index 0) to 5.0★ (index 9). */
  ratingHistogram: number[];
  dailyCounts: Record<string, number>;
  /** Twelve monthly counts (index 0 = Jan .. 11 = Dec). */
  monthlyCounts: number[];
  decades: BucketStat[];
  genres: BucketStat[];
  topAuthors: AuthorStat[];
  firstLog: PublicReadingLog | null;
  lastLog: PublicReadingLog | null;
  highestRatedLog: PublicReadingLog | null;
}

export interface ComputeStatsOptions {
  year?: number | null;
  pageCountByWorkId?: Readonly<Record<string, number>>;
  genresByWorkId?: Readonly<Record<string, readonly string[]>>;
}

function roundOne(value: number): number {
  return Math.round(value * 10) / 10;
}

function computeMedian(sortedNumbers: readonly number[]): number | null {
  const len = sortedNumbers.length;
  if (len === 0) return null;
  const mid = Math.floor(len / 2);
  if (len % 2 === 1) {
    return sortedNumbers[mid] ?? null;
  }
  const left = sortedNumbers[mid - 1];
  const right = sortedNumbers[mid];
  if (left === undefined || right === undefined) return null;
  return Math.round(((left + right) / 2) * 100) / 100;
}

/** Pure reading statistics reducer over a member's logs. */
export function computeReadingStats(
  allLogs: readonly PublicReadingLog[],
  options: ComputeStatsOptions = {},
): ReadingStatsSummary {
  const year = options.year ?? null;
  const availableYears = [
    ...new Set(allLogs.map((log) => new Date(log.readDate).getUTCFullYear())),
  ].sort((a, b) => b - a);

  const logs = (
    year === null
      ? [...allLogs]
      : allLogs.filter((l) => new Date(l.readDate).getUTCFullYear() === year)
  ).sort((a, b) => Date.parse(a.readDate) - Date.parse(b.readDate));

  const ratingHistogram = Array.from({ length: 10 }, () => 0);
  const ratings: number[] = [];
  const dailyCounts: Record<string, number> = {};
  const monthlyCounts = Array.from({ length: 12 }, () => 0);

  const decadeMap = new Map<number, { count: number; ratings: number[] }>();
  const genreMap = new Map<string, { count: number; ratings: number[] }>();
  const authorMap = new Map<
    string,
    { count: number; ratings: number[]; titles: Set<string> }
  >();
  const workIds = new Set<string>();

  let rereadsCount = 0;
  let likedCount = 0;
  let reviewedCount = 0;
  let totalPages = 0;
  let highestRatedLog: PublicReadingLog | null = null;

  for (const log of logs) {
    workIds.add(log.workId);
    if (log.isRewatch) rereadsCount += 1;
    if (log.liked) likedCount += 1;
    if (log.hasReview) reviewedCount += 1;

    const pages = options.pageCountByWorkId?.[log.workId];
    if (typeof pages === "number" && Number.isFinite(pages) && pages > 0) {
      totalPages += Math.round(pages);
    }

    const dayKey = log.readDate.slice(0, 10);
    dailyCounts[dayKey] = (dailyCounts[dayKey] ?? 0) + 1;

    const monthIndex = new Date(log.readDate).getUTCMonth();
    if (monthIndex >= 0 && monthIndex < 12) {
      monthlyCounts[monthIndex] = (monthlyCounts[monthIndex] ?? 0) + 1;
    }

    if (log.rating !== null) {
      ratings.push(log.rating);
      const bucketIdx = Math.min(9, Math.max(0, Math.round(log.rating * 2) - 1));
      ratingHistogram[bucketIdx] = (ratingHistogram[bucketIdx] ?? 0) + 1;
      if (
        !highestRatedLog ||
        log.rating > (highestRatedLog.rating ?? -1) ||
        (log.rating === highestRatedLog.rating && log.liked && !highestRatedLog.liked)
      ) {
        highestRatedLog = log;
      }
    }

    if (log.firstPublishYear !== null) {
      const decade = Math.floor(log.firstPublishYear / 10) * 10;
      const entry = decadeMap.get(decade) ?? { count: 0, ratings: [] };
      entry.count += 1;
      if (log.rating !== null) entry.ratings.push(log.rating);
      decadeMap.set(decade, entry);
    }

    const genres = options.genresByWorkId?.[log.workId] ?? log.tags;
    for (const genre of genres) {
      const key = genre.trim().toLowerCase();
      if (!key) continue;
      const entry = genreMap.get(key) ?? { count: 0, ratings: [] };
      entry.count += 1;
      if (log.rating !== null) entry.ratings.push(log.rating);
      genreMap.set(key, entry);
    }

    for (const rawAuthor of log.authors) {
      const author = rawAuthor.trim();
      if (!author) continue;
      const entry = authorMap.get(author) ?? {
        count: 0,
        ratings: [],
        titles: new Set<string>(),
      };
      entry.count += 1;
      entry.titles.add(log.title);
      if (log.rating !== null) entry.ratings.push(log.rating);
      authorMap.set(author, entry);
    }
  }

  ratings.sort((a, b) => a - b);
  const averageRating =
    ratings.length === 0
      ? null
      : roundOne(ratings.reduce((sum, r) => sum + r, 0) / ratings.length);

  const decades: BucketStat[] = [...decadeMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([decade, info]) => ({
      key: String(decade),
      label: `${decade}s`,
      count: info.count,
      avgRating:
        info.ratings.length === 0
          ? null
          : roundOne(
              info.ratings.reduce((s, r) => s + r, 0) / info.ratings.length,
            ),
    }));

  const genres: BucketStat[] = [...genreMap.entries()]
    .sort((a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0]))
    .map(([genre, info]) => ({
      key: genre,
      label: genre,
      count: info.count,
      avgRating:
        info.ratings.length === 0
          ? null
          : roundOne(
              info.ratings.reduce((s, r) => s + r, 0) / info.ratings.length,
            ),
    }));

  const topAuthors: AuthorStat[] = [...authorMap.entries()]
    .sort((a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0]))
    .slice(0, 12)
    .map(([author, info]) => ({
      author,
      count: info.count,
      avgRating:
        info.ratings.length === 0
          ? null
          : roundOne(
              info.ratings.reduce((s, r) => s + r, 0) / info.ratings.length,
            ),
      titles: [...info.titles],
    }));

  return {
    year,
    availableYears,
    totalLogs: logs.length,
    uniqueWorks: workIds.size,
    rereadsCount,
    likedCount,
    reviewedCount,
    totalPages,
    ratingsCount: ratings.length,
    averageRating,
    medianRating: computeMedian(ratings),
    ratingHistogram,
    dailyCounts,
    monthlyCounts,
    decades,
    genres,
    topAuthors,
    firstLog: logs[0] ?? null,
    lastLog: logs[logs.length - 1] ?? null,
    highestRatedLog,
  };
}

export interface MemberStatsResult {
  userFound: boolean;
  isPrivate: boolean;
  isSelf: boolean;
  stats: ReadingStatsSummary | null;
}

export async function getMemberReadingStats(
  username: string,
  viewer: { id: string; username?: string } | null,
  options: {
    year?: number | null;
    logStore?: ReadingLogStore;
    userLookup?: ProfileUserLookup;
  } = {},
): Promise<MemberStatsResult> {
  const userLookup = options.userLookup ?? mongoProfileUserLookup;
  const logStore = options.logStore ?? mongoReadingLogStore;

  const user = await userLookup.findByUsername(username);
  if (!user) {
    return { userFound: false, isPrivate: false, isSelf: false, stats: null };
  }

  const isSelf = viewer !== null && viewer.id === user.id;
  if ((user.privacy.isPrivate || !user.privacy.showStats) && !isSelf) {
    return { userFound: true, isPrivate: true, isSelf: false, stats: null };
  }

  const logs = await logStore.listByUser(user.id, 2000);
  const stats = computeReadingStats(logs, { year: options.year ?? null });
  return { userFound: true, isPrivate: false, isSelf, stats };
}

/** Parses `?year=` query param (4-digit year 1900..2100, else null for All-Time). */
export function parseStatsYear(
  raw: string | string[] | undefined,
): number | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1900 || parsed > 2100) {
    return null;
  }
  return parsed;
}

/** Builds All-Time + per-year filter pills for `/[username]/stats`. */
export function statsYearLinks(
  username: string,
  availableYears: readonly number[],
  activeYear: number | null,
): { label: string; href: string; active: boolean }[] {
  const links: { label: string; href: string; active: boolean }[] = [
    {
      label: "All-Time",
      href: `/${username}/stats`,
      active: activeYear === null,
    },
  ];
  for (const year of availableYears) {
    links.push({
      label: String(year),
      href: `/${username}/stats?year=${year}`,
      active: activeYear === year,
    });
  }
  return links;
}

/** Deterministic cache key for member reading stats. */
export function memberStatsCacheKey(
  username: string,
  year: number | null,
): string {
  return `member-stats:${username.toLowerCase()}:${year ?? "all"}`;
}
