import Link from "next/link";
import type { ReactNode } from "react";

import { FallbackCover } from "./FallbackCover";

/** Quick actions offered on the hover overlay bar. */
export type BookQuickAction = "read" | "like" | "watchlist" | "more";

export interface BookPosterCardProps {
  /** Canonical work id; builds the default `/book/{workId}` link. */
  workId?: string | null;
  title: string;
  author?: string | null;
  /** Resolved cover URL (see `resolveCover`); falls back when absent. */
  coverUrl?: string | null;
  /** Publication year shown under the poster. */
  year?: number | null;
  /** Community average rating (0–5) rendered as a tabular score. */
  rating?: number | null;
  /** Explicit link override; defaults to the book page when `workId` set. */
  href?: string;
  /**
   * Quick-action handler. When provided, the hover overlay bar renders
   * Mark Read / Like / Add to TBR / More buttons wired to it.
   */
  onQuickAction?: (action: BookQuickAction) => void;
  /** Active-state flags reflected on the overlay buttons and corner chips. */
  watched?: boolean;
  liked?: boolean;
  inWatchlist?: boolean;
  /** Optional badge rendered over the poster's top-left corner. */
  badge?: ReactNode;
  className?: string;
}

const QUICK_ACTIONS: { action: BookQuickAction; label: string; glyph: string; glyphClass: string }[] = [
  { action: "read", label: "Mark as read", glyph: "✓", glyphClass: "text-accent-green" },
  { action: "like", label: "Like", glyph: "♥", glyphClass: "text-accent-orange" },
  { action: "watchlist", label: "Add to watchlist", glyph: "+", glyphClass: "text-accent-blue" },
  { action: "more", label: "More actions", glyph: "⋯", glyphClass: "text-ink-muted" },
];

/** Default book-page href for a work id. */
export function posterHref(workId: string): string {
  return `/book/${workId}`;
}

/**
 * Letterboxd 2:3 poster card: cover (or typographic fallback), emerald
 * hover ring, quick-action overlay bar on hover/focus, and a serif title
 * with author/year/rating metadata underneath.
 */
export function BookPosterCard({
  workId,
  title,
  author,
  coverUrl,
  year,
  rating,
  href,
  onQuickAction,
  watched = false,
  liked = false,
  inWatchlist = false,
  badge,
  className = "",
}: BookPosterCardProps) {
  const isActionActive = (action: BookQuickAction): boolean =>
    action === "read"
      ? watched
      : action === "like"
        ? liked
        : action === "watchlist"
          ? inWatchlist
          : false;
  const targetHref = href ?? (workId ? posterHref(workId) : undefined);
  const cleanTitle = title.trim() === "" ? "Untitled" : title.trim();

  const poster = (
    <span className="relative block aspect-[2/3] w-full overflow-hidden rounded-sm bg-surface-raised shadow-card ring-1 ring-white/10 transition-shadow duration-fast ease-bm group-hover:ring-accent-green group-focus-within:ring-accent-green">
      {coverUrl ? (
        // Plain <img>: covers come from multiple CDNs and the Avatar
        // primitive sets the precedent; next/image adds nothing here.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={coverUrl}
          alt={`Cover of ${cleanTitle}`}
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <span className="absolute inset-0">
          <FallbackCover title={cleanTitle} author={author} />
        </span>
      )}

      {badge !== undefined ? (
        <span className="absolute left-1.5 top-1.5 z-10">{badge}</span>
      ) : null}

      {onQuickAction !== undefined &&
      (watched || liked || inWatchlist) ? (
        <span className="absolute right-1.5 top-1.5 z-10 flex flex-col gap-1">
          {watched ? (
            <span
              aria-hidden="true"
              title="Watched"
              className="flex h-5 w-5 items-center justify-center rounded-full bg-accent-green font-sans text-[11px] font-bold text-[#14181C]"
            >
              ✓
            </span>
          ) : null}
          {liked ? (
            <span
              aria-hidden="true"
              title="Liked"
              className="flex h-5 w-5 items-center justify-center rounded-full bg-accent-orange font-sans text-[11px] font-bold text-[#14181C]"
            >
              ♥
            </span>
          ) : null}
          {inWatchlist ? (
            <span
              aria-hidden="true"
              title="In watchlist"
              className="flex h-5 w-5 items-center justify-center rounded-full bg-accent-blue font-sans text-[11px] font-bold text-[#14181C]"
            >
              +
            </span>
          ) : null}
        </span>
      ) : null}

      {onQuickAction !== undefined ? (
        <span className="absolute inset-x-0 bottom-0 z-10 flex items-center justify-between bg-canvas/90 px-2 py-1.5 opacity-0 backdrop-blur transition-opacity duration-fast ease-bm group-hover:opacity-100 group-focus-within:opacity-100">
          {QUICK_ACTIONS.map((item) => {
            const active = isActionActive(item.action);
            return (
              <button
                key={item.action}
                type="button"
                aria-label={`${item.label}: ${cleanTitle}`}
                aria-pressed={
                  item.action === "more" ? undefined : active
                }
                title={item.label}
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  onQuickAction(item.action);
                }}
                className={`flex h-6 w-6 items-center justify-center rounded-sm font-sans text-sm leading-none transition-colors duration-fast ease-bm hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-blue ${
                  active ? "bg-surface-hover" : ""
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`${item.glyphClass} ${active ? "font-bold" : ""}`}
                >
                  {item.glyph}
                </span>
              </button>
            );
          })}
        </span>
      ) : null}
    </span>
  );

  return (
    <article className={`group flex w-full flex-col gap-1.5 ${className}`}>
      {targetHref !== undefined ? (
        <Link
          href={targetHref}
          aria-label={cleanTitle}
          className="block rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-blue"
        >
          {poster}
        </Link>
      ) : (
        poster
      )}

      <div className="flex items-baseline justify-between gap-2">
        <h3 className="min-w-0 flex-1 truncate font-display text-sm font-medium text-ink">
          {targetHref !== undefined ? (
            <Link
              href={targetHref}
              className="transition-colors duration-fast ease-bm hover:text-accent-blue"
            >
              {cleanTitle}
            </Link>
          ) : (
            cleanTitle
          )}
        </h3>
        {rating !== null && rating !== undefined ? (
          <span
            aria-label={`Rated ${rating.toFixed(1)} out of 5`}
            className="tabular shrink-0 font-sans text-xs font-semibold text-accent-green"
          >
            {rating.toFixed(1)}★
          </span>
        ) : null}
      </div>

      {(author !== null && author !== undefined && author.trim() !== "") ||
      (year !== null && year !== undefined) ? (
        <p className="micro-label truncate">
          {[
            author !== null && author !== undefined && author.trim() !== ""
              ? author.trim()
              : null,
            year !== null && year !== undefined ? String(year) : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      ) : null}
    </article>
  );
}
