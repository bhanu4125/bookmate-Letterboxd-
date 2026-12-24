import Link from "next/link";

import { BookPosterCard } from "@/components/book/BookPosterCard";
import type { PublicReadingLog } from "@/lib/db/models/readingLog";
import type { ReadingStatsSummary } from "@/lib/services/statsService";
import { coverUrl } from "@/lib/utils/coverUrl";

export interface YearInReviewSummary {
  yearLabel: string;
  totalLogs: number;
  uniqueWorks: number;
  rereadsCount: number;
  likedCount: number;
  reviewedCount: number;
  topGenre: string | null;
  firstLog: PublicReadingLog | null;
  lastLog: PublicReadingLog | null;
  highestRatedLog: PublicReadingLog | null;
  statsHref: string;
}

export function buildYearInReviewSummary(
  username: string,
  stats: ReadingStatsSummary,
): YearInReviewSummary {
  const yearLabel = stats.year !== null ? String(stats.year) : "All-Time";
  const statsHref =
    stats.year !== null
      ? `/${username}/stats?year=${stats.year}`
      : `/${username}/stats`;

  return {
    yearLabel,
    totalLogs: stats.totalLogs,
    uniqueWorks: stats.uniqueWorks,
    rereadsCount: stats.rereadsCount,
    likedCount: stats.likedCount,
    reviewedCount: stats.reviewedCount,
    topGenre: stats.genres[0]?.label ?? null,
    firstLog: stats.firstLog,
    lastLog: stats.lastLog,
    highestRatedLog: stats.highestRatedLog,
    statsHref,
  };
}

export interface YearInReviewCardProps {
  username: string;
  stats: ReadingStatsSummary;
}

/**
 * Editorial Letterboxd-style Year in Review highlight card.
 */
export function YearInReviewCard({ username, stats }: YearInReviewCardProps) {
  const summary = buildYearInReviewSummary(username, stats);
  const featured = summary.highestRatedLog ?? summary.lastLog;

  return (
    <section
      aria-labelledby="year-in-review-heading"
      className="rounded border border-hairline bg-surface p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-hairline pb-3">
        <div>
          <p className="micro-label text-accent-green">Year in Review</p>
          <h2
            id="year-in-review-heading"
            className="mt-0.5 font-display text-2xl font-semibold text-ink"
          >
            {username}&rsquo;s {summary.yearLabel} Reading
          </h2>
        </div>
        {summary.topGenre ? (
          <span className="micro-label rounded border border-hairline bg-canvas px-2.5 py-1 capitalize text-accent-blue">
            Top tag: {summary.topGenre}
          </span>
        ) : null}
      </div>

      {summary.totalLogs === 0 ? (
        <p className="mt-4 text-sm text-ink-muted">
          No books logged for {summary.yearLabel} yet.
        </p>
      ) : (
        <div className="mt-5 grid gap-6 md:grid-cols-[1fr_140px]">
          <div className="space-y-4">
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div>
                <dt className="micro-label text-ink-faint">Entries</dt>
                <dd className="font-display text-2xl font-semibold tabular-nums text-ink">
                  {summary.totalLogs}
                </dd>
              </div>
              <div>
                <dt className="micro-label text-ink-faint">Unique books</dt>
                <dd className="font-display text-2xl font-semibold tabular-nums text-ink">
                  {summary.uniqueWorks}
                </dd>
              </div>
              <div>
                <dt className="micro-label text-ink-faint">Likes</dt>
                <dd className="font-display text-2xl font-semibold tabular-nums text-accent-orange">
                  {summary.likedCount}
                </dd>
              </div>
              <div>
                <dt className="micro-label text-ink-faint">Reviews</dt>
                <dd className="font-display text-2xl font-semibold tabular-nums text-accent-blue">
                  {summary.reviewedCount}
                </dd>
              </div>
            </dl>

            <div className="grid gap-2 text-xs text-ink-muted sm:grid-cols-2">
              {summary.firstLog ? (
                <p>
                  <span className="micro-label text-ink-faint">First read: </span>
                  <Link
                    href={`/book/${summary.firstLog.workId}`}
                    className="text-ink hover:text-accent-blue"
                  >
                    {summary.firstLog.title}
                  </Link>
                </p>
              ) : null}
              {summary.lastLog ? (
                <p>
                  <span className="micro-label text-ink-faint">Latest read: </span>
                  <Link
                    href={`/book/${summary.lastLog.workId}`}
                    className="text-ink hover:text-accent-blue"
                  >
                    {summary.lastLog.title}
                  </Link>
                </p>
              ) : null}
            </div>
          </div>

          {featured ? (
            <div className="space-y-1">
              <p className="micro-label text-ink-faint">
                {summary.highestRatedLog ? "Highest rated" : "Featured"}
              </p>
              <BookPosterCard
                workId={featured.workId}
                title={featured.title}
                author={featured.authors[0] ?? null}
                coverUrl={
                  featured.coverImageUrl ?? coverUrl(featured.coverId, "M")
                }
                rating={featured.rating}
              />
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
