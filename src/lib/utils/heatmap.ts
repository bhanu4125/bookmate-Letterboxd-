/**
 * Calendar heatmap grid & reading streak utilities.
 */

export type HeatmapIntensity = 0 | 1 | 2 | 3 | 4;

export interface HeatmapCell {
  date: string;
  count: number;
  intensity: HeatmapIntensity;
  inYear: boolean;
}

export interface HeatmapGrid {
  year: number;
  weeks: HeatmapCell[][];
  monthStarts: { weekIndex: number; label: string }[];
  totalLogsInYear: number;
  activeDaysInYear: number;
}

export interface ReadingStreakSummary {
  longestStreakDays: number;
  currentStreakDays: number;
  activeDays: number;
}

const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export function countToIntensity(count: number): HeatmapIntensity {
  if (count <= 0) return 0;
  if (count === 1) return 1;
  if (count === 2) return 2;
  if (count === 3) return 3;
  return 4;
}

function formatUtcDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Builds a Sunday-to-Saturday calendar matrix for `year` (UTC). */
export function buildHeatmapGrid(
  year: number,
  dailyCounts: Readonly<Record<string, number>>,
): HeatmapGrid {
  const jan1 = Date.UTC(year, 0, 1);
  const dec31 = Date.UTC(year, 11, 31);
  const startDow = new Date(jan1).getUTCDay();
  const endDow = new Date(dec31).getUTCDay();

  const gridStart = jan1 - startDow * DAY_MS;
  const gridEnd = dec31 + (6 - endDow) * DAY_MS;

  const weeks: HeatmapCell[][] = [];
  const monthStarts: { weekIndex: number; label: string }[] = [];
  const seenMonths = new Set<number>();

  let totalLogsInYear = 0;
  let activeDaysInYear = 0;

  let cursor = gridStart;
  let weekIndex = 0;
  while (cursor <= gridEnd) {
    const week: HeatmapCell[] = [];
    for (let dow = 0; dow < 7; dow += 1) {
      const dt = new Date(cursor);
      const cellYear = dt.getUTCFullYear();
      const inYear = cellYear === year;
      const date = formatUtcDay(cursor);
      const count = inYear ? Math.max(0, dailyCounts[date] ?? 0) : 0;

      if (inYear) {
        totalLogsInYear += count;
        if (count > 0) activeDaysInYear += 1;
        const m = dt.getUTCMonth();
        if (!seenMonths.has(m)) {
          seenMonths.add(m);
          monthStarts.push({ weekIndex, label: MONTH_LABELS[m] ?? "" });
        }
      }

      week.push({
        date,
        count,
        intensity: countToIntensity(count),
        inYear,
      });
      cursor += DAY_MS;
    }
    weeks.push(week);
    weekIndex += 1;
  }

  return {
    year,
    weeks,
    monthStarts,
    totalLogsInYear,
    activeDaysInYear,
  };
}

/** Computes longest and trailing active reading streaks from daily counts. */
export function computeReadingStreaks(
  dailyCounts: Readonly<Record<string, number>>,
): ReadingStreakSummary {
  const activeDates = Object.entries(dailyCounts)
    .filter(([, count]) => count > 0)
    .map(([day]) => day)
    .sort();

  if (activeDates.length === 0) {
    return { longestStreakDays: 0, currentStreakDays: 0, activeDays: 0 };
  }

  let longest = 1;
  let run = 1;

  for (let i = 1; i < activeDates.length; i += 1) {
    const prev = Date.parse(`${activeDates[i - 1]}T00:00:00Z`);
    const cur = Date.parse(`${activeDates[i]}T00:00:00Z`);
    if (cur - prev === DAY_MS) {
      run += 1;
      if (run > longest) longest = run;
    } else {
      run = 1;
    }
  }

  return {
    longestStreakDays: longest,
    currentStreakDays: run,
    activeDays: activeDates.length,
  };
}
