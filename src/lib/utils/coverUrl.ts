/**
 * Builds Open Library cover URLs.
 *
 * Kept deliberately small — the richer fallback-cover generator and cache
 * land with the dedicated cover resolver PR. Everything here is real and
 * used today by onboarding's favourite-book picker.
 */

export type CoverSize = "S" | "M" | "L";

const COVER_BASE = "https://covers.openlibrary.org/b/id";

/**
 * URL for an Open Library cover id, or `null` when the book has none.
 * A `null`/`0`/negative id means "no cover known" rather than an error.
 */
export function coverUrl(
  coverId: number | null | undefined,
  size: CoverSize = "M",
): string | null {
  if (typeof coverId !== "number" || !Number.isFinite(coverId) || coverId <= 0) {
    return null;
  }
  return `${COVER_BASE}/${Math.trunc(coverId)}-${size}.jpg`;
}
