import {
  inMemoryCatalogStore,
  mongoCatalogStore,
  seedCatalogBooks,
  type CatalogBook,
  type CatalogStore,
} from "@/lib/services/browseService";

/**
 * Popular-this-week ranking over the catalog.
 *
 * Bookmate has no per-week rating time series yet, so popularity is
 * the catalog's standing signal: `ratingsCount` weighted by average
 * rating (a 4.5★ book with 200 ratings outranks a 5.0★ with 3).
 * The pure ranker is shared with the carousel component's tests;
 * the loader degrades to the seed set exactly like browse.
 */

/** Popularity score for one book (higher is more popular). */
export function popularityScore(book: Pick<CatalogBook, "ratingsCount" | "averageRating">): number {
  return book.ratingsCount * (book.averageRating > 0 ? book.averageRating : 1);
}

/** Ranks books by popularity (score desc, title asc tie-break). */
export function rankPopularBooks(
  books: readonly CatalogBook[],
  limit = 10,
): CatalogBook[] {
  return [...books]
    .filter((b) => b.ratingsCount > 0)
    .sort((a, b) => popularityScore(b) - popularityScore(a) || a.title.localeCompare(b.title))
    .slice(0, Math.max(1, limit));
}

/** Loads the popular rail, falling back to the seed catalog on failure. */
export async function getPopularThisWeek(
  limit = 10,
  store: CatalogStore = mongoCatalogStore,
): Promise<CatalogBook[]> {
  try {
    const books = await store.listBooks();
    const ranked = rankPopularBooks(books, limit);
    return ranked.length > 0 ? ranked : rankPopularBooks(seedCatalogBooks(), limit);
  } catch {
    return rankPopularBooks(seedCatalogBooks(), limit);
  }
}

/** In-memory catalog store over the seed set (tests/dev). */
export function seedPopularStore(): CatalogStore {
  return inMemoryCatalogStore();
}
