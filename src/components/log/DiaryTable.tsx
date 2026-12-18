import Link from "next/link";

import { RatingStars } from "@/components/book/RatingStars";
import type { PublicReadingLog } from "@/lib/db/models/readingLog";
import { groupLogsByMonth } from "@/lib/services/readingLogService";

/**
 * DiaryTable — the member's reading diary as Letterboxd renders it:
 * year sections, month subheads, and one row per log with poster,
 * title, stars, heart, review marker, and tags. Pure presentation
 * over `groupLogsByMonth`; the profile page (#049) owns fetching.
 */

export interface DiaryMonthGroup {
  year: number;
  month: number;
  logs: PublicReadingLog[];
}

export interface DiaryYearGroup {
  year: number;
  months: DiaryMonthGroup[];
  /** Distinct works logged this year (re-reads count once). */
  booksRead: number;
  /** Total diary entries this year. */
  entries: number;
}

/** Aggregated year stats for the diary header strip. */
export function diaryYearStats(
  groups: readonly DiaryYearGroup[],
): { years: number; totalEntries: number; bestYear: number | null } {
  let bestYear: number | null = null;
  let bestEntries = -1;
  let totalEntries = 0;
  for (const group of groups) {
    totalEntries += group.entries;
    if (group.entries > bestEntries) {
      bestEntries = group.entries;
      bestYear = group.year;
    }
  }
  return { years: groups.length, totalEntries, bestYear };
}

/** Flattens the service grouping into display groups with year stats. */
export function buildDiaryGroups(logs: readonly PublicReadingLog[]): DiaryYearGroup[] {
  return groupLogsByMonth(logs).map((yearGroup) => {
    const all = yearGroup.months.flatMap((m) => m.logs);
    return {
      year: yearGroup.year,
      months: yearGroup.months.map((m) => ({
        year: yearGroup.year,
        month: m.month,
        logs: m.logs,
      })),
      booksRead: new Set(all.map((l) => l.workId)).size,
      entries: all.length,
    };
  });
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** `Jan 15` diary-day label from an ISO timestamp (UTC). */
export function formatDiaryDay(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return `${MONTH_NAMES[date.getUTCMonth()]?.slice(0, 3) ?? ""} ${date.getUTCDate()}`;
}

/** Full month label, e.g. `January 2026`. */
export function formatMonthLabel(year: number, month: number): string {
  return `${MONTH_NAMES[month - 1] ?? ""} ${year}`;
}

function DiaryRow({ log }: { log: PublicReadingLog }) {
  return (
    <tr className="border-b border-hairline transition-colors duration-fast hover:bg-surface-hover/50">
      <td className="w-16 py-2 pr-2 align-top text-sm tabular-nums text-ink-muted">
        {formatDiaryDay(log.readDate)}
      </td>
      <td className="py-2 pr-3 align-top">
        <Link href={log.bookUrl} aria-label={`View ${log.title}`} className="block w-9">
          {log.coverImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={log.coverImageUrl}
              alt=""
              loading="lazy"
              className="aspect-[2/3] w-9 rounded-sm border border-white/10 object-cover"
            />
          ) : (
            <span
              aria-hidden="true"
              className="flex aspect-[2/3] w-9 items-center justify-center rounded-sm border border-white/10 bg-canvas font-serif text-[10px] text-ink-muted"
            >
              {log.title.slice(0, 1)}
            </span>
          )}
        </Link>
      </td>
      <td className="py-2 align-top">
        <Link href={log.bookUrl} className="font-serif text-[15px] text-ink hover:text-accent-blue">
          {log.title}
        </Link>
        <span className="ml-2 text-xs text-ink-muted">
          {log.authors.join(", ")}
          {log.firstPublishYear !== null ? ` (${log.firstPublishYear})` : ""}
        </span>
        {log.isRewatch ? (
          <span className="ml-2 rounded-sm border border-accent-green/50 px-1 py-px text-[10px] uppercase tracking-widest text-accent-green">
            Re-read
          </span>
        ) : null}
        {log.tags.length > 0 ? (
          <span className="mt-0.5 block text-xs text-ink-muted">
            {log.tags.map((tag) => (
              <Link
                key={tag}
                href={`/tag/${encodeURIComponent(tag)}`}
                className="mr-2 hover:text-accent-blue"
              >
                #{tag}
              </Link>
            ))}
          </span>
        ) : null}
      </td>
      <td className="w-32 py-2 align-top">
        {log.rating !== null ? (
          <RatingStars value={log.rating} readOnly size="sm" label={`Rated ${log.rating} stars`} />
        ) : (
          <span className="text-xs text-ink-muted">—</span>
        )}
      </td>
      <td className="w-20 py-2 text-right align-top">
        <span className="inline-flex items-center gap-2">
          {log.liked ? (
            <span aria-label="Liked" title="Liked" className="text-accent-orange">
              ♥
            </span>
          ) : null}
          {log.hasReview && log.reviewId !== null ? (
            <Link
              href={`/review/${log.reviewId}`}
              aria-label="Read review"
              title="Review"
              className="text-accent-blue hover:text-ink"
            >
              ✎
            </Link>
          ) : null}
        </span>
      </td>
    </tr>
  );
}

