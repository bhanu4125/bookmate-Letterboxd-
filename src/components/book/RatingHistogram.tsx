import { formatAverageRating } from "@/lib/utils/rating";
import {
  RATING_BUCKETS,
  barHeightsPercent,
  formatCount,
  histogramMax,
  histogramTotal,
  normalizeHistogram,
  weightedAverageFromHistogram,
} from "@/lib/utils/ratingHistogram";

export interface RatingHistogramProps {
  /** Ten bucket counts (0.5★ … 5.0★); padded/truncated defensively. */
  histogram: readonly number[];
  /** Stored average when known; computed from the histogram otherwise. */
  averageRating?: number | null;
  /** Stored ratings count; defaults to the histogram total. */
  ratingsCount?: number | null;
  className?: string;
}

/**
 * Letterboxd rating histogram: ten vertical bars (0.5★ → 5.0★) with the
 * weighted average set in large tabular serif beside them. The tallest
 * bucket burns orange; the rest are emerald. Pure/server-rendered.
 */
export function RatingHistogram({
  histogram,
  averageRating,
  ratingsCount,
  className = "",
}: RatingHistogramProps) {
  const buckets = normalizeHistogram(histogram);
  const total = ratingsCount ?? histogramTotal(buckets);
  const max = histogramMax(buckets);
  const heights = barHeightsPercent(buckets);
  const average = averageRating ?? weightedAverageFromHistogram(buckets);
  const averageDisplay = formatAverageRating(average);

  return (
    <section
      aria-label="Rating distribution"
      className={`flex flex-col gap-3 ${className}`}
    >
      <header className="flex items-end justify-between gap-3">
        <p className="flex items-baseline gap-2">
          <span className="tabular font-display text-3xl font-semibold leading-none text-ink">
            {averageDisplay}
          </span>
          <span className="micro-label">Average rating</span>
        </p>
        <p className="tabular font-sans text-xs text-ink-muted">
          {formatCount(total)} {total === 1 ? "rating" : "ratings"}
        </p>
      </header>

      <div
        role="img"
        aria-label={`Histogram of ${formatCount(total)} ratings averaging ${averageDisplay} out of 5`}
        className="flex h-28 items-end gap-1"
      >
        {buckets.map((count, index) => {
          const bucket = RATING_BUCKETS[index] ?? 0;
          const isPeak = max > 0 && count === max;
          return (
            <div
              // eslint-disable-next-line react/no-array-index-key
              key={index}
              title={`${bucket.toFixed(1)}★: ${formatCount(count)}`}
              className="flex h-full flex-1 items-end"
            >
              <div
                className={`w-full rounded-t-sm transition-all duration-fast ease-bm hover:bg-accent-blue ${
                  count === 0
                    ? "bg-surface-hover"
                    : isPeak
                      ? "bg-accent-orange"
                      : "bg-accent-green"
                }`}
                style={{
                  height: `${heights[index] ?? 0}%`,
                  minHeight: count > 0 ? "3px" : "1px",
                }}
              />
            </div>
          );
        })}
      </div>

      <footer className="micro-label tabular flex items-center justify-between">
        <span>0.5★</span>
        <span>5.0★</span>
      </footer>

      {total === 0 ? (
        <p className="prose-body text-ink-muted">
          No ratings yet — be the first to rate this book.
        </p>
      ) : null}
    </section>
  );
}
