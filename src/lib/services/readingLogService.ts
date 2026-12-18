import { ApiError } from "@/lib/api";
import {
  recordActivity,
  type ActivityStore,
} from "@/lib/services/activityService";
import { connectDatabase } from "@/lib/db/connection";
import { ReadingLog, toPublicReadingLog } from "@/lib/db/models/readingLog";
import type { PublicReadingLog } from "@/lib/db/models/readingLog";
import type { CreateLogInput, UpdateLogInput } from "@/lib/validators/logs";

/**
 * Reading-log service — the write/read path behind the diary.
 *
 * Pure helpers (date handling, duplicate detection, monthly grouping)
 * are exported for the diary UI and tests; persistence sits behind a
 * small store interface so unit tests run against the in-memory store
 * while production uses Mongoose. Duplicate rule: one member may log
 * the same work repeatedly, but not twice on the same calendar day
 * with the same re-read flag — that is always a double-submit.
 */

/** Record handed to the store on insert. */
export interface NewReadingLog {
  userId: string;
  username: string;
  workId: string;
  title: string;
  authors: string[];
  coverId: number | null;
  coverImageUrl: string | null;
  firstPublishYear: number | null;
  readDate: Date;
  isRewatch: boolean;
  rating: number | null;
  liked: boolean;
  tags: string[];
  source?: "manual" | "goodreads" | "storygraph";
}

/** Persistence seam for reading logs. */
export interface ReadingLogStore {
  insert(record: NewReadingLog): Promise<PublicReadingLog>;
  find(logId: string): Promise<PublicReadingLog | null>;
  findDuplicate(
    userId: string,
    workId: string,
    readDate: Date,
    isRewatch: boolean,
  ): Promise<PublicReadingLog | null>;
  listByUser(userId: string, limit: number): Promise<PublicReadingLog[]>;
  listByWork(workId: string, limit: number): Promise<PublicReadingLog[]>;
  update(logId: string, patch: Partial<NewReadingLog>): Promise<PublicReadingLog | null>;
  remove(logId: string): Promise<boolean>;
  /** Links (or unlinks, with `null`) the Review owned by this log. */
  attachReview(logId: string, reviewId: string | null): Promise<void>;
}

/** Parses `yyyy-mm-dd` at UTC noon so the calendar day is stable everywhere. */
export function parseReadDate(isoDay: string): Date {
  const [y = "1970", m = "01", d = "01"] = isoDay.split("-");
  return new Date(Date.UTC(Number(y), Number(m) - 1, Number(d), 12, 0, 0));
}

/** Formats a date back to its `yyyy-mm-dd` diary day (UTC). */
export function toIsoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Normalises free-form tags the way the schema does (lowercase, deduped). */
export function normalizeTags(tags: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const tag of tags) {
    const cleaned = tag.trim().toLowerCase().replace(/\s+/g, "-");
    if (cleaned === "" || seen.has(cleaned)) continue;
    seen.add(cleaned);
    out.push(cleaned.slice(0, 32));
  }
  return out.slice(0, 12);
}

/** True when two logs collide under the duplicate rule. */
export function isDuplicateOf(
  candidate: Pick<NewReadingLog, "userId" | "workId" | "readDate" | "isRewatch">,
  existing: Pick<PublicReadingLog, "userId" | "workId" | "readDate" | "isRewatch">,
): boolean {
  return (
    candidate.userId === existing.userId &&
    candidate.workId === existing.workId &&
    candidate.isRewatch === existing.isRewatch &&
    toIsoDay(candidate.readDate) === existing.readDate.slice(0, 10)
  );
}

/** Groups a member's logs into `yyyy` → `yyyy-mm` buckets, newest first. */
export function groupLogsByMonth(
  logs: readonly PublicReadingLog[],
): { year: number; months: { month: number; logs: PublicReadingLog[] }[] }[] {
  const years = new Map<number, Map<number, PublicReadingLog[]>>();
  for (const log of logs) {
    const date = new Date(log.readDate);
    const year = date.getUTCFullYear();
    const month = date.getUTCMonth() + 1;
    let months = years.get(year);
    if (months === undefined) {
      months = new Map();
      years.set(year, months);
    }
    const bucket = months.get(month) ?? [];
    bucket.push(log);
    months.set(month, bucket);
  }
  return [...years.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([year, months]) => ({
      year,
      months: [...months.entries()]
        .sort((a, b) => b[0] - a[0])
        .map(([month, bucket]) => ({
          month,
          logs: [...bucket].sort(
            (x, y) => Date.parse(y.readDate) - Date.parse(x.readDate),
          ),
        })),
    }));
}

/** Builds the store record for a create payload. */
export function toNewReadingLog(
  user: { id: string; username: string },
  input: CreateLogInput,
): NewReadingLog {
  return {
    userId: user.id,
    username: user.username,
    workId: input.book.workId,
    title: input.book.title,
    authors: input.book.authors,
    coverId: input.book.coverId,
    coverImageUrl: input.book.coverImageUrl,
    firstPublishYear: input.book.firstPublishYear,
    readDate: parseReadDate(input.readDate),
    isRewatch: input.isRewatch,
    rating: input.rating,
    liked: input.liked,
    tags: normalizeTags(input.tags),
  };
}

