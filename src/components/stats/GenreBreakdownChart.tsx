import type { BucketStat } from "@/lib/services/statsService";

export interface GenreRow {
  key: string;
  label: string;
  count: number;
  percent: number;
  avgRating: number | null;
}

/**
 * Normalizes genre buckets into sorted percentage rows, rolling tail entries
 * beyond `maxBars` into an `Other` bucket.
 */
export function rollupGenres(
  buckets: readonly BucketStat[],
  maxBars = 8,
): GenreRow[] {
  const nonEmpty = buckets.filter((b) => b.count > 0);
  if (nonEmpty.length === 0) return [];

  const total = nonEmpty.reduce((sum, b) => sum + b.count, 0);
  const head = nonEmpty.slice(0, maxBars);
  const tail = nonEmpty.slice(maxBars);

  const rows: GenreRow[] = head.map((b) => ({
    key: b.key,
    label: b.label,
    count: b.count,
    percent: Math.round((b.count / total) * 100),
    avgRating: b.avgRating,
  }));

  if (tail.length > 0) {
    const otherCount = tail.reduce((sum, b) => sum + b.count, 0);
    rows.push({
      key: "__other__",
      label: "Other",
      count: otherCount,
      percent: Math.round((otherCount / total) * 100),
      avgRating: null,
    });
  }

  return rows;
}

export interface GenreBreakdownChartProps {
  genres: readonly BucketStat[];
  maxBars?: number;
}

const BAR_COLORS = [
  "bg-accent-green",
  "bg-accent-blue",
  "bg-accent-orange",
] as const;

/**
 * Proportional horizontal bar breakdown of a member's top genres/tags.
 */
export function GenreBreakdownChart({
  genres,
  maxBars = 8,
}: GenreBreakdownChartProps) {
  const rows = rollupGenres(genres, maxBars);
  const maxCount = rows.reduce((m, r) => Math.max(m, r.count), 1);

  return (
    <section
      aria-labelledby="genre-breakdown-heading"
      className="rounded border border-hairline bg-surface p-5"
    >
      <h2
        id="genre-breakdown-heading"
        className="font-display text-lg font-semibold text-ink"
      >
        Genres &amp; Tags
      </h2>

      {rows.length === 0 ? (
        <p className="mt-4 text-sm text-ink-muted">
          Log books with genres or tags to see your reading taste breakdown.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {rows.map((row, index) => {
            const widthPct = Math.max(6, Math.round((row.count / maxCount) * 100));
            const colorClass = BAR_COLORS[index % BAR_COLORS.length];
            return (
              <li key={row.key} className="space-y-1">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="truncate font-medium capitalize text-ink">
                    {row.label}
                  </span>
                  <span className="shrink-0 tabular-nums text-ink-muted">
                    {row.count} ({row.percent}%)
                    {row.avgRating !== null ? ` · ★ ${row.avgRating.toFixed(1)}` : ""}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-canvas">
                  <div
                    className={`h-full rounded-full ${colorClass}`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
