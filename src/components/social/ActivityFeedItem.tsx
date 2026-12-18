import Link from "next/link";

import { Avatar } from "@/components/ui/Avatar";
import type { PublicActivityEvent } from "@/lib/db/models/activityEvent";

/**
 * ActivityFeedItem — one event row in the home timeline.
 *
 * Renders the actor, a type-specific verb phrase ("liked your
 * review of", "logged", "followed you"), the subject title, and a
 * relative timestamp. Subject links resolve by type (review →
 * `/review/[id]`, book → `/book/[workId]`, user → profile, list →
 * `/list/[slug]`); `describeActivity` is the pure text builder the
 * accessibility label and tests share.
 */

/** Link target for an event's subject. */
export function activitySubjectHref(event: PublicActivityEvent): string {
  switch (event.subjectType) {
    case "review":
      return `/review/${event.subjectId}`;
    case "book":
      return `/book/${event.bookWorkId ?? event.subjectId}`;
    case "list":
      return `/list/${event.subjectId}`;
    case "user":
      return `/${event.subjectTitle || event.subjectId}`;
    case "comment":
      return `/review/${event.subjectId}`;
    case "log":
      return `/book/${event.bookWorkId ?? event.subjectId}`;
    default:
      return "/";
  }
}

/** Verb phrase for an event type (without actor/subject). */
export function activityVerb(event: PublicActivityEvent): string {
  switch (event.type) {
    case "review-created":
      return "reviewed";
    case "review-liked":
      return event.subjectType === "comment" ? "liked a comment on" : "liked the review of";
    case "comment-created":
      return "commented on the review of";
    case "book-logged":
      return "logged";
    case "list-created":
      return "created the list";
    case "user-followed":
      return "followed";
    default:
      return "updated";
  }
}

/** Glyph accenting each event type in the feed gutter. */
export function activityGlyph(event: PublicActivityEvent): string {
  switch (event.type) {
    case "review-created":
      return "✎";
    case "review-liked":
      return "♥";
    case "comment-created":
      return "💬";
    case "book-logged":
      return "✓";
    case "list-created":
      return "☰";
    case "user-followed":
      return "+";
    default:
      return "·";
  }
}

/** Gutter glyph colour class per event type (Letterboxd accents). */
export function activityGlyphClass(event: PublicActivityEvent): string {
  switch (event.type) {
    case "review-liked":
      return "text-accent-orange";
    case "book-logged":
      return "text-accent-green";
    case "user-followed":
      return "text-accent-blue";
    default:
      return "text-ink-muted";
  }
}

/**
 * Relative time label: `just now`, `5m`, `3h`, `2d`, then `Jan 15`.
 */
export function formatRelativeTime(iso: string, now: Date = new Date()): string {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return "";
  const seconds = Math.floor((now.getTime() - then) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  return new Date(then).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export interface ActivityFeedItemProps {
  event: PublicActivityEvent;
  /** Viewer id — "you" replaces the actor name for own events. */
  currentUserId?: string | null;
  className?: string;
}

/** One timeline row. */
export function ActivityFeedItem({ event, currentUserId = null, className = "" }: ActivityFeedItemProps) {
  const isSelf = currentUserId !== null && event.actorId === currentUserId;
  const actorLabel = isSelf ? "You" : event.actorUsername;
  const href = activitySubjectHref(event);
  const subjectLabel =
    event.type === "user-followed"
      ? event.subjectTitle || href.replace("/", "")
      : event.subjectTitle;

  return (
    <li
      aria-label={`${actorLabel} ${activityVerb(event)} ${subjectLabel}`}
      className={`flex items-start gap-3 border-b border-hairline py-3 ${className}`}
    >
      <Avatar name={event.actorUsername} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="text-sm text-ink-body">
          <span aria-hidden="true" className={`mr-1.5 ${activityGlyphClass(event)}`}>
            {activityGlyph(event)}
          </span>
          <Link
            href={`/${event.actorUsername}`}
            className="font-semibold text-accent-blue hover:text-ink"
          >
            {actorLabel}
          </Link>{" "}
          {activityVerb(event)}{" "}
          {subjectLabel ? (
            <Link href={href} className="font-serif text-ink hover:text-accent-blue">
              {subjectLabel}
            </Link>
          ) : null}
        </p>
        <p className="mt-0.5 text-xs tabular-nums text-ink-muted">
          <time dateTime={event.createdAt}>{formatRelativeTime(event.createdAt)}</time>
        </p>
      </div>
    </li>
  );
}

export interface ActivityFeedListProps {
  events: readonly PublicActivityEvent[];
  currentUserId?: string | null;
  /** Empty-state copy for a quiet timeline. */
  emptyTitle?: string;
  emptyBody?: string;
  className?: string;
}

/** The feed column: items or an honest empty state. */
export function ActivityFeedList({
  events,
  currentUserId = null,
  emptyTitle = "Nothing here yet",
  emptyBody = "When members you follow log books, write reviews, or like reviews, their activity will appear here.",
  className = "",
}: ActivityFeedListProps) {
  if (events.length === 0) {
    return (
      <div className={`rounded border border-hairline bg-surface p-8 text-center ${className}`}>
        <p className="font-serif text-lg text-ink">{emptyTitle}</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-ink-muted">{emptyBody}</p>
      </div>
    );
  }
  return (
    <ul className={className} aria-label="Activity feed">
      {events.map((event) => (
        <ActivityFeedItem key={event.id} event={event} currentUserId={currentUserId} />
      ))}
    </ul>
  );
}
