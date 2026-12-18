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
  /** ISO timestamp cursor for the next page, or `null` at the end. */
  nextCursor: string | null;
}

/** Feed query options. */
export interface FeedOptions {
  limit?: number;
  /** ISO timestamp: return events strictly before it. */
  cursor?: string;
  /** Include the viewer's own events (default true). */
  includeSelf?: boolean;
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
  return [...byId.values()].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

/** Applies cursor+limit pagination to a merged feed. */
export function paginateFeed(
  events: readonly PublicActivityEvent[],
  options: FeedOptions = {},
): FeedPage {
  const limit = Math.min(100, Math.max(1, options.limit ?? 30));
  const filtered =
    options.cursor !== undefined
      ? events.filter((e) => e.createdAt < (options.cursor as string))
      : [...events];
  const page = filtered.slice(0, limit);
  const nextCursor =
    filtered.length > limit ? (page[page.length - 1]?.createdAt ?? null) : null;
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
