import { connectDatabase } from "@/lib/db/connection";
import { isDatabaseConfigured } from "@/lib/db/config";
import { User } from "@/lib/db/models/user";
import type { PublicReadingLog } from "@/lib/db/models/readingLog";
import {
  filterLogs,
  mongoReadingLogStore,
  type ReadingLogStore,
} from "@/lib/services/readingLogService";
import { usernameSchema } from "@/lib/validators/common";

/**
 * Diary-page data service: resolves a public username to diary
 * entries with optional year filtering and navigation metadata.
 *
 * Degradation is explicit: with no database configured the page
 * still renders (empty diary) instead of erroring, matching the
 * browse-catalog philosophy. An unknown username (with a database)
 * yields `userFound: false` so the page can 404 honestly.
 */

/** Username → user-id lookup seam. */
export interface DiaryUserLookup {
  findUserIdByUsername(username: string): Promise<string | null>;
}

/** Everything the diary page renders. */
export interface DiaryPageData {
  username: string;
  userFound: boolean;
  logs: PublicReadingLog[];
  /** Distinct years present in the full diary, newest first. */
  years: number[];
  /** Active year filter, or `null` for all years. */
  year: number | null;
  totalEntries: number;
}

/** Parses the `?year=` search param; invalid values yield `null`. */
export function parseDiaryYearParam(raw: string | string[] | undefined): number | null {
  if (raw === undefined) return null;
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value === undefined || value === "") return null;
  const year = Number(value);
  if (!Number.isInteger(year) || year < 1000 || year > 9999) return null;
  return year;
}

/** Builds the year-navigation hrefs for the diary header. */
export function diaryYearLinks(
  username: string,
  years: readonly number[],
  activeYear: number | null,
): { label: string; href: string; active: boolean }[] {
  const base = `/${username}/diary`;
  return [
    { label: "All years", href: base, active: activeYear === null },
    ...years.map((year) => ({
      label: String(year),
      href: `${base}?year=${year}`,
      active: activeYear === year,
    })),
  ];
}

/** True when a param is a syntactically valid Bookmate username. */
export function isValidDiaryUsername(username: string): boolean {
  return usernameSchema.safeParse(username).success;
}

/**
 * Loads a member's diary. `year` filters entries to one calendar
 * year (UTC) while `years` always reflects the full diary so the
 * navigation strip stays complete.
 */
export async function getDiaryPageData(
  username: string,
  options: {
    year?: number | null;
    limit?: number;
    logStore?: ReadingLogStore;
    userLookup?: DiaryUserLookup;
  } = {},
): Promise<DiaryPageData> {
  const year = options.year ?? null;
  const limit = options.limit ?? 500;
  const logStore = options.logStore ?? mongoReadingLogStore;
  const userLookup = options.userLookup ?? mongoDiaryUserLookup;

  if (!isValidDiaryUsername(username)) {
    return { username, userFound: false, logs: [], years: [], year, totalEntries: 0 };
  }

  const userId = await userLookup.findUserIdByUsername(username);
  if (userId === null) {
    return { username, userFound: false, logs: [], years: [], year, totalEntries: 0 };
  }

  const all = await logStore.listByUser(userId, Math.max(limit, 500));
  const years = [
    ...new Set(all.map((log) => new Date(log.readDate).getUTCFullYear())),
  ].sort((a, b) => b - a);

  const logs = filterLogs(all, {
    ...(year !== null ? { year } : {}),
    limit,
  });

  return { username, userFound: true, logs, years, year, totalEntries: all.length };
}

/** Mongoose-backed username lookup. */
export const mongoDiaryUserLookup: DiaryUserLookup = {
  async findUserIdByUsername(username) {
    if (!isDatabaseConfigured) return null;
    await connectDatabase();
    const user = await User.findOne({ username }).select("_id");
    return user ? user._id.toString() : null;
  },
};

/** In-memory lookup for tests (and local credential-less dev). */
export function createInMemoryDiaryUserLookup(
  usernames: ReadonlyMap<string, string> | Record<string, string>,
): DiaryUserLookup {
  const map =
    usernames instanceof Map ? usernames : new Map(Object.entries(usernames));
  return {
    async findUserIdByUsername(username) {
      return map.get(username) ?? null;
    },
  };
}