/**
 * Creates a diary entry, rejecting exact duplicates with 409 so a
 * double-clicked Log button (or a retried import row) never writes twice.
 */
export async function createReadingLog(
  user: { id: string; username: string },
  input: CreateLogInput,
  store: ReadingLogStore = mongoReadingLogStore,
  activityStore?: ActivityStore,
): Promise<PublicReadingLog> {
  const record = toNewReadingLog(user, input);
  const duplicate = await store.findDuplicate(
    record.userId,
    record.workId,
    record.readDate,
    record.isRewatch,
  );
  if (duplicate !== null) {
    throw new ApiError(
      "CONFLICT",
      "You already logged this book on that date",
      { existingLogId: duplicate.id },
    );
  }
  const log = await store.insert(record);
  if (activityStore !== undefined) {
    try {
      await recordActivity(
        {
          type: "book-logged",
          actorId: user.id,
          actorUsername: user.username,
          subjectId: record.workId,
          subjectType: "book",
          subjectTitle: record.title,
          bookWorkId: record.workId,
          recipientId: null,
        },
        activityStore,
      );
    } catch {
      // Activity fan-out is best-effort: a diary write never fails
      // because the feed recorder hiccupped.
    }
  }
  return log;
}

/** Lists a member's diary, newest first. */
export async function listUserLogs(
  userId: string,
  limit = 50,
  store: ReadingLogStore = mongoReadingLogStore,
): Promise<PublicReadingLog[]> {
  const logs = await store.listByUser(userId, limit);
  return [...logs].sort((a, b) => Date.parse(b.readDate) - Date.parse(a.readDate));
}

/** Filters for the diary list endpoint (`GET /api/logs`). */
export interface LogListFilters {
  year?: number;
  month?: number;
  workId?: string;
  limit?: number;
  /** ISO readDate cursor — return logs strictly before it. */
  cursor?: string;
}

/** Pure diary filtering/year-month-workId + cursor pagination. */
export function filterLogs(
  logs: readonly PublicReadingLog[],
  filters: LogListFilters,
): PublicReadingLog[] {
  const limit = Math.min(100, Math.max(1, filters.limit ?? 50));
  return [...logs]
    .filter((log) => {
      const date = new Date(log.readDate);
      if (filters.year !== undefined && date.getUTCFullYear() !== filters.year) return false;
      if (filters.month !== undefined && date.getUTCMonth() + 1 !== filters.month) return false;
      if (filters.workId !== undefined && log.workId !== filters.workId) return false;
      if (filters.cursor !== undefined && log.readDate >= filters.cursor) return false;
      return true;
    })
    .sort((a, b) => Date.parse(b.readDate) - Date.parse(a.readDate))
    .slice(0, limit);
}

/**
 * Lists one member's diary through the store with endpoint filters.
 * Pulls a bounded window (500) then filters/paginates purely — the
 * Mongo store keeps the same contract without bespoke query plumbing.
 */
export async function listLogsForUser(
  userId: string,
  filters: LogListFilters = {},
  store: ReadingLogStore = mongoReadingLogStore,
): Promise<PublicReadingLog[]> {
  const logs = await store.listByUser(userId, 500);
  return filterLogs(logs, filters);
}

/** Updates a log the caller owns; 404/403 otherwise. */
export async function updateReadingLog(
  userId: string,
  logId: string,
  input: UpdateLogInput,
  store: ReadingLogStore = mongoReadingLogStore,
): Promise<PublicReadingLog> {
  const existing = await store.find(logId);
  if (existing === null) throw new ApiError("NOT_FOUND", "Log not found");
  if (existing.userId !== userId) throw new ApiError("FORBIDDEN", "Not your log");

  const patch: Partial<NewReadingLog> = {};
  if (input.readDate !== undefined) patch.readDate = parseReadDate(input.readDate);
  if (input.isRewatch !== undefined) patch.isRewatch = input.isRewatch;
  if (input.rating !== undefined) patch.rating = input.rating;
  if (input.liked !== undefined) patch.liked = input.liked;
  if (input.tags !== undefined) patch.tags = normalizeTags(input.tags);

  const updated = await store.update(logId, patch);
  if (updated === null) throw new ApiError("NOT_FOUND", "Log not found");
  return updated;
}

/** Deletes a log the caller owns; 404/403 otherwise. */
export async function deleteReadingLog(
  userId: string,
  logId: string,
  store: ReadingLogStore = mongoReadingLogStore,
): Promise<void> {
  const existing = await store.find(logId);
  if (existing === null) throw new ApiError("NOT_FOUND", "Log not found");
  if (existing.userId !== userId) throw new ApiError("FORBIDDEN", "Not your log");
  await store.remove(logId);
}

// ── Stores ────────────────────────────────────────────────────────

let sequence = 0;

