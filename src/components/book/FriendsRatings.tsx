import Link from "next/link";

import {
  computeFriendSummary,
  type FriendRating,
} from "@/lib/books/friendsRatings";
import { Avatar } from "@/components/ui/Avatar";
import { formatAverageRating } from "@/lib/utils/rating";
import { RatingStars } from "./RatingStars";

export type { FriendRating } from "@/lib/books/friendsRatings";

export interface FriendsRatingsProps {
  ratings: readonly FriendRating[];
  /** The viewer's own rating, when they have rated this book. */
  currentUserRating?: number | null;
  /** Rows shown before the "+N more" footer. Defaults to 5. */
  maxVisible?: number;
  className?: string;
}

/**
 * "Friends' ratings" panel for the book page: summary average over the
 * social graph, the viewer's own rating, and member rows with avatar,
 * stars, and review snippets. Renders an honest empty state until the
 * follow graph has data.
 */
export function FriendsRatings({
  ratings,
  currentUserRating,
  maxVisible = 5,
  className = "",
}: FriendsRatingsProps) {
  const summary = computeFriendSummary(ratings);
  const visible = ratings.slice(0, Math.max(1, maxVisible));
  const hiddenCount = Math.max(0, ratings.length - visible.length);

  return (
    <section
      aria-labelledby="friends-ratings-heading"
      className={`flex flex-col gap-3 ${className}`}
    >
      <header className="flex items-end justify-between gap-3">
        <h3 id="friends-ratings-heading" className="micro-label text-accent-blue">
          Friends’ ratings
        </h3>
        {summary.count > 0 ? (
          <p className="flex items-center gap-2">
            <RatingStars value={summary.average} readOnly size="sm" />
            <span className="tabular font-sans text-xs font-semibold text-accent-green">
              {formatAverageRating(summary.average)}
            </span>
            <span className="tabular font-sans text-xs text-ink-muted">
              ({summary.count} {summary.count === 1 ? "friend" : "friends"})
            </span>
          </p>
        ) : null}
      </header>

      {currentUserRating !== null && currentUserRating !== undefined ? (
        <p className="flex items-center gap-2 rounded-md border border-hairline bg-surface px-3 py-2">
          <span className="micro-label">Your rating</span>
          <RatingStars value={currentUserRating} readOnly size="sm" />
          <span className="tabular font-sans text-xs font-semibold text-accent-green">
            {currentUserRating.toFixed(1)}
          </span>
        </p>
      ) : null}

      {ratings.length === 0 ? (
        <div className="rounded-md border border-dashed border-hairline px-4 py-6 text-center">
          <p className="font-display text-base font-medium text-ink">
            No friends have rated this yet
          </p>
          <p className="prose-body mx-auto mt-1 max-w-sm text-ink-muted">
            When members you follow rate this book, their ratings and review
            snippets will show up here.
          </p>
        </div>
      ) : (
        <>
          <ul className="divide-y divide-hairline">
            {visible.map((entry) => {
              const name = entry.displayName ?? entry.username;
              return (
                <li key={entry.username} className="flex gap-3 py-3">
                  <Avatar src={entry.avatarUrl} name={name} size="sm" />
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <Link
                        href={`/@${entry.username}`}
                        className="font-sans text-sm font-semibold text-ink transition-colors duration-fast ease-bm hover:text-accent-blue"
                      >
                        {name}
                      </Link>
                      <span className="font-sans text-xs text-ink-muted">
                        @{entry.username}
                      </span>
                      <RatingStars
                        value={entry.rating}
                        readOnly
                        size="sm"
                        label={`Rated by ${entry.username}`}
                      />
                    </p>
                    {entry.reviewSnippet !== null &&
                    entry.reviewSnippet !== undefined &&
                    entry.reviewSnippet.trim() !== "" ? (
                      <p className="line-clamp-2 font-display text-sm italic leading-snug text-ink-body">
                        “{entry.reviewSnippet.trim()}”
                      </p>
                    ) : null}
                  </div>
                  {entry.ratedAtLabel !== null &&
                  entry.ratedAtLabel !== undefined &&
                  entry.ratedAtLabel !== "" ? (
                    <span className="micro-label tabular shrink-0">
                      {entry.ratedAtLabel}
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>

          {hiddenCount > 0 ? (
            <p className="micro-label tabular">
              +{hiddenCount} more {hiddenCount === 1 ? "friend" : "friends"}
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}
