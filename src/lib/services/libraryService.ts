import { isDatabaseConfigured } from "@/lib/db/config";
import type { PublicReadingLog } from "@/lib/db/models/readingLog";
import {
  createInMemoryDiaryUserLookup,
  mongoDiaryUserLookup,
  type DiaryUserLookup,
} from "@/lib/services/diaryService";
import {
  mongoReadingLogStore,
  type ReadingLogStore,
} from "@/lib/services/readingLogService";

/**
 * Library service — `/[username]/books`.
 *
 * Collapses a member's diary into one row per work (latest log wins
 * for rating/cover, with a read count for re-reads), then sorts and
 * filters purely: recently read, title, highest rated, newest
 * year; minimum-rating and text filters apply on top.
 */

/** One library row: a work plus the member's latest log of it. */
export interface LibraryEntry {
  workId: string;
  title: string;
  authors: string[];
  coverId: number | null;
  coverImageUrl: string | null;
  firstPublishYear: number | null;
  /** Latest rating given (null when the latest log is unrated). */
  rating: number | null;
  /** Best rating ever given to this work. */
  bestRating: number | null;
  liked: boolean;
  readCount: number;
  lastReadDate: string;
  lastLogId: string;
}

export type LibrarySort = "recent" | "title" | "rating-desc" | "year-desc";

export const LIBRARY_SORTS: readonly LibrarySort[] = [
  "recent",
  "title",
  "rating-desc",
  "year-desc",
];

/** Parses `?sort=` (default recently read). */
export function parseLibrarySort(raw: string | string[] | undefined): LibrarySort {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return LIBRARY_SORTS.includes(value as LibrarySort) ? (value as LibrarySort) : "recent";
}

/** Parses `?minRating=` (0.5–5 grid, else 0 = no filter). */
export function parseMinRating(raw: string | string[] | undefined): number {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value === undefined) return 0;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0.5 || num > 5) return 0;
  return Math.round(num * 2) / 2;
}

/** Collapses diary logs into one entry per work (latest log wins). */
export function collapseToLibrary(
  logs: readonly PublicReadingLog[],
): LibraryEntry[] {
  const byWork = new Map<string, LibraryEntry>();
  const chronological = [...logs].sort(
    (a, b) => Date.parse(a.readDate) - Date.parse(b.readDate),
  );
  for (const log of chronological) {
    const existing = byWork.get(log.workId);
    byWork.set(log.workId, {
      workId: log.workId,
      title: log.title,
      authors: [...log.authors],
      coverId: log.coverId,
      coverImageUrl: log.coverImageUrl,
      firstPublishYear: log.firstPublishYear,
      rating: log.rating,
      bestRating:
        log.rating === null
          ? (existing?.bestRating ?? null)
          : Math.max(existing?.bestRating ?? 0, log.rating),
      liked: log.liked || (existing?.liked ?? false),
      readCount: (existing?.readCount ?? 0) + 1,
      lastReadDate: log.readDate,
      lastLogId: log.id,
    });
  }
  return [...byWork.values()];
}

/** Sorts library entries by the chosen key (non-mutating). */
export function sortLibrary(
  entries: readonly LibraryEntry[],
  sort: LibrarySort,
): LibraryEntry[] {
  const sorted = [...entries];
  switch (sort) {
    case "title":
      return sorted.sort((a, b) => a.title.localeCompare(b.title));
    case "rating-desc":
      return sorted.sort(
        (a, b) => (b.rating ?? -1) - (a.rating ?? -1) || a.title.localeCompare(b.title),
      );
    case "year-desc":
      return sorted.sort(
        (a, b) => (b.firstPublishYear ?? 0) - (a.firstPublishYear ?? 0),
      );
    case "recent":
    default:
      return sorted.sort((a, b) => Date.parse(b.lastReadDate) - Date.parse(a.lastReadDate));
  }
}

/** Applies text + minimum-rating filters to library entries. */
export function filterLibrary(
  entries: readonly LibraryEntry[],
  filters: { query?: string; minRating?: number },
): LibraryEntry[] {
  const query = (filters.query ?? "").trim().toLowerCase();
  const minRating = filters.minRating ?? 0;
  return entries.filter((entry) => {
    if (minRating > 0 && (entry.rating === null || entry.rating < minRating)) return false;
    if (query === "") return true;
    return (
      entry.title.toLowerCase().includes(query) ||
      entry.authors.some((a) => a.toLowerCase().includes(query))
    );
  });
}

/** Library page data. */
export interface LibraryPageData {
  username: string;
  userFound: boolean;
  entries: LibraryEntry[];
  /** Distinct works before filtering (for the header count). */
  totalWorks: number;
  totalReads: number;
  sort: LibrarySort;
  minRating: number;
  query: string;
}

export async function getLibraryPageData(
  username: string,
  viewer: { id: string } | null,
  options: {
    sort?: LibrarySort;
    minRating?: number;
    query?: string;
    logStore?: ReadingLogStore;
    userLookup?: DiaryUserLookup;
  } = {},
): Promise<LibraryPageData> {
  const sort = options.sort ?? "recent";
  const minRating = options.minRating ?? 0;
  const query = options.query ?? "";
  const userLookup = options.userLookup ?? mongoDiaryUserLookup;
  const empty: LibraryPageData = {
    username,
    userFound: false,
    entries: [],
    totalWorks: 0,
    totalReads: 0,
    sort,
    minRating,
    query,
  };

  if (userLookup === mongoDiaryUserLookup && !isDatabaseConfigured) return empty;

  const userId = await userLookup.findUserIdByUsername(username);
  if (userId === null) return empty;
  void viewer;

  const logStore = options.logStore ?? mongoReadingLogStore;
  const logs = await logStore.listByUser(userId, 1000);
  const collapsed = collapseToLibrary(logs);
  return {
    username,
    userFound: true,
    entries: sortLibrary(
      filterLibrary(collapsed, { query, minRating }),
      sort,
    ),
    totalWorks: collapsed.length,
    totalReads: logs.length,
    sort,
    minRating,
    query,
  };
}

/** Sort-tab helpers for the library header. */
export function librarySortLinks(
  username: string,
  active: LibrarySort,
  minRating = 0,
): { sort: LibrarySort; label: string; href: string; active: boolean }[] {
  const labels: Record<LibrarySort, string> = {
    recent: "Recently read",
    title: "Title A–Z",
    "rating-desc": "Highest rated",
    "year-desc": "Newest first",
  };
  const suffix = minRating > 0 ? `&minRating=${minRating}` : "";
  return LIBRARY_SORTS.map((sort) => ({
    sort,
    label: labels[sort],
    href:
      sort === "recent" && minRating === 0
        ? `/${username}/books`
        : `/${username}/books?sort=${sort}${suffix}`,
    active: sort === active,
  }));
}

/** In-memory lookup for tests. */
export function createLibraryLookup(
  usernames: Record<string, string>,
): DiaryUserLookup {
  return createInMemoryDiaryUserLookup(usernames);
}
