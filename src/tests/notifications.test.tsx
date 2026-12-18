import { renderToStaticMarkup } from "react-dom/server";
import { Types } from "mongoose";
import { describe, expect, it, vi } from "vitest";

import {
  NotificationDrawer,
  notificationHref,
  notificationVerb,
  unreadLabel,
} from "@/components/social/NotificationDrawer";
import { Notification, toPublicNotification } from "@/lib/db/models/notification";
import type { PublicNotification } from "@/lib/db/models/notification";
import { createInMemoryActivityStore } from "@/lib/services/activityService";
import {
  createInMemoryFollowStore,
  toggleFollow,
} from "@/lib/services/followService";
import {
  createInMemoryNotificationStore,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  notifyFromActivityEvent,
} from "@/lib/services/notificationService";

const ME = { id: new Types.ObjectId().toString(), username: "bhanu4125" };
const FAN = { id: new Types.ObjectId().toString(), username: "fanreader" };

function pub(partial: Partial<PublicNotification> = {}): PublicNotification {
  return {
    id: "n1",
    recipientId: ME.id,
    actorId: FAN.id,
    actorUsername: "fanreader",
    type: "review-liked",
    subjectId: "r1",
    subjectType: "review",
    subjectTitle: "The Hobbit",
    bookWorkId: "OL1W",
    isRead: false,
    readAt: null,
    createdAt: "2026-01-15T12:00:00.000Z",
    ...partial,
  };
}

describe("notification schema", () => {
  it("validates and projects with read state", async () => {
    const doc = new Notification({
      recipientId: ME.id,
      actorId: FAN.id,
      actorUsername: "FanReader",
      type: "user-followed",
      subjectId: FAN.id,
      subjectType: "user",
      subjectTitle: "fanreader",
    }) as InstanceType<typeof Notification> & { validate(): Promise<void> };
    await doc.validate();
    expect(doc.actorUsername).toBe("fanreader");
    const projected = toPublicNotification(doc);
    expect(projected.isRead).toBe(false);
    expect(projected.readAt).toBeNull();
  });

  it("rejects unknown types/subject types", async () => {
    const base = {
      recipientId: ME.id,
      actorId: FAN.id,
      actorUsername: "fanreader",
      subjectId: "x",
      subjectTitle: "",
    };
    await expect(
      new Notification({ ...base, type: "banana", subjectType: "review" }).validate(),
    ).rejects.toThrow(/type/i);
    await expect(
      new Notification({ ...base, type: "review-liked", subjectType: "banana" }).validate(),
    ).rejects.toThrow(/subject/i);
  });

  it("registers inbox + unread indexes", () => {
    const keys = Notification.schema.indexes().map(([f]) => Object.keys(f));
    expect(keys).toEqual(
      expect.arrayContaining([
        ["recipientId", "createdAt"],
        ["recipientId", "readAt"],
      ]),
    );
  });
});

