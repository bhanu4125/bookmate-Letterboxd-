/**
 * Builds Open Library cover URLs (by cover id and by ISBN) and normalizes
 * Google Books thumbnail URLs.
 *
 * The fallback-cover *generator* (typographic covers for books with no
 * artwork anywhere) lives with the resolver in `src/lib/books/`.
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

/**
 * URL for an ISBN's cover on the Open Library CDN, or `null` for an
 * unusable ISBN. Note the CDN answers a 1×1 blank for unknown ISBNs rather
 * than a 404 — callers treat this as a best-effort source, ranked below a
 * known Google thumbnail.
 */
export function coverUrlByIsbn(
  isbn: string | null | undefined,
  size: CoverSize = "M",
): string | null {
  if (typeof isbn !== "string") {
    return null;
  }
  const cleaned = isbn.replace(/[^0-9Xx]/g, "");
  if (cleaned.length < 10) {
    return null;
  }
  return `https://covers.openlibrary.org/b/isbn/${cleaned}-${size}.jpg`;
}

/**
 * Normalizes a Google Books thumbnail URL: upgrades to https and sets the
 * `zoom` parameter so cards get a usefully large image instead of the
 * default thumbnail. Returns `null` for anything unparseable.
 */
export function normalizeGoogleThumbnail(
  url: string | null | undefined,
  zoom = 1,
): string | null {
  if (typeof url !== "string" || url.trim() === "") {
    return null;
  }
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol === "http:") {
      parsed.protocol = "https:";
    }
    if (parsed.protocol !== "https:") {
      return null;
    }
    // `zoom` is a Google Books parameter; leave other hosts' URLs untouched.
    if (parsed.hostname.toLowerCase().includes("google")) {
      parsed.searchParams.set(
        "zoom",
        String(Math.min(5, Math.max(1, Math.trunc(zoom)))),
      );
    }
    return parsed.toString();
  } catch {
    return null;
  }
}