/** Deterministic in-memory store for tests (and local credential-less dev). */
export function createInMemoryReadingLogStore(
  seed: PublicReadingLog[] = [],
): ReadingLogStore {
  const rows = new Map<string, PublicReadingLog>(seed.map((log) => [log.id, log]));
  return {
    async insert(record) {
      sequence += 1;
      const now = new Date().toISOString();
      const id = `log-${sequence.toString(36)}-${record.workId}`;
      const log: PublicReadingLog = {
        id,
        userId: record.userId,
        username: record.username,
        workId: record.workId,
        title: record.title,
        authors: [...record.authors],
        coverId: record.coverId,
        coverImageUrl: record.coverImageUrl,
        firstPublishYear: record.firstPublishYear,
        readDate: record.readDate.toISOString(),
        isRewatch: record.isRewatch,
        rating: record.rating,
        liked: record.liked,
        tags: [...record.tags],
        reviewId: null,
        hasReview: false,
        source: record.source ?? "manual",
        diaryUrl: `/review/${id}`,
        bookUrl: `/book/${record.workId}`,
        profileUrl: `/${record.username}`,
        createdAt: now,
        updatedAt: now,
      };
      rows.set(id, log);
      return log;
    },
    async find(logId) {
      return rows.get(logId) ?? null;
    },
    async findDuplicate(userId, workId, readDate, isRewatch) {
      const candidate = {
        userId,
        workId,
        readDate,
        isRewatch,
      };
      for (const log of rows.values()) {
        if (isDuplicateOf(candidate, log)) return log;
      }
      return null;
    },
    async listByUser(userId, limit) {
      return [...rows.values()]
        .filter((log) => log.userId === userId)
        .sort((a, b) => Date.parse(b.readDate) - Date.parse(a.readDate))
        .slice(0, limit);
    },
    async listByWork(workId, limit) {
      return [...rows.values()]
        .filter((log) => log.workId === workId)
        .sort((a, b) => Date.parse(b.readDate) - Date.parse(a.readDate))
        .slice(0, limit);
    },
    async update(logId, patch) {
      const existing = rows.get(logId);
      if (existing === undefined) return null;
      const updated: PublicReadingLog = {
        ...existing,
        ...(patch.title !== undefined ? { title: patch.title } : {}),
        ...(patch.authors !== undefined ? { authors: patch.authors } : {}),
        ...(patch.readDate !== undefined
          ? { readDate: patch.readDate.toISOString() }
          : {}),
        ...(patch.isRewatch !== undefined ? { isRewatch: patch.isRewatch } : {}),
        ...(patch.rating !== undefined ? { rating: patch.rating } : {}),
        ...(patch.liked !== undefined ? { liked: patch.liked } : {}),
        ...(patch.tags !== undefined ? { tags: patch.tags } : {}),
        updatedAt: new Date().toISOString(),
      };
      rows.set(logId, updated);
      return updated;
    },
    async remove(logId) {
      return rows.delete(logId);
    },
    async attachReview(logId, reviewId) {
      const existing = rows.get(logId);
      if (existing === undefined) return;
      rows.set(logId, {
        ...existing,
        reviewId,
        hasReview: reviewId !== null,
        updatedAt: new Date().toISOString(),
      });
    },
  };
}

/** Mongoose-backed store used by API routes and server pages. */
export const mongoReadingLogStore: ReadingLogStore = {
  async insert(record) {
    await connectDatabase();
    const doc = await ReadingLog.create(record);
    return toPublicReadingLog(doc);
  },
  async find(logId) {
    await connectDatabase();
    const doc = await ReadingLog.findById(logId).catch(() => null);
    return doc ? toPublicReadingLog(doc) : null;
  },
  async findDuplicate(userId, workId, readDate, isRewatch) {
    await connectDatabase();
    const doc = await ReadingLog.findOne({
      userId,
      workId,
      readDate: {
        $gte: new Date(`${toIsoDay(readDate)}T00:00:00Z`),
        $lt: new Date(`${toIsoDay(readDate)}T23:59:59.999Z`),
      },
      isRewatch,
    });
    return doc ? toPublicReadingLog(doc) : null;
  },
  async listByUser(userId, limit) {
    await connectDatabase();
    const docs = await ReadingLog.find({ userId })
      .sort({ readDate: -1 })
      .limit(limit);
    return docs.map(toPublicReadingLog);
  },
  async listByWork(workId, limit) {
    await connectDatabase();
    const docs = await ReadingLog.find({ workId })
      .sort({ readDate: -1 })
      .limit(limit);
    return docs.map(toPublicReadingLog);
  },
  async update(logId, patch) {
    await connectDatabase();
    const doc = await ReadingLog.findByIdAndUpdate(logId, patch, { new: true });
    return doc ? toPublicReadingLog(doc) : null;
  },
  async remove(logId) {
    await connectDatabase();
    const result = await ReadingLog.findByIdAndDelete(logId);
    return result !== null;
  },
  async attachReview(logId, reviewId) {
    await connectDatabase();
    await ReadingLog.findByIdAndUpdate(logId, {
      reviewId,
      hasReview: reviewId !== null,
    });
  },
};
