import { ApiError } from "@/lib/api";
import { connectDatabase } from "@/lib/db/connection";
import { Notification, toPublicNotification } from "@/lib/db/models/notification";
import type {
  NotificationType,
  PublicNotification,
} from "@/lib/db/models/notification";
import type { PublicActivityEvent } from "@/lib/db/models/activityEvent";

/**
 * Notification service — the inbox behind the drawer.
 *
 * Notifications are minted from activity events addressed to a
 * recipient (`notifyFromActivityEvent` maps event types 1:1 and
 * skips self-addressed events), then served newest-first with
 * read-state tracking. Marking read is owner-checked; the drawer
 * badge is a plain unread count over the same store.
 */

/** Record handed to the store on insert. */
export interface NewNotification {
  recipientId: string;
  actorId: string;
  actorUsername: string;
  type: NotificationType;
  subjectId: string;
  subjectType: PublicNotification["subjectType"];
  subjectTitle?: string;
  bookWorkId?: string | null;
}

/** Persistence seam for notifications. */
export interface NotificationStore {
  insert(record: NewNotification): Promise<PublicNotification>;
  find(notificationId: string): Promise<PublicNotification | null>;
  listForUser(userId: string, limit: number): Promise<PublicNotification[]>;
  unreadCount(userId: string): Promise<number>;
  markRead(notificationId: string, readAt: Date): Promise<PublicNotification | null>;
  markAllRead(userId: string, readAt: Date): Promise<number>;
}

/** Activity event types that deliver an inbox notification. */
const NOTIFIABLE: ReadonlySet<string> = new Set([
  "review-liked",
  "comment-created",
  "user-followed",
  "list-created",
]);

/**
 * Mints a notification from an activity event, or returns `null`
 * when the event is not notifiable or addresses nobody/self.
 */
export async function notifyFromActivityEvent(
  event: PublicActivityEvent,
  store: NotificationStore = mongoNotificationStore,
): Promise<PublicNotification | null> {
  if (event.recipientId === null || event.recipientId === event.actorId) return null;
  if (!NOTIFIABLE.has(event.type)) return null;
  const type: NotificationType =
    event.type === "list-created" ? "list-cloned" : (event.type as NotificationType);
  return store.insert({
    recipientId: event.recipientId,
    actorId: event.actorId,
    actorUsername: event.actorUsername,
    type,
    subjectId: event.subjectId,
    subjectType: event.subjectType,
    subjectTitle: event.subjectTitle,
    bookWorkId: event.bookWorkId,
  });
}

/** Inbox rows newest-first plus the unread count for the badge. */
export async function listNotifications(
  userId: string,
  limit = 50,
  store: NotificationStore = mongoNotificationStore,
): Promise<{ notifications: PublicNotification[]; unreadCount: number }> {
  const [notifications, unreadCount] = await Promise.all([
    store.listForUser(userId, limit),
    store.unreadCount(userId),
  ]);
  return {
    notifications: [...notifications].sort(
      (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
    ),
    unreadCount,
  };
}

/** Marks one notification read (owner only). */
export async function markNotificationRead(
  userId: string,
  notificationId: string,
  store: NotificationStore = mongoNotificationStore,
): Promise<PublicNotification> {
  const existing = await store.find(notificationId);
  if (existing === null) throw new ApiError("NOT_FOUND", "Notification not found");
  if (existing.recipientId !== userId) {
    throw new ApiError("FORBIDDEN", "Not your notification");
  }
  if (existing.isRead) return existing;
  const updated = await store.markRead(notificationId, new Date());
  return updated ?? existing;
}

/** Marks every unread notification read; returns how many changed. */
export async function markAllNotificationsRead(
  userId: string,
  store: NotificationStore = mongoNotificationStore,
): Promise<number> {
  return store.markAllRead(userId, new Date());
}

// ── Stores ────────────────────────────────────────────────────────

let sequence = 0;

/** Deterministic in-memory store for tests. */
export function createInMemoryNotificationStore(
  seed: PublicNotification[] = [],
): NotificationStore {
  const rows = new Map<string, PublicNotification>(seed.map((n) => [n.id, n]));
  return {
    async insert(record) {
      sequence += 1;
      const notification: PublicNotification = {
        id: `notification-${sequence.toString(36)}`,
        recipientId: record.recipientId,
        actorId: record.actorId,
        actorUsername: record.actorUsername,
        type: record.type,
        subjectId: record.subjectId,
        subjectType: record.subjectType,
        subjectTitle: record.subjectTitle ?? "",
        bookWorkId: record.bookWorkId ?? null,
        isRead: false,
        readAt: null,
        // +sequence keeps same-millisecond inserts strictly ordered.
        createdAt: new Date(Date.now() + sequence).toISOString(),
      };
      rows.set(notification.id, notification);
      return notification;
    },
    async find(notificationId) {
      return rows.get(notificationId) ?? null;
    },
    async listForUser(userId, limit) {
      return [...rows.values()]
        .filter((n) => n.recipientId === userId)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
        .slice(0, limit);
    },
    async unreadCount(userId) {
      return [...rows.values()].filter((n) => n.recipientId === userId && !n.isRead).length;
    },
    async markRead(notificationId, readAt) {
      const existing = rows.get(notificationId);
      if (existing === undefined) return null;
      const updated = { ...existing, isRead: true, readAt: readAt.toISOString() };
      rows.set(notificationId, updated);
      return updated;
    },
    async markAllRead(userId, readAt) {
      let changed = 0;
      for (const [id, n] of rows.entries()) {
        if (n.recipientId === userId && !n.isRead) {
          rows.set(id, { ...n, isRead: true, readAt: readAt.toISOString() });
          changed += 1;
        }
      }
      return changed;
    },
  };
}

/** Mongoose-backed store used by API routes and the drawer. */
export const mongoNotificationStore: NotificationStore = {
  async insert(record) {
    await connectDatabase();
    const doc = await Notification.create(record);
    return toPublicNotification(doc);
  },
  async find(notificationId) {
    await connectDatabase();
    const doc = await Notification.findById(notificationId).catch(() => null);
    return doc ? toPublicNotification(doc) : null;
  },
  async listForUser(userId, limit) {
    await connectDatabase();
    const docs = await Notification.find({ recipientId: userId })
      .sort({ createdAt: -1 })
      .limit(limit);
    return docs.map(toPublicNotification);
  },
  async unreadCount(userId) {
    await connectDatabase();
    return Notification.countDocuments({ recipientId: userId, readAt: null });
  },
  async markRead(notificationId, readAt) {
    await connectDatabase();
    const doc = await Notification.findByIdAndUpdate(
      notificationId,
      { readAt },
      { new: true },
    );
    return doc ? toPublicNotification(doc) : null;
  },
  async markAllRead(userId, readAt) {
    await connectDatabase();
    const result = await Notification.updateMany(
      { recipientId: userId, readAt: null },
      { readAt },
    );
    return result.modifiedCount ?? 0;
  },
};
