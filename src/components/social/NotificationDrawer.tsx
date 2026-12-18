"use client";

import Link from "next/link";

import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Drawer } from "@/components/ui/Drawer";
import { formatRelativeTime } from "./ActivityFeedItem";
import type { PublicNotification } from "@/lib/db/models/notification";

/**
 * NotificationDrawer — the right-edge inbox.
 *
 * Lists notifications newest-first with unread rows highlighted
 * (emerald dot + raised surface), actor avatars, verb phrases, and
 * subject links. Pure presentation: hosts fetch via
 * `/api/notifications` and pass mark-read callbacks; `unreadLabel`
 * renders the navbar badge text (`9+` past nine).
 */

/** Badge text for an unread count (`""` hides the badge). */
export function unreadLabel(count: number): string {
  if (count <= 0) return "";
  return count > 9 ? "9+" : String(count);
}

/** Verb phrase for a notification type. */
export function notificationVerb(notification: PublicNotification): string {
  switch (notification.type) {
    case "review-liked":
      return notification.subjectType === "comment"
        ? "liked your comment on"
        : "liked your review of";
    case "comment-created":
      return "commented on your review of";
    case "user-followed":
      return "started following you";
    case "list-cloned":
      return "cloned your list";
    default:
      return "interacted with";
  }
}

/** Link target for a notification's subject. */
export function notificationHref(notification: PublicNotification): string {
  switch (notification.subjectType) {
    case "review":
    case "comment":
      return `/review/${notification.subjectId}`;
    case "book":
      return `/book/${notification.bookWorkId ?? notification.subjectId}`;
    case "list":
      return `/list/${notification.subjectId}`;
    case "user":
      return `/${notification.subjectTitle || notification.actorUsername}`;
    case "log":
      return `/book/${notification.bookWorkId ?? notification.subjectId}`;
    default:
      return "/";
  }
}

export interface NotificationDrawerProps {
  open: boolean;
  onClose: () => void;
  notifications: readonly PublicNotification[];
  unreadCount: number;
  onMarkRead?: (notification: PublicNotification) => void | Promise<void>;
  onMarkAllRead?: () => void | Promise<void>;
}

/** Slide-in inbox panel. */
export function NotificationDrawer({
  open,
  onClose,
  notifications,
  unreadCount,
  onMarkRead,
  onMarkAllRead,
}: NotificationDrawerProps) {
  return (
    <Drawer open={open} onClose={onClose} label="Notifications">
      <div className="flex h-full flex-col">
        <header className="flex items-center justify-between border-b border-hairline px-4 py-3">
          <h2 className="font-serif text-lg text-ink">
            Notifications{" "}
            {unreadLabel(unreadCount) !== "" ? (
              <span className="ml-1 rounded-full bg-accent-orange px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-canvas">
                {unreadLabel(unreadCount)}
              </span>
            ) : null}
          </h2>
          {unreadCount > 0 && onMarkAllRead !== undefined ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void onMarkAllRead()}
            >
              Mark all read
            </Button>
          ) : null}
        </header>

        {notifications.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-ink-muted">
            No notifications yet. When members like, comment, or
            follow you, it will show up here.
          </p>
        ) : (
          <ul className="flex-1 divide-y divide-hairline overflow-y-auto">
            {notifications.map((notification) => (
              <li
                key={notification.id}
                className={notification.isRead ? "" : "bg-surface-raised"}
              >
                <Link
                  href={notificationHref(notification)}
                  onClick={() => {
                    if (!notification.isRead) void onMarkRead?.(notification);
                    onClose();
                  }}
                  className="flex items-start gap-3 px-4 py-3 transition-colors duration-fast hover:bg-surface-hover"
                >
                  <Avatar name={notification.actorUsername} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm text-ink-body">
                      <strong className="text-accent-blue">
                        {notification.actorUsername}
                      </strong>{" "}
                      {notificationVerb(notification)}{" "}
                      {notification.subjectTitle ? (
                        <span className="font-serif text-ink">
                          {notification.subjectTitle}
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-0.5 block text-xs tabular-nums text-ink-muted">
                      {formatRelativeTime(notification.createdAt)}
                    </span>
                  </span>
                  {!notification.isRead ? (
                    <span
                      aria-label="Unread"
                      className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-accent-green"
                    />
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Drawer>
  );
}
