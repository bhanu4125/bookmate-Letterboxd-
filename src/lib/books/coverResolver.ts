import {
  coverUrl,
  coverUrlByIsbn,
  normalizeGoogleThumbnail,
  type CoverSize,
} from "@/lib/utils/coverUrl";

/**
 * Picks the best available cover URL for a book across sources.
 *
 * Priority: Google thumbnail (real artwork, https-upgraded) → Open Library
 * cover by ISBN → Open Library cover by cover id. When nothing resolves,
 * `url` is `null` and the caller renders the typographic fallback cover.
 */

export type CoverSourceKind = "google" | "openlibrary-isbn" | "openlibrary-id";

/** Everything the resolver may draw on, from any adapter/record shape. */
export interface CoverSources {
  coverIds?: readonly number[];
  thumbnailUrl?: string | null;
  googleThumbnailUrl?: string | null;
  isbn13?: readonly string[];
  isbn10?: readonly string[];
}

export interface ResolvedCover {
  url: string | null;
  source: CoverSourceKind | null;
}

/**
 * Resolves the best cover for `sources` at `size`.
 *
 * Google zoom is raised for large posters (`L` → zoom 1, the API's
 * largest standard size) and left at the default otherwise.
 */
export function resolveCover(
  sources: CoverSources,
  size: CoverSize = "M",
): ResolvedCover {
  const googleRaw = sources.thumbnailUrl ?? sources.googleThumbnailUrl ?? null;
  const google = normalizeGoogleThumbnail(googleRaw, size === "L" ? 1 : 1);
  if (google !== null) {
    return { url: google, source: "google" };
  }

  const isbn = sources.isbn13?.[0] ?? sources.isbn10?.[0] ?? null;
  const byIsbn = coverUrlByIsbn(isbn, size);
  if (byIsbn !== null) {
    return { url: byIsbn, source: "openlibrary-isbn" };
  }

  const firstCoverId = sources.coverIds?.[0];
  const byId = coverUrl(firstCoverId ?? null, size);
  if (byId !== null) {
    return { url: byId, source: "openlibrary-id" };
  }

  return { url: null, source: null };
}

/** Structural view of the unified record the resolver needs. */
export interface CoverableBook {
  coverIds: readonly number[];
  googleThumbnailUrl: string | null;
  coverImageUrl: string | null;
  isbn13: readonly string[];
  isbn10: readonly string[];
}

/** Convenience wrapper for `UnifiedBook`-shaped records. */
export function coverForBook(
  book: CoverableBook,
  size: CoverSize = "M",
): ResolvedCover {
  const resolved = resolveCover(
    {
      coverIds: book.coverIds,
      thumbnailUrl: book.googleThumbnailUrl ?? book.coverImageUrl,
      isbn13: book.isbn13,
      isbn10: book.isbn10,
    },
    size,
  );
  if (resolved.url !== null) {
    return resolved;
  }
  return { url: book.coverImageUrl, source: null };
}