export interface DiaryTableProps {
  logs: readonly PublicReadingLog[];
  /** Heading username shown in the empty state. */
  username?: string;
  className?: string;
}

/** Full diary: year stats strip, then month-grouped tables. */
export function DiaryTable({ logs, username, className = "" }: DiaryTableProps) {
  const groups = buildDiaryGroups(logs);

  if (groups.length === 0) {
    return (
      <div className={`rounded border border-hairline bg-surface p-8 text-center ${className}`}>
        <p className="font-serif text-lg text-ink">No diary entries yet</p>
        <p className="mt-1 text-sm text-ink-muted">
          {username !== undefined
            ? `${username} hasn't logged any books.`
            : "Log a book and it will appear here."}
        </p>
      </div>
    );
  }

  const stats = diaryYearStats(groups);

  return (
    <div className={className}>
      <p className="mb-6 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-muted" aria-label="Diary summary">
        <span>
          <strong className="tabular-nums text-ink">{stats.totalEntries}</strong> entries
        </span>
        <span>
          across <strong className="tabular-nums text-ink">{stats.years}</strong>{" "}
          {stats.years === 1 ? "year" : "years"}
        </span>
        {stats.bestYear !== null ? (
          <span>
            best year{" "}
            <strong className="tabular-nums text-ink">{stats.bestYear}</strong>
          </span>
        ) : null}
      </p>

      {groups.map((yearGroup) => (
        <section key={yearGroup.year} aria-label={`${yearGroup.year} diary`} className="mb-10">
          <h2 className="flex flex-wrap items-baseline gap-3 border-b border-hairline pb-2">
            <span className="font-display text-2xl font-semibold tabular-nums text-ink">
              {yearGroup.year}
            </span>
            <span className="text-sm text-ink-muted">
              {yearGroup.booksRead} {yearGroup.booksRead === 1 ? "book" : "books"} ·{" "}
              {yearGroup.entries} {yearGroup.entries === 1 ? "entry" : "entries"}
            </span>
          </h2>
          {yearGroup.months.map((monthGroup) => (
            <div key={monthGroup.month} className="mt-4">
              <h3 className="micro-label text-ink-muted">
                {formatMonthLabel(monthGroup.year, monthGroup.month)}
              </h3>
              <table className="mt-1 w-full border-collapse">
                <caption className="sr-only">
                  Books read in {formatMonthLabel(monthGroup.year, monthGroup.month)}
                </caption>
                <tbody>
                  {monthGroup.logs.map((log) => (
                    <DiaryRow key={log.id} log={log} />
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
