export interface PageLengthBucket {
  label: string;
  count: number;
}

/** Buckets raw page counts into short/medium/long/epic ranges. */
export function bucketPageLengths(pageCounts: readonly number[]): PageLengthBucket[] {
  let short = 0;
  let medium = 0;
  let long = 0;
  let epic = 0;

  for (const raw of pageCounts) {
    if (!Number.isFinite(raw) || raw <= 0) continue;
    if (raw < 200) short += 1;
    else if (raw < 400) medium += 1;
    else if (raw < 600) long += 1;
    else epic += 1;
  }

  return [
    { label: "< 200 pp", count: short },
    { label: "200–399 pp", count: medium },
    { label: "400–599 pp", count: long },
    { label: "600+ pp", count: epic },
  ];
}

const MONTH_SHORT = [
  "J",
  "F",
  "M",
  "A",
  "M",
  "J",
  "J",
  "A",
  "S",
  "O",
  "N",
  "D",
] as const;

export interface PageCountChartProps {
  monthlyCounts: readonly number[];
  totalPages: number;
  totalLogs: number;
}

/**
 * Monthly reading pace sparkbars alongside total pages summary.
 */
export function PageCountChart({
  monthlyCounts,
  totalPages,
  totalLogs,
}: PageCountChartProps) {
  const normalized = Array.from({ length: 12 }, (_, idx) => monthlyCounts[idx] ?? 0);
  const maxMonth = normalized.reduce((m, c) => Math.max(m, c), 0);

  return (
    <section
      aria-labelledby="monthly-pace-heading"
      className="rounded border border-hairline bg-surface p-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="monthly-pace-heading"
          className="font-display text-lg font-semibold text-ink"
        >
          Monthly Reading Pace
        </h2>
        <span className="micro-label tabular-nums text-ink-muted">
          {totalLogs} {totalLogs === 1 ? "book" : "books"}
          {totalPages > 0 ? ` · ${totalPages.toLocaleString()} pages` : ""}
        </span>
      </div>

      {maxMonth === 0 ? (
        <p className="mt-4 text-sm text-ink-muted">
          No reading entries logged in this timeframe yet.
        </p>
      ) : (
        <div className="mt-5 flex h-32 items-end gap-1.5 border-b border-hairline pb-2">
          {normalized.map((count, idx) => {
            const pct = count === 0 ? 4 : Math.max(12, Math.round((count / maxMonth) * 100));
            return (
              <div
                key={idx}
                className="flex flex-1 flex-col items-center justify-end gap-1"
                title={`${MONTH_SHORT[idx]}: ${count}`}
              >
                <span className="text-[10px] tabular-nums text-ink-faint">
                  {count > 0 ? count : ""}
                </span>
                <div className="flex h-20 w-full items-end">
                  <div
                    className={`w-full rounded-t ${
                      count > 0 ? "bg-accent-green" : "bg-canvas"
                    }`}
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <span className="micro-label text-[10px] text-ink-muted">
                  {MONTH_SHORT[idx]}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
