import {
  buildHeatmapGrid,
  computeReadingStreaks,
  type HeatmapIntensity,
} from "@/lib/utils/heatmap";

export interface ReadingHeatmapProps {
  year: number;
  dailyCounts: Readonly<Record<string, number>>;
}

const INTENSITY_CLASSES: Record<HeatmapIntensity, string> = {
  0: "bg-canvas border-hairline",
  1: "bg-accent-green/30 border-accent-green/30",
  2: "bg-accent-green/55 border-accent-green/55",
  3: "bg-accent-green/80 border-accent-green/80",
  4: "bg-accent-green border-accent-green",
};

/**
 * GitHub/Letterboxd-style annual reading activity heatmap.
 */
export function ReadingHeatmap({ year, dailyCounts }: ReadingHeatmapProps) {
  const grid = buildHeatmapGrid(year, dailyCounts);
  const streaks = computeReadingStreaks(dailyCounts);

  return (
    <section
      aria-labelledby="reading-heatmap-heading"
      className="rounded border border-hairline bg-surface p-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2
            id="reading-heatmap-heading"
            className="font-display text-lg font-semibold text-ink"
          >
            {year} Reading Calendar
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            {grid.totalLogsInYear} {grid.totalLogsInYear === 1 ? "entry" : "entries"} across{" "}
            {grid.activeDaysInYear} active {grid.activeDaysInYear === 1 ? "day" : "days"}
            {streaks.longestStreakDays > 1
              ? ` · longest streak ${streaks.longestStreakDays} days`
              : ""}
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-ink-faint">
          <span>Less</span>
          {([0, 1, 2, 3, 4] as const).map((level) => (
            <span
              key={level}
              aria-hidden="true"
              className={`h-2.5 w-2.5 rounded-[2px] border ${INTENSITY_CLASSES[level]}`}
            />
          ))}
          <span>More</span>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto pb-1">
        <div className="inline-flex min-w-max flex-col gap-1">
          <div className="flex gap-1 text-[10px] text-ink-faint">
            {grid.weeks.map((_, weekIdx) => {
              const label = grid.monthStarts.find((m) => m.weekIndex === weekIdx)?.label;
              return (
                <span key={weekIdx} className="w-3 shrink-0">
                  {label ?? ""}
                </span>
              );
            })}
          </div>

          <div
            role="grid"
            aria-label={`Reading activity for ${year}`}
            className="flex gap-1"
          >
            {grid.weeks.map((week, weekIdx) => (
              <div key={weekIdx} role="row" className="flex flex-col gap-1">
                {week.map((cell) => {
                  if (!cell.inYear) {
                    return (
                      <span
                        key={cell.date}
                        aria-hidden="true"
                        className="h-3 w-3 rounded-[2px]"
                      />
                    );
                  }
                  const label = `${cell.count} ${
                    cell.count === 1 ? "book" : "books"
                  } logged on ${cell.date}`;
                  return (
                    <span
                      key={cell.date}
                      role="gridcell"
                      tabIndex={0}
                      title={label}
                      aria-label={label}
                      className={`h-3 w-3 rounded-[2px] border focus:outline-none focus:ring-1 focus:ring-accent-blue ${INTENSITY_CLASSES[cell.intensity]}`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
