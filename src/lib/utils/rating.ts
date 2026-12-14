/**
 * Half-star rating math shared by `RatingStars`, histogram averages, and
 * stat widgets. Ratings live on the 0–5 scale in 0.5 steps; `null` means
 * "not rated" everywhere.
 */

/** Fill state of one star in a five-star row. */
export type StarFill = 0 | 0.5 | 1;

/** Clamps a raw number into the 0–5 rating range (`NaN` → 0). */
export function clampRating(value: number | null | undefined): number {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 0;
  }
  return Math.min(5, Math.max(0, value));
}

/** Rounds to the nearest half star (4.24 → 4, 4.25 → 4.5, 4.74 → 4.5). */
export function roundToHalfStar(value: number | null | undefined): number {
  const clamped = clampRating(value);
  return Math.round(clamped * 2) / 2;
}

/** Per-star fill states for a rating, e.g. 3.5 → [1, 1, 1, 0.5, 0]. */
export function starFillStates(value: number | null | undefined): StarFill[] {
  const rounded = roundToHalfStar(value);
  return Array.from({ length: 5 }, (_, index) => {
    const remaining = rounded - index;
    if (remaining >= 1) return 1;
    if (remaining >= 0.5) return 0.5;
    return 0;
  });
}

/**
 * Compact star string for feeds and notifications:
 * 4.5 → `"★★★★½"`, 0 → `"☆☆☆☆☆"` (empty slots use outlines).
 */
export function starString(value: number | null | undefined): string {
  return starFillStates(value)
    .map((fill) => (fill === 1 ? "★" : fill === 0.5 ? "½" : "☆"))
    .join("");
}

/** One-decimal display for averages: 4.26 → `"4.3"`, absent → `"—"`. */
export function formatAverageRating(
  value: number | null | undefined,
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }
  return clampRating(value).toFixed(1);
}

/** True when `value` is a legal half-star rating (0.5–5.0 in steps of 0.5). */
export function isValidRating(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0.5 &&
    value <= 5 &&
    Math.abs(value * 2 - Math.round(value * 2)) < 1e-9
  );
}
