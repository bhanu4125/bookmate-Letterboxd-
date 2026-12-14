/**
 * Rating histogram math: ten buckets (0.5★ … 5.0★) shared by the book
 * detail chart, profile stats, and the `Book.stats.histogram` field.
 */

/** Bucket values in ascending order: `[0.5, 1, 1.5, …, 5]`. */
export const RATING_BUCKETS: readonly number[] = Array.from(
  { length: 10 },
  (_, index) => (index + 1) / 2,
);

/** Coerces arbitrary input into exactly ten non-negative counts. */
export function normalizeHistogram(
  values: readonly number[] | null | undefined,
): number[] {
  return Array.from({ length: 10 }, (_, index) => {
    const raw = values?.[index];
    if (typeof raw !== "number" || !Number.isFinite(raw) || raw < 0) {
      return 0;
    }
    return Math.trunc(raw);
  });
}

/** Total ratings across all buckets. */
export function histogramTotal(values: readonly number[] | null | undefined): number {
  return normalizeHistogram(values).reduce((sum, count) => sum + count, 0);
}

/** Largest bucket count (0 for an empty histogram). */
export function histogramMax(values: readonly number[] | null | undefined): number {
  return Math.max(0, ...normalizeHistogram(values));
}

/**
 * Weighted average rating implied by a histogram, or `null` when there are
 * no ratings: `Σ(bucket × count) / Σcount`.
 */
export function weightedAverageFromHistogram(
  values: readonly number[] | null | undefined,
): number | null {
  const normalized = normalizeHistogram(values);
  const total = normalized.reduce((sum, count) => sum + count, 0);
  if (total === 0) {
    return null;
  }
  const weighted = normalized.reduce(
    (sum, count, index) => sum + (RATING_BUCKETS[index] ?? 0) * count,
    0,
  );
  return weighted / total;
}

/** Bar heights as percentages of the tallest bucket (0 when empty). */
export function barHeightsPercent(
  values: readonly number[] | null | undefined,
): number[] {
  const normalized = normalizeHistogram(values);
  const max = Math.max(0, ...normalized);
  if (max === 0) {
    return normalized.map(() => 0);
  }
  return normalized.map((count) => (count / max) * 100);
}

/** Compact count display: 999 → `"999"`, 1_200 → `"1.2k"`, 1.5M → `"1.5M"`. */
export function formatCount(value: number): string {
  if (!Number.isFinite(value) || value < 0) {
    return "0";
  }
  if (value < 1000) {
    return String(Math.trunc(value));
  }
  if (value < 1_000_000) {
    return `${(value / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  }
  return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
}
