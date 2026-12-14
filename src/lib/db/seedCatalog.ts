import { STARTER_SHELF, type ShelfBook } from "@/lib/catalog/starterShelf";
import type { UnifiedBook } from "@/lib/books/types";
import { coverUrl } from "@/lib/utils/coverUrl";
import { Book, unifiedBookToData } from "./models/book";

/**
 * Curated starter catalog for fresh databases.
 *
 * Built from the onboarding starter shelf (verified Open Library work ids
 * and cover ids) plus editorial metadata — first-publication years and
 * genre slugs from the shared vocabulary. Descriptions stay `null` until
 * the aggregator enriches a record; the seed never invents blurbs.
 */

interface SeedMeta {
  year: number;
  genres: string[];
}

/** Editorial metadata keyed by work id; covers every starter-shelf entry. */
const SEED_META: Record<string, SeedMeta> = {
  OL893414W: { year: 1965, genres: ["science-fiction", "adventure"] },
  OL1168083W: { year: 1949, genres: ["fiction", "classics", "politics"] },
  OL66554W: { year: 1813, genres: ["romance", "classics", "historical-fiction"] },
  OL27482W: { year: 1937, genres: ["fantasy", "adventure", "childrens"] },
  OL3140822W: { year: 1960, genres: ["fiction", "classics", "historical-fiction"] },
  OL64365W: { year: 1932, genres: ["science-fiction", "classics", "fiction"] },
  OL468431W: { year: 1925, genres: ["fiction", "classics", "historical-fiction"] },
  OL82563W: { year: 1997, genres: ["fantasy", "young-adult", "adventure"] },
  OL27448W: { year: 1954, genres: ["fantasy", "adventure", "classics"] },
  OL103123W: { year: 1953, genres: ["science-fiction", "classics", "fiction"] },
  OL1095427W: { year: 1847, genres: ["fiction", "classics", "romance"] },
  OL1168007W: { year: 1945, genres: ["fiction", "classics", "politics"] },
  OL5735363W: { year: 2008, genres: ["young-adult", "science-fiction", "adventure"] },
  OL16239762W: { year: 2012, genres: ["thriller", "mystery", "fiction"] },
  OL102749W: { year: 1851, genres: ["fiction", "classics", "adventure"] },
  OL45018229W: { year: 1866, genres: ["fiction", "classics", "philosophy"] },
  OL8479867W: { year: 2007, genres: ["fantasy", "adventure"] },
  OL16509148W: { year: 2011, genres: ["fantasy", "romance", "historical-fiction"] },
  OL18139176W: { year: 2018, genres: ["memoir", "biography"] },
  OL20965973W: { year: 2020, genres: ["fiction", "contemporary", "fantasy"] },
  OL21745884W: { year: 2020, genres: ["science-fiction", "thriller"] },
  OL19096402W: { year: 2019, genres: ["thriller", "mystery"] },
  OL18766691W: { year: 2018, genres: ["fiction", "mystery", "historical-fiction"] },
};

/** Turns one starter-shelf entry + its metadata into a unified record. */
export function shelfBookToUnified(
  shelfBook: ShelfBook,
  meta: SeedMeta,
): UnifiedBook {
  return {
    workId: shelfBook.workId,
    title: shelfBook.title,
    subtitle: null,
    description: null,
    firstSentence: null,
    authors: [shelfBook.author],
    authorIds: [],
    coverIds: shelfBook.coverId !== null ? [shelfBook.coverId] : [],
    coverImageUrl: coverUrl(shelfBook.coverId, "L"),
    googleId: null,
    googleThumbnailUrl: null,
    firstPublishDate: String(meta.year),
    firstPublishYear: meta.year,
    subjects: [...meta.genres],
    categories: [...meta.genres],
    genres: [...meta.genres],
    publishers: [],
    pageCount: null,
    isbn13: [],
    isbn10: [],
    languageCodes: [],
    editionCount: null,
    url: `https://openlibrary.org/works/${shelfBook.workId}`,
    googleUrl: null,
  };
}

/** The full seed set, in starter-shelf order. */
export const SEED_CATALOG: UnifiedBook[] = STARTER_SHELF.map((shelfBook) => {
  const meta = SEED_META[shelfBook.workId];
  if (meta === undefined) {
    throw new Error(`Missing seed metadata for ${shelfBook.workId}`);
  }
  return shelfBookToUnified(shelfBook, meta);
});

/** Persistence seam so the seeding logic is testable without MongoDB. */
export interface SeedStore {
  upsertBook(data: Record<string, unknown>): Promise<void>;
}

/** MongoDB-backed store: upserts catalog fields only, preserving stats. */
export const mongoSeedStore: SeedStore = {
  async upsertBook(data) {
    await Book.updateOne(
      { workId: data.workId as string },
      { $set: data },
      { upsert: true, runValidators: true },
    );
  },
};

export interface SeedResult {
  /** Books upserted (insert-or-update count). */
  upserted: number;
}

/**
 * Upserts every seed record. Idempotent: re-running refreshes catalog
 * fields in place and leaves member `stats` untouched because the update
 * payload never includes them.
 */
export async function seedCatalog(
  store: SeedStore,
  books: UnifiedBook[] = SEED_CATALOG,
): Promise<SeedResult> {
  let upserted = 0;
  for (const book of books) {
    await store.upsertBook(unifiedBookToData(book));
    upserted += 1;
  }
  return { upserted };
}
