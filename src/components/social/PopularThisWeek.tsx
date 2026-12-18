import { BookPosterCard } from "@/components/book/BookPosterCard";
import {
  ActivityFeedItem,
  formatRelativeTime,
} from "./ActivityFeedItem";
import type { CatalogBook } from "@/lib/services/browseService";
import type { PublicActivityEvent } from "@/lib/db/models/activityEvent";
import { popularityScore } from "@/lib/services/popularService";

/**
 * PopularThisWeek — the home page's horizontal poster rail.
 *
 * Ranked by the popular service (ratings volume × average), each
 * tile carries its chart position; the row scrolls horizontally
 * with snap points like Letterboxd's carousels. Pure presentation:
 * the home page loads the ranking server-side.
 */

export interface PopularThisWeekProps {
  books: readonly CatalogBook[];
  className?: string;
}

/** Score label under a tile, e.g. `1,240 ratings`. */
export function popularityLabel(book: CatalogBook): string {
  return `${book.ratingsCount.toLocaleString()} ratings`;
}

/** Full ranked rail (renders nothing when the catalog is empty). */
export function PopularThisWeek({ books, className = "" }: PopularThisWeekProps) {
  if (books.length === 0) return null;

  return (
    <section aria-labelledby="popular-heading" className={className}>
      <h2 id="popular-heading" className="micro-label text-ink-muted">
        Popular this week
      </h2>
      <ol className="mt-3 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2">
        {books.map((book, index) => (
          <li key={book.workId} className="w-28 shrink-0 snap-start sm:w-32">
            <BookPosterCard
              workId={book.workId}
              title={book.title}
              author={book.authors[0] ?? null}
              coverUrl={book.coverImageUrl ?? book.googleThumbnailUrl}
              year={book.firstPublishYear}
              rating={book.averageRating > 0 ? book.averageRating : null}
              badge={
                <span className="rounded-sm bg-canvas/85 px-1.5 py-0.5 font-display text-sm font-semibold tabular-nums text-accent-green">
                  {index + 1}
                </span>
              }
            />
            <p className="mt-1 text-center text-[11px] tabular-nums text-ink-muted">
              {popularityLabel(book)}
            </p>
            <span className="sr-only">Popularity score {popularityScore(book).toFixed(1)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/**
 * ActivityTicker — a one-line scrolling strip of recent community
 * activity for the home page footer rail. Each item links to its
 * subject; CSS overflow keeps it a ticker without JS animation.
 */
export function ActivityTicker({
  events,
  className = "",
}: {
  events: readonly PublicActivityEvent[];
  className?: string;
}) {
  if (events.length === 0) return null;

  return (
    <section aria-label="Community activity ticker" className={className}>
      <h2 className="micro-label text-ink-muted">Latest activity</h2>
      <ol className="mt-2 flex gap-6 overflow-x-auto pb-1">
        {events.map((event) => (
          <li key={event.id} className="shrink-0">
            <ActivityFeedItem event={event} className="border-0 py-0" />
            <span className="sr-only">{formatRelativeTime(event.createdAt)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
