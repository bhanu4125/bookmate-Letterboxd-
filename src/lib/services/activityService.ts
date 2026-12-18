import { connectDatabase } from "@/lib/db/connection";
import {
  ActivityEvent,
  toPublicActivityEvent,
} from "@/lib/db/models/activityEvent";
import type {
  ActivityEventType,
  PublicActivityEvent,
} from "@/lib/db/models/activityEvent";

/**
 * Activity-event recording — the append-only spine of the feed.
 *
 * Writers (log/review/comment/like services) call `recordActivity`
 * with snapshot fields; readers get newest-first slices per actor or
 * recipient. The feed aggregation proper lands in PR #059 — this
 * module is the write path plus the store seam that PR builds on.
 */

/** Event payload handed to the store. */
export interface NewActivityEvent {
  type: ActivityEventType;
  actorId: string;
  actorUsername: string;
  subjectId: string;
  subjectType: PublicActivityEvent["subjectType"];
  subjectTitle?: string;
  bookWorkId?: string | null;
  recipientId?: string | null;
}

/** Persistence seam for activity events. */
export interface ActivityStore {
  record(event: NewActivityEvent): Promise<PublicActivityEvent>;
  listByActor(actorId: string, limit: number): Promise<PublicActivityEvent[]>;
  listByActors(actorIds: readonly string[], limit: number): Promise<PublicActivityEvent[]>;
  listByRecipient(recipientId: string, limit: number): Promise<PublicActivityEvent[]>;
  listRecent(limit: number): Promise<PublicActivityEvent[]>;
}

/** Records one activity event through the store. */
export async function recordActivity(
  event: NewActivityEvent,
  store: ActivityStore = mongoActivityStore,
): Promise<PublicActivityEvent> {
  return store.record(event);
}

/** Newest-first events for one actor (profile activity). */
export async function listActorActivity(
  actorId: string,
  limit = 50,
  store: ActivityStore = mongoActivityStore,
): Promise<PublicActivityEvent[]> {
  const events = await store.listByActor(actorId, limit);
  return [...events].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

// ── Stores ────────────────────────────────────────────────────────

let sequence = 0;

/** Deterministic in-memory store for tests. */
export function createInMemoryActivityStore(
  seed: PublicActivityEvent[] = [],
): ActivityStore {
  const rows = new Map<string, PublicActivityEvent>(seed.map((e) => [e.id, e]));
  const newestFirst = (events: PublicActivityEvent[]) =>
    [...events].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return {
    async record(event) {
      sequence += 1;
      const record: PublicActivityEvent = {
        id: `activity-${sequence.toString(36)}`,
        type: event.type,
        actorId: event.actorId,
        actorUsername: event.actorUsername,
        subjectId: event.subjectId,
        subjectType: event.subjectType,
        subjectTitle: event.subjectTitle ?? "",
        bookWorkId: event.bookWorkId ?? null,
        recipientId: event.recipientId ?? null,
        createdAt: new Date().toISOString(),
      };
      rows.set(record.id, record);
      return record;
    },
    async listByActor(actorId, limit) {
      return newestFirst([...rows.values()].filter((e) => e.actorId === actorId)).slice(0, limit);
    },
    async listByActors(actorIds, limit) {
      const set = new Set(actorIds);
      return newestFirst([...rows.values()].filter((e) => set.has(e.actorId))).slice(0, limit);
    },
    async listByRecipient(recipientId, limit) {
      return newestFirst([...rows.values()].filter((e) => e.recipientId === recipientId)).slice(0, limit);
    },
    async listRecent(limit) {
      return newestFirst([...rows.values()]).slice(0, limit);
    },
  };
}

/** Mongoose-backed store used by API routes and server pages. */
export const mongoActivityStore: ActivityStore = {
  async record(event) {
    await connectDatabase();
    const doc = await ActivityEvent.create(event);
    return toPublicActivityEvent(doc);
  },
  async listByActor(actorId, limit) {
    await connectDatabase();
    const docs = await ActivityEvent.find({ actorId }).sort({ createdAt: -1 }).limit(limit);
    return docs.map(toPublicActivityEvent);
  },
  async listByActors(actorIds, limit) {
    await connectDatabase();
    const docs = await ActivityEvent.find({ actorId: { $in: actorIds } })
      .sort({ createdAt: -1 })
      .limit(limit);
    return docs.map(toPublicActivityEvent);
  },
  async listByRecipient(recipientId, limit) {
    await connectDatabase();
    const docs = await ActivityEvent.find({ recipientId }).sort({ createdAt: -1 }).limit(limit);
    return docs.map(toPublicActivityEvent);
  },
  async listRecent(limit) {
    await connectDatabase();
    const docs = await ActivityEvent.find().sort({ createdAt: -1 }).limit(limit);
    return docs.map(toPublicActivityEvent);
  },
};
