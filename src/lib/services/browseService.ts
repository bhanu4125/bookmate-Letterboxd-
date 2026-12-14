import { GENRES, genreLabel } from "@/lib/catalog/genres";
import {
  filterKey,
  moodBySlug,
  moodMatchesBook,
} from "@/lib/catalog/moods";
import { SEED_CATALOG } from "@/lib/db/seedCatalog";
import { isDatabaseConfigured } from "@/lib/db/config";
import { connectDatabase } from "@/lib/db/connection";
import { Book, toPublicBook } from "@/lib/db/models/book";
import type { PublicBook } from "@/lib/db/models/book";
import { clampRating, roundToHalfStar } from "@/lib/utils/rating";

/**
 * Browse-catalog service: loads catalog records (Mongo when configured,
 * the curated seed set otherwise) and applies decade / genre / mood /
 * rating / text filters plus sorting. Pure filtering is exported for
 * tests; the store seam keeps pages free of Mongoose details.
 */

/** The catalog shape the browse page renders. */
export interface CatalogBook {
  workId: string;
  title: string;
  authors: string[];
  coverIds: number[];
  coverImageUrl: string | null;
  googleThumbnailUrl: string | null;
  isbn13: string[];
  isbn10: string[];
  categories: string[];
  genres: string[];
  subjects: string[];
  firstPublishYear: number | null;
  pageCount: number | null;
  averageRating: number;
  ratingsCount: number;
}

export type BrowseSort = "title" | "year-desc" | "year-asc" | "rating-desc";

export interface BrowseFilters {
  query: string;
  /** Genre slug or label (compared normalized). */
  genre: string | null;
  mood: string | null;
  /** Decade start year, e.g. 1990. */
  decade: number | null;
  minRating: number;
  sort: BrowseSort;
}

export interface BrowseResult {
  books: CatalogBook[];
  total: number;
  filters: BrowseFilters;
  /** Decade start years present in the full catalog, newest first. */
  decades: number[];
  activeFilterCount: number;
}

/** Maps a persisted book onto the browse shape. */
export function toCatalogBook(book: PublicBook): CatalogBook {
  return {
    workId: book.workId,
    title: book.title,
    authors: book.authors,
    coverIds: book.coverIds,
    coverImageUrl: book.coverImageUrl,
    googleThumbnailUrl: book.googleThumbnailUrl,
    isbn13: book.isbn13,
    isbn10: book.isbn10,
    categories: book.categories,
    genres: book.genres,
    subjects: book.subjects,
    firstPublishYear: book.firstPublishYear,
    pageCount: book.pageCount,
    averageRating: book.stats.averageRating,
    ratingsCount: book.stats.ratingsCount,
  };
}

/** Seed-set books with zeroed member stats (nothing rated them yet). */
export function seedCatalogBooks(): CatalogBook[] {
  return SEED_CATALOG.map((book) => ({
    workId: book.workId,
    title: book.title,
    authors: book.authors,
    coverIds: book.coverIds,
    coverImageUrl: book.coverImageUrl,
    googleThumbnailUrl: book.googleThumbnailUrl,
    isbn13: book.isbn13,
    isbn10: book.isbn10,
    categories: book.categories,
    genres: book.genres,
    subjects: book.subjects,
    firstPublishYear: book.firstPublishYear,
    pageCount: book.pageCount,
    averageRating: 0,
    ratingsCount: 0,
  }));
}

/* ------------------------------------------------------------------ */
/* Filter parsing                                                      */
/* ------------------------------------------------------------------ */

function firstValue(
  params: Record<string, string | string[] | undefined>,
  key: string,
): string {
  const raw = params[key];
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === "string" ? value.trim() : "";
}

const SORTS: readonly BrowseSort[] = [
  "title",
  "year-desc",
  "year-asc",
  "rating-desc",
];

/** Normalizes raw URL params into validated browse filters. */
export function parseBrowseFilters(
  params: Record<string, string | string[] | undefined>,
): BrowseFilters {
  const sortRaw = firstValue(params, "sort");
  const decadeRaw = Number(firstValue(params, "decade"));
  const ratingRaw = firstValue(params, "minRating");
  const genreRaw = firstValue(params, "genre");
  const moodRaw = firstValue(params, "mood");

  return {
    query: firstValue(params, "q").replace(/\s+/g, " "),
    genre: genreRaw === "" ? null : genreRaw,
    mood: moodRaw === "" ? null : moodRaw,
    decade:
      Number.isInteger(decadeRaw) && decadeRaw >= 1000 && decadeRaw <= 9990
        ? Math.floor(decadeRaw / 10) * 10
        : null,
    minRating:
      ratingRaw === "" ? 0 : roundToHalfStar(clampRating(Number(ratingRaw))),
    sort: SORTS.includes(sortRaw as BrowseSort)
      ? (sortRaw as BrowseSort)
      : "title",
  };
}

