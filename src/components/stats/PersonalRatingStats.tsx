import { RatingHistogram } from "@/components/book/RatingHistogram";

export function ratingTendencyLabel(average: number | null): string {
  if (average === null) return "Unrated";
  if (average >= 4.0) return "Generous";
  if (average >= 3.2) return "Balanced";
  return "Tough critic";
}

export interface PersonalRatingStatsProps {
  histogram: readonly number[];
  averageRating: number | null;
  medianRating: number | null;
  ratingsCount: number;
}

/**
 * Member rating distribution widget pairing `RatingHistogram` with median and
 * critic-tendency badge.
 */
export function PersonalRatingStats({
  histogram,
  averageRating,
  medianRating,
  ratingsCount,
}: PersonalRatingStatsProps) {
  const tendency = ratingTendencyLabel(averageRating);

  return (
    <section
      aria-labelledby="personal-ratings-heading"
      className="rounded border border-hairline bg-surface p-5"
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="personal-ratings-heading"
          className="font-display text-lg font-semibold text-ink"
        >
          Rating Distribution
        </h2>
        <div className="flex items-center gap-2 text-xs">
          {medianRating !== null ? (
            <span className="micro-label tabular-nums text-ink-muted">
              Median {medianRating.toFixed(1)}★
            </span>
          ) : null}
          <span className="micro-label rounded border border-hairline bg-canvas px-2 py-0.5 text-accent-green">
            {tendency}
          </span>
        </div>
      </div>

      <RatingHistogram
        histogram={histogram}
        averageRating={averageRating}
        ratingsCount={ratingsCount}
      />
    </section>
  );
}
