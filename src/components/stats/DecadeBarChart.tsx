import type { BucketStat } from "@/lib/services/statsService";

export interface DecadeBarChartProps {
  decades: readonly BucketStat[];
}

/**
 * Vertical bar chart of books read grouped by publication decade.
 * Highlights the peak decade in vibrant orange (`#FF8000`).
 */
export function DecadeBarChart({ decades }: DecadeBarChartProps) {
  const maxCount = decades.reduce((m, d) => Math.max(m, d.count), 0);

  return (
    <section
      aria-labelledby="decade-chart-heading"
      className="rounded border border-hairline bg-surface p-5"
    >
      <h2
        id="decade-chart-heading"
        className="font-display text-lg font-semibold text-ink"
      >
        By Publication Decade
      </h2>

      {decades.length === 0 ? (
        <p className="mt-4 text-sm text-ink-muted">
          No publication years recorded for this period yet.
        </p>
      ) : (
        <div className="mt-5 flex h-40 items-end gap-2 border-b border-hairline pb-2">
          {decades.map((decade) => {
            const pct = maxCount > 0 ? Math.max(10, Math.round((decade.count / maxCount) * 100)) : 10;
            const isPeak = decade.count === maxCount && maxCount > 0;
            const tooltip = `${decade.label}: ${decade.count} ${
              decade.count === 1 ? "book" : "books"
            }${decade.avgRating !== null ? ` (avg ★ ${decade.avgRating.toFixed(1)})` : ""}`;

            return (
              <div
                key={decade.key}
                className="flex flex-1 flex-col items-center justify-end gap-1.5"
                title={tooltip}
              >
                <span className="text-[10px] tabular-nums text-ink-muted">
                  {decade.count}
                </span>
                <div className="flex h-24 w-full items-end">
                  <div
                    aria-label={tooltip}
                    className={`w-full rounded-t transition-all ${
                      isPeak ? "bg-accent-orange" : "bg-accent-blue/80"
                    }`}
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <span className="micro-label text-[10px] text-ink-faint">
                  {decade.label}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