/** Counts filters diverging from the defaults (for the "clear" affordance). */
export function countActiveFilters(filters: BrowseFilters): number {
  return (
    (filters.query !== "" ? 1 : 0) +
    (filters.genre !== null ? 1 : 0) +
    (filters.mood !== null ? 1 : 0) +
    (filters.decade !== null ? 1 : 0) +
    (filters.minRating > 0 ? 1 : 0)
  );
}

/* ------------------------------------------------------------------ */
/* Filtering + sorting (pure)                                          */
/* ------------------------------------------------------------------ */

/** Decade start years present in a set of books, newest first. */
export function decadesForBooks(books: readonly CatalogBook[]): number[] {
  const decades = new Set<number>();
  for (const book of books) {
    if (book.firstPublishYear !== null) {
      decades.add(Math.floor(book.firstPublishYear / 10) * 10);
    }
  }
  return [...decades].sort((a, b) => b - a);
}

function bookFilterValues(book: CatalogBook): string[] {
  return [...book.genres, ...book.categories, ...book.subjects];
}

function matchesGenre(book: CatalogBook, genre: string): boolean {
  const wanted = filterKey(genre);
  const values = bookFilterValues(book).map(filterKey);
  // Accept both the slug ("science-fiction") and its display label.
  return values.includes(wanted) || values.includes(filterKey(genreLabel(genre)));
}

/** Applies query/genre/mood/decade/rating filters and sorting. */
export function filterCatalogBooks(
  books: readonly CatalogBook[],
  filters: BrowseFilters,
): CatalogBook[] {
  const needle = filters.query.toLowerCase();
  const mood = filters.mood !== null ? moodBySlug(filters.mood) : undefined;

  const filtered = books.filter((book) => {
    if (needle !== "") {
      const haystack = [
        book.title,
        ...book.authors,
        ...bookFilterValues(book),
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(needle)) {
        return false;
      }
    }
    if (filters.genre !== null && !matchesGenre(book, filters.genre)) {
      return false;
    }
    if (filters.mood !== null) {
      // Unknown mood slugs match nothing rather than silently all.
      if (mood === undefined || !moodMatchesBook(mood, bookFilterValues(book))) {
        return false;
      }
    }
    if (filters.decade !== null) {
      if (book.firstPublishYear === null) {
        return false;
      }
      const decade = Math.floor(book.firstPublishYear / 10) * 10;
      if (decade !== filters.decade) {
        return false;
      }
    }
    if (book.averageRating < filters.minRating) {
      return false;
    }
    return true;
  });

  const sorted = [...filtered];
  switch (filters.sort) {
    case "year-desc":
      sorted.sort(
        (a, b) =>
          (b.firstPublishYear ?? -1) - (a.firstPublishYear ?? -1) ||
          a.title.localeCompare(b.title),
      );
      break;
    case "year-asc":
      sorted.sort(
        (a, b) =>
          (a.firstPublishYear ?? 9999) - (b.firstPublishYear ?? 9999) ||
          a.title.localeCompare(b.title),
      );
      break;
    case "rating-desc":
      sorted.sort(
        (a, b) =>
          b.averageRating - a.averageRating ||
          b.ratingsCount - a.ratingsCount ||
          a.title.localeCompare(b.title),
      );
      break;
    default:
      sorted.sort((a, b) => a.title.localeCompare(b.title));
  }
  return sorted;
}

/* ------------------------------------------------------------------ */
/* Stores + service                                                    */
/* ------------------------------------------------------------------ */

/** Catalog source seam. */
export interface CatalogStore {
  listBooks(): Promise<CatalogBook[]>;
}

/** In-memory store over a fixed book list (seed set by default). */
export function inMemoryCatalogStore(
  books: CatalogBook[] = seedCatalogBooks(),
): CatalogStore {
  return {
    async listBooks() {
      return books;
    },
  };
}

/** Mongo-backed store; falls back to the seed set when unconfigured. */
export const mongoCatalogStore: CatalogStore = {
  async listBooks() {
    if (!isDatabaseConfigured) {
      return seedCatalogBooks();
    }
    await connectDatabase();
    const docs = await Book.find({}).sort({ title: 1 }).limit(500).exec();
    if (docs.length === 0) {
      return seedCatalogBooks();
    }
    return docs.map((doc) => toCatalogBook(toPublicBook(doc)));
  },
};

export interface BrowseDeps {
  store?: CatalogStore;
}

/**
 * Loads the catalog and applies filters. Store failures degrade to the
 * seed set so the browse page still renders in a fresh environment.
 */
export async function browseBooks(
  filters: BrowseFilters,
  deps: BrowseDeps = {},
): Promise<BrowseResult> {
  const store = deps.store ?? mongoCatalogStore;

  let catalog: CatalogBook[];
  try {
    catalog = await store.listBooks();
  } catch (error) {
    console.error("[browse] catalog store failed, using seed set:", error);
    catalog = seedCatalogBooks();
  }

  const books = filterCatalogBooks(catalog, filters);
  return {
    books,
    total: books.length,
    filters,
    decades: decadesForBooks(catalog),
    activeFilterCount: countActiveFilters(filters),
  };
}

/** Genre options for the filter form (slug → label), from the vocabulary. */
export const GENRE_FILTER_OPTIONS = GENRES;
