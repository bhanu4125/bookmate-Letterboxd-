import type { UnifiedBook } from "@/lib/books/types";
import { isDatabaseConfigured } from "@/lib/db/config";
import { connectDatabase } from "@/lib/db/connection";
import { ReadingLog, toPublicReadingLog, type PublicReadingLog } from "@/lib/db/models/readingLog";
import { Review, toPublicReview, type PublicReview } from "@/lib/db/models/review";
import { SEED_CATALOG } from "@/lib/db/seedCatalog";

export function normalizeTagSlug(raw: string): string {
  return decodeURIComponent(raw).trim().toLowerCase().replace(/\s+/g, "-");
}

export function isValidTagSlug(tag: string): boolean {
  return /^[a-z0-9-]{1,32}$/.test(tag);
}

export interface TagBrowseData {
  tag: string;
  books: UnifiedBook[];
  logs: PublicReadingLog[];
  reviews: PublicReview[];
}

export async function getTagBrowseData(
  rawTag: string,
  catalog: readonly UnifiedBook[] = SEED_CATALOG,
): Promise<TagBrowseData> {
  const tag = normalizeTagSlug(rawTag);
  const matchingBooks = catalog.filter(
    (b) =>
      b.genres.some((g) => g.toLowerCase() === tag) ||
      b.subjects.some((s) => s.toLowerCase() === tag),
  );

  if (!isDatabaseConfigured) {
    return { tag, books: matchingBooks, logs: [], reviews: [] };
  }

  try {
    await connectDatabase();
    const [logDocs, reviewDocs] = await Promise.all([
      ReadingLog.find({ tags: tag }).sort({ readDate: -1 }).limit(24),
      Review.find({ tags: tag }).sort({ createdAt: -1 }).limit(20),
    ]);
    return {
      tag,
      books: matchingBooks,
      logs: logDocs.map(toPublicReadingLog),
      reviews: reviewDocs.map(toPublicReview),
    };
  } catch {
    return { tag, books: matchingBooks, logs: [], reviews: [] };
  }
}
