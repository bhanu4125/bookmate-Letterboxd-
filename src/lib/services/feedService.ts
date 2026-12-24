import { isDatabaseConfigured } from "@/lib/db/config";
import type { PublicActivityEvent } from "@/lib/db/models/activityEvent";
import {
  mongoActivityStore,
  type ActivityStore,
} from "@/lib/services/activityService";
import {
  followingIds,
  mongoFollowStore,
  type FollowStore,
} from "@/lib/services/followService";

/**
 * Activity feed aggregation — the home timeline's data layer.
 *
 * A member's feed merges their own events with everyone they
 * follow, newest first, cursor-paginated by event timestamp.
 * Aggregation is pull-based (read-time fan-out over the followed
 * set) which keeps writes cheap and counts exact at Bookmate's
 * scale; the merge/pagination helpers are pure and shared with
 * the feed UI (#060/#061).
 */

/** One page of feed events. */
export interface FeedPage {
  events: PublicActivityEvent[];
  /**
   * Opaque cursor for the next page (`<iso>|<id>` tuple), or `null`
   * at the end. The id suffix keeps pagination exact even when two
   * events share the same millisecond timestamp.
   */
  nextCursor: string | null;
}

/** Encodes the pagination cursor pointing just after `event`. */
export function encodeFeedCursor(event: PublicActivityEvent): string {
  return `${event.createdAt}|${event.id}`;
}

/** Decodes a cursor into its `(timestamp, id)` tuple. */
export function decodeFeedCursor(
  cursor: string,
): { timestamp: string; id: string } | null {
  // ISO timestamps never contain "|", so the first pipe separates
  // the timestamp from the (possibly pipe-containing) id.
  const sep = cursor.indexOf("|");
  if (sep <= 0) return null;
  return { timestamp: cursor.slice(0, sep), id: cursor.slice(sep + 1) };
}

/** True when `event` sorts strictly after the cursor position. */
function isAfterCursor(event: PublicActivityEvent, cursor: string): boolean {
  const decoded = decodeFeedCursor(cursor);
  if (decoded === null) return event.createdAt < cursor;
  if (event.createdAt !== decoded.timestamp) {
    return event.createdAt < decoded.timestamp;
  }
  // Same millisecond: ids sort descending, so "after" means smaller id.
  return event.id < decoded.id;
}

/** Feed query options. */
export interface FeedOptions {
  limit?: number;
  /** Opaque cursor from a previous page's `nextCursor`. */
  cursor?: string;
  /** Include the viewer's own events (default true). */
  includeSelf?: boolean;
}

/** Feed filter categories for the home timeline. */
export type FeedFilterType = "all" | "logs" | "reviews" | "lists";

/** Filters feed events by high-level activity category. */
export function filterActivityEvents(
  events: readonly PublicActivityEvent[],
  filter: FeedFilterType,
): PublicActivityEvent[] {
  if (filter === "all") return [...events];
  if (filter === "logs") {
    return events.filter((event) => event.type === "book-logged");
  }
  if (filter === "reviews") {
    return events.filter(
      (event) =>
        event.type === "review-created" ||
        event.type === "review-liked" ||
        event.type === "comment-created",
    );
  }
  return events.filter((event) => event.type === "list-created");
}

/** Merges event streams: deduped by id, newest first. */
export function mergeFeedEvents(
  streams: readonly (readonly PublicActivityEvent[])[],
): PublicActivityEvent[] {
  const byId = new Map<string, PublicActivityEvent>();
  for (const stream of streams) {
    for (const event of stream) {
      if (!byId.has(event.id)) byId.set(event.id, event);
    }
  }
  return [...byId.values()].sort(
    (a, b) =>
      Date.parse(b.createdAt) - Date.parse(a.createdAt) ||
      (a.id < b.id ? 1 : a.id > b.id ? -1 : 0),
  );
}

/** Applies cursor+limit pagination to a merged feed. */
export function paginateFeed(
  events: readonly PublicActivityEvent[],
  options: FeedOptions = {},
): FeedPage {
  const limit = Math.min(100, Math.max(1, options.limit ?? 30));
  const filtered =
    options.cursor !== undefined
      ? events.filter((e) => isAfterCursor(e, options.cursor as string))
      : [...events];
  const page = filtered.slice(0, limit);
  const last = page[page.length - 1];
  const nextCursor =
    filtered.length > limit && last !== undefined ? encodeFeedCursor(last) : null;
  return { events: page, nextCursor };
}

/**
 * Distinct event types present in a feed page (filter chips, PR #061).
 */
export function feedEventTypes(
  events: readonly PublicActivityEvent[],
): PublicActivityEvent["type"][] {
  return [...new Set(events.map((e) => e.type))];
}

/**
 * Loads one feed page for `userId`.
 *
 * Pulls a bounded window per actor from the store, merges, then
 * cursor-paginates purely. With no database configured (and the
 * default stores) this returns an honest empty first page.
 */
export async function getFeedForUser(
  userId: string,
  options: FeedOptions & {
    activityStore?: ActivityStore;
    followStore?: FollowStore;
  } = {},
): Promise<FeedPage> {
  const activityStore = options.activityStore ?? mongoActivityStore;
  const followStore = options.followStore ?? mongoFollowStore;

  if (
    activityStore === mongoActivityStore &&
    followStore === mongoFollowStore &&
    !isDatabaseConfigured
  ) {
    return { events: [], nextCursor: null };
  }

  const limit = Math.min(100, Math.max(1, options.limit ?? 30));
  const window = Math.min(500, limit * 5);
  const followed = await followingIds(userId, followStore);
  const actorIds =
    options.includeSelf === false ? followed : [userId, ...followed];

  if (actorIds.length === 0) {
    return { events: [], nextCursor: null };
  }

  const events = await activityStore.listByActors(actorIds, window);
  return paginateFeed(mergeFeedEvents([events]), { ...options, limit });
}

/** Parses the `?cursor=` search param for the home feed page. */
export function parseFeedCursorParam(
  raw: string | string[] | undefined,
): string | undefined {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value === undefined || value === "") return undefined;
  return value.slice(0, 128);
}

/** Builds the "load more" href for a feed cursor. */
export function feedCursorHref(cursor: string): string {
  return `/?cursor=${encodeURIComponent(cursor)}`;
}

/** Global recent activity (signed-out home rail, PR #062). */
export async function getGlobalFeed(
  options: FeedOptions & { activityStore?: ActivityStore } = {},
): Promise<FeedPage> {
  const activityStore = options.activityStore ?? mongoActivityStore;
  if (activityStore === mongoActivityStore && !isDatabaseConfigured) {
    return { events: [], nextCursor: null };
  }
  const limit = Math.min(100, Math.max(1, options.limit ?? 30));
  const events = await activityStore.listRecent(Math.min(500, limit * 5));
  return paginateFeed(mergeFeedEvents([events]), { ...options, limit });
}
