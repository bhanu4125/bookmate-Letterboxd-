import Link from "next/link";

import { BookPosterCard } from "@/components/book/BookPosterCard";
import type { FavoriteBook } from "@/lib/db/models/user";

/**
 * FourFavorites — the pinned quartet atop every profile.
 *
 * Letterboxd's signature grid: four 2:3 posters, cover art resolved
 * from Open Library cover ids. Empty slots render as dashed
 * placeholders (owner-only prompt) so an unfinished profile still
 * reads as designed. `normalizeFavorites` is the pure contract:
 * at most four, order preserved, padded for display.
 */

/** Number of pinned slots. */
export const FAVORITE_SLOTS = 4;

/** Truncates to the four pinned favorites, preserving order. */
export function normalizeFavorites(
  favorites: readonly FavoriteBook[],
): FavoriteBook[] {
  return favorites.slice(0, FAVORITE_SLOTS);
}

/** Display slots: favorites padded with `null` to exactly four. */
export function favoriteSlots(
  favorites: readonly FavoriteBook[],
): (FavoriteBook | null)[] {
  const normalized = normalizeFavorites(favorites);
  return [
    ...normalized,
    ...Array.from({ length: FAVORITE_SLOTS - normalized.length }, () => null),
  ];
}

/** How many of the four slots are filled (0–4) and percent complete. */
export function favoritesCompletion(
  favorites: readonly FavoriteBook[],
): { filled: number; total: number; percent: number } {
  const filled = normalizeFavorites(favorites).length;
  return {
    filled,
    total: FAVORITE_SLOTS,
    percent: Math.round((filled / FAVORITE_SLOTS) * 100),
  };
}

/** Open Library cover URL for a favorite, or null. */
export function favoriteCoverUrl(favorite: FavoriteBook): string | null {
  return favorite.coverId !== null
    ? `https://covers.openlibrary.org/b/id/${favorite.coverId}-L.jpg`
    : null;
}

export interface FourFavoritesProps {
  favorites: readonly FavoriteBook[];
  /** Owner viewing: empty slots prompt to pin from settings. */
  isOwner?: boolean;
  username?: string;
  className?: string;
}

/** The pinned Four Favorites grid. */
export function FourFavorites({
  favorites,
  isOwner = false,
  username,
  className = "",
}: FourFavoritesProps) {
  const slots = favoriteSlots(favorites);
  const filled = normalizeFavorites(favorites).length;

  return (
    <section aria-labelledby="four-favorites-heading" className={className}>
      <h2 id="four-favorites-heading" className="micro-label text-ink-muted">
        Four Favorites
        <span className="ml-2 tabular-nums">
          ({filled}/{FAVORITE_SLOTS})
        </span>
      </h2>
      <ol className="mt-3 grid max-w-xl grid-cols-4 gap-3">
        {slots.map((favorite, index) =>
          favorite !== null ? (
            <li key={`${favorite.workId}-${index}`}>
              <BookPosterCard
                workId={favorite.workId}
                title={favorite.title}
                author={favorite.author || null}
                coverUrl={favoriteCoverUrl(favorite)}
              />
            </li>
          ) : (
            <li key={`empty-${index}`}>
              <div
                aria-label={isOwner ? "Empty favorite slot" : undefined}
                className="flex aspect-[2/3] w-full flex-col items-center justify-center gap-1 rounded-sm border border-dashed border-hairline bg-surface p-2 text-center"
              >
                <span aria-hidden="true" className="font-display text-xl text-ink-muted">
                  {index + 1}
                </span>
                {isOwner ? (
                  <Link
                    href="/settings"
                    className="text-[10px] uppercase tracking-widest text-accent-blue hover:text-ink"
                  >
                    Pin a book
                  </Link>
                ) : username !== undefined ? (
                  <span className="sr-only">No favorite pinned</span>
                ) : null}
              </div>
            </li>
          ),
        )}
      </ol>
    </section>
  );
}
