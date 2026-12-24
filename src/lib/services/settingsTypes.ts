import { MAX_FAVORITE_BOOKS } from "@/lib/catalog/starterShelf";

/**
 * Client-safe settings types and pure slot-ordering helpers (zero Mongoose imports).
 */

export interface FavoriteBookEntry {
  workId: string;
  title: string;
  author: string;
  coverId: number | null;
}

export interface UserPrivacySettings {
  isPrivate: boolean;
  showDiary: boolean;
  showStats: boolean;
  showReviews: boolean;
  showNetwork: boolean;
}

export interface SettingsSnapshot {
  id: string;
  username: string;
  name: string;
  bio: string;
  image: string | null;
  favoriteGenres: string[];
  favoriteBooks: FavoriteBookEntry[];
  privacy: UserPrivacySettings;
}

/** Deduplicates Favorite 4 entries by `workId` and caps at 4. */
export function normalizeFavoriteBooks(
  books: readonly FavoriteBookEntry[],
): FavoriteBookEntry[] {
  const seen = new Set<string>();
  const out: FavoriteBookEntry[] = [];
  for (const book of books) {
    const workId = book.workId.trim();
    if (!workId || seen.has(workId)) continue;
    seen.add(workId);
    out.push({
      workId,
      title: book.title.trim().slice(0, 300),
      author: book.author.trim().slice(0, 200),
      coverId: book.coverId ?? null,
    });
    if (out.length >= MAX_FAVORITE_BOOKS) break;
  }
  return out;
}

/** Reorders a Favorite 4 slot cleanly without mutating the source array. */
export function moveFavoriteSlot<T>(
  items: readonly T[],
  fromIndex: number,
  toIndex: number,
): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return [...items];
  }
  const copy = [...items];
  const [moved] = copy.splice(fromIndex, 1);
  if (moved !== undefined) {
    copy.splice(toIndex, 0, moved);
  }
  return copy;
}