describe("notification service", () => {
  it("mints from activity events, skipping self/unaddressed/non-notifiable", async () => {
    const store = createInMemoryNotificationStore();
    const base = {
      id: "evt-1",
      actorId: FAN.id,
      actorUsername: "fanreader",
      subjectId: "r1",
      subjectType: "review" as const,
      subjectTitle: "The Hobbit",
      bookWorkId: "OL1W",
      createdAt: "2026-01-15T12:00:00.000Z",
    };
    const made = await notifyFromActivityEvent(
      { ...base, type: "review-liked", recipientId: ME.id },
      store,
    );
    expect(made?.type).toBe("review-liked");
    expect(made?.recipientId).toBe(ME.id);

    expect(
      await notifyFromActivityEvent({ ...base, type: "review-liked", recipientId: null }, store),
    ).toBeNull();
    expect(
      await notifyFromActivityEvent(
        { ...base, type: "review-liked", recipientId: FAN.id },
        store,
      ),
    ).toBeNull();
    expect(
      await notifyFromActivityEvent({ ...base, type: "book-logged", recipientId: ME.id }, store),
    ).toBeNull();
    expect(await store.unreadCount(ME.id)).toBe(1);
  });

  it("lists newest-first with unread counts and marks read (owner-checked)", async () => {
    const store = createInMemoryNotificationStore();
    const a = await store.insert({
      recipientId: ME.id, actorId: FAN.id, actorUsername: "fanreader",
      type: "review-liked", subjectId: "r1", subjectType: "review", subjectTitle: "One",
    });
    const b = await store.insert({
      recipientId: ME.id, actorId: FAN.id, actorUsername: "fanreader",
      type: "user-followed", subjectId: FAN.id, subjectType: "user", subjectTitle: "fanreader",
    });

    const inbox = await listNotifications(ME.id, 10, store);
    expect(inbox.unreadCount).toBe(2);
    expect(inbox.notifications.map((n) => n.id)).toEqual([b.id, a.id]);

    await expect(markNotificationRead(FAN.id, a.id, store)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(markNotificationRead(ME.id, "missing", store)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    const read = await markNotificationRead(ME.id, a.id, store);
    expect(read.isRead).toBe(true);
    expect(read.readAt).not.toBeNull();
    // Idempotent second mark.
    const again = await markNotificationRead(ME.id, a.id, store);
    expect(again.readAt).toBe(read.readAt);

    const marked = await markAllNotificationsRead(ME.id, store);
    expect(marked).toBe(1);
    expect(await store.unreadCount(ME.id)).toBe(0);
    expect(await markAllNotificationsRead(ME.id, store)).toBe(0);
  });

  it("follow toggle delivers a notification to the followed member", async () => {
    const followStore = createInMemoryFollowStore();
    const activityStore = createInMemoryActivityStore();
    const notificationStore = createInMemoryNotificationStore();
    await toggleFollow(FAN, ME, followStore, activityStore, notificationStore);
    const inbox = await listNotifications(ME.id, 10, notificationStore);
    expect(inbox.unreadCount).toBe(1);
    expect(inbox.notifications[0]).toMatchObject({
      type: "user-followed",
      actorUsername: "fanreader",
    });
    // Unfollowing sends nothing new.
    await toggleFollow(FAN, ME, followStore, activityStore, notificationStore);
    expect(await notificationStore.unreadCount(ME.id)).toBe(1);
  });
});

describe("NotificationDrawer", () => {
  it("badges unread counts (9+ cap)", () => {
    expect(unreadLabel(0)).toBe("");
    expect(unreadLabel(3)).toBe("3");
    expect(unreadLabel(42)).toBe("9+");
  });

  it("phrases verbs and hrefs per type", () => {
    expect(notificationVerb(pub())).toBe("liked your review of");
    expect(notificationVerb(pub({ subjectType: "comment" }))).toBe("liked your comment on");
    expect(notificationVerb(pub({ type: "comment-created" }))).toContain("commented");
    expect(notificationVerb(pub({ type: "user-followed" }))).toBe("started following you");
    expect(notificationVerb(pub({ type: "list-cloned", subjectType: "list" }))).toBe("cloned your list");
    expect(notificationHref(pub())).toBe("/review/r1");
    expect(notificationHref(pub({ subjectType: "book" }))).toBe("/book/OL1W");
    expect(notificationHref(pub({ subjectType: "list", subjectId: "best-fantasy" }))).toBe("/list/best-fantasy");
    expect(notificationHref(pub({ subjectType: "user", subjectTitle: "fanreader" }))).toBe("/fanreader");
  });

  it("renders unread highlighting, badge and mark-all", () => {
    const html = renderToStaticMarkup(
      <NotificationDrawer
        open
        onClose={vi.fn()}
        notifications={[pub(), pub({ id: "n2", isRead: true, readAt: "2026-01-15T13:00:00.000Z", type: "user-followed", subjectType: "user", subjectTitle: "fanreader" })]}
        unreadCount={1}
        onMarkAllRead={vi.fn()}
      />,
    );
    expect(html).toContain("Notifications");
    expect(html).toContain("fanreader");
    expect(html).toContain("liked your review of");
    expect(html).toContain("The Hobbit");
    expect(html).toContain("Mark all read");
    expect(html).toContain('aria-label="Unread"');
  });

  it("renders an empty inbox state", () => {
    const html = renderToStaticMarkup(
      <NotificationDrawer open onClose={vi.fn()} notifications={[]} unreadCount={0} />,
    );
    expect(html).toContain("No notifications yet");
  });
});
