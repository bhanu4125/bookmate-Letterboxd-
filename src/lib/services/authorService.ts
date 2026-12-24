import type { UnifiedBook } from "@/lib/books/types";
import { SEED_CATALOG } from "@/lib/db/seedCatalog";
import { slugifyTitle } from "@/lib/utils/slug";

/**
 * Author aggregation service powering `/author/[slug]`.
 */

export interface AuthorDirectoryEntry {
  slug: string;
  name: string;
  booksCount: number;
  genres: string[];
  works: UnifiedBook[];
}

export function authorSlug(name: string): string {
  return slugifyTitle(name);
}

/** Collects all unique authors across the supplied catalog sorted by book count then name. */
export function listAuthorsFromCatalog(
  catalog: readonly UnifiedBook[] = SEED_CATALOG,
): AuthorDirectoryEntry[] {
  const bySlug = new Map<
    string,
    { name: string; genres: Set<string>; works: UnifiedBook[] }
  >();

  for (const book of catalog) {
    for (const rawAuthor of book.authors) {
      const name = rawAuthor.trim();
      const slug = authorSlug(name);
      if (!slug) continue;
      const existing = bySlug.get(slug) ?? {
        name,
        genres: new Set<string>(),
        works: [],
      };
      existing.works.push(book);
      for (const g of book.genres) existing.genres.add(g);
      bySlug.set(slug, existing);
    }
  }

  return [...bySlug.entries()]
    .map(([slug, data]) => ({
      slug,
      name: data.name,
      booksCount: data.works.length,
      genres: [...data.genres],
      works: [...data.works].sort(
        (a, b) =>
          (a.firstPublishYear ?? 9999) - (b.firstPublishYear ?? 9999) ||
          a.title.localeCompare(b.title),
      ),
    }))
    .sort((a, b) => b.booksCount - a.booksCount || a.name.localeCompare(b.name));
}

export function getAuthorPageData(
  slug: string,
  readWorkIds: ReadonlySet<string> = new Set(),
  catalog: readonly UnifiedBook[] = SEED_CATALOG,
): {
  author: AuthorDirectoryEntry | null;
  readCount: number;
  completionPercent: number;
} {
  const normalized = authorSlug(slug);
  const author =
    listAuthorsFromCatalog(catalog).find((a) => a.slug === normalized) ?? null;
  if (!author) {
    return { author: null, readCount: 0, completionPercent: 0 };
  }
  const readCount = author.works.filter((w) => readWorkIds.has(w.workId)).length;
  const completionPercent =
    author.works.length > 0
      ? Math.round((readCount / author.works.length) * 100)
      : 0;
  return { author, readCount, completionPercent };
}
