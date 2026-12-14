import { coverUrl } from "@/lib/utils/coverUrl";
import { googleBooks } from "./googlebooks/client";
import type { GoogleBook } from "./googlebooks/types";
import { openLibrary } from "./openlibrary/client";
import type {
  BookEdition,
  BookWork,
  BookWorkHit,
  EditionPage,
  EditionPageOptions,
} from "./openlibrary/types";
import type {
  UnifiedBook,
  UnifiedEdition,
  UnifiedSearchHit,
  UnifiedSearchPage,
} from "./types";

/**
 * Dual-source book aggregator.
 *
 * Open Library supplies canonical identity (work grouping, cover ids,
 * subjects); Google Books enriches descriptions, page counts, categories,
 * and ISBNs. Google failures degrade to Open-Library-only records — the
 * canonical source failing is the only fatal path for `getBook`.
 */

/** The slice of the Open Library client the aggregator depends on. */
export interface OpenLibraryLike {
  getWork(workId: string): Promise<BookWork>;
  getEditions(
    workId: string,
    options?: EditionPageOptions,
  ): Promise<EditionPage>;
  getEdition(editionId: string): Promise<BookEdition>;
  getAuthor(
    authorId: string,
  ): Promise<{ authorId: string; name: string } | null>;
  searchWorks(
    query: string,
    options?: { limit?: number; offset?: number },
  ): Promise<{ total: number; hits: BookWorkHit[] }>;
}

/** The slice of the Google Books client the aggregator depends on. */
export interface GoogleBooksLike {
  getByIsbn(isbn: string): Promise<GoogleBook | null>;
  searchVolumes(
    query: string,
    options?: { maxResults?: number; startIndex?: number },
  ): Promise<{ totalItems: number; books: GoogleBook[] }>;
}

export interface BookAggregatorOptions {
  openLibrary?: OpenLibraryLike;
  googleBooks?: GoogleBooksLike;
  /** Editions scanned for an ISBN during `getBook`. Defaults to 10. */
  editionScanLimit?: number;
}

/** Lowercase key used to match the same book across sources. */
export function titleKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/^(?:the|a|an)\s+/, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Surname-ish key for an author name (last token), for fuzzy matching. */
function authorKey(name: string): string {
  const parts = name.toLowerCase().replace(/[^a-z ]/g, " ").trim().split(/\s+/);
  return parts[parts.length - 1] ?? "";
}

/** Case-insensitive de-duplication preserving first-seen order/casing. */
function dedupeCaseInsensitive(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const key = value.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(value);
    }
  }
  return result;
}

/** Extra facts gathered while merging (editions scan + author lookup). */
export interface MergeExtras {
  authors?: string[];
  editionCount?: number | null;
  publishers?: string[];
  isbn13?: string[];
  isbn10?: string[];
  languageCodes?: string[];
  pageCount?: number | null;
}

/**
 * Merges an Open Library work with an optional Google volume.
 *
 * Pure and exported for tests: description prefers the longer text, page
 * count prefers Google then the scanned edition, categories union OL
 * subjects/genres with Google categories.
 */
export function mergeWorkWithGoogle(
  work: BookWork,
  google: GoogleBook | null,
  extras: MergeExtras = {},
): UnifiedBook {
  const descriptions = [work.description, google?.description].filter(
    (value): value is string => value !== null && value !== undefined,
  );
  const description =
    descriptions.length === 0
      ? null
      : descriptions.reduce((best, value) =>
          value.length > best.length ? value : best,
        );

  const authors = dedupeCaseInsensitive(google?.authors ?? extras.authors ?? []);

  return {
    workId: work.workId,
    title: work.title,
    subtitle: work.subtitle ?? google?.subtitle ?? null,
    description,
    firstSentence: work.firstSentence,
    authors,
    authorIds: work.authorIds,
    coverIds: work.coverIds,
    coverImageUrl:
      google?.thumbnailUrl ?? coverUrl(work.coverIds[0] ?? null, "L"),
    googleId: google?.googleId ?? null,
    googleThumbnailUrl: google?.thumbnailUrl ?? null,
    firstPublishDate: work.firstPublishDate,
    firstPublishYear: work.firstPublishYear ?? google?.publishYear ?? null,
    subjects: work.subjects,
    categories: dedupeCaseInsensitive([
      ...work.genres,
      ...work.subjects,
      ...(google?.categories ?? []),
    ]),
    genres: work.genres,
    publishers: dedupeCaseInsensitive([
      ...(extras.publishers ?? []),
      ...(google?.publisher !== null && google?.publisher !== undefined
        ? [google.publisher]
        : []),
    ]),
    pageCount: google?.pageCount ?? extras.pageCount ?? null,
    isbn13: dedupeCaseInsensitive([
      ...(extras.isbn13 ?? []),
      ...(google?.isbn13 ?? []),
    ]),
    isbn10: dedupeCaseInsensitive([
      ...(extras.isbn10 ?? []),
      ...(google?.isbn10 ?? []),
    ]),
    languageCodes: extras.languageCodes ?? [],
    editionCount: extras.editionCount ?? null,
    url: work.url,
    googleUrl: google?.url ?? null,
  };
}

/** True when a Google book plausibly is the same book as an OL search hit. */
export function isSameBookHit(hit: BookWorkHit, google: GoogleBook): boolean {
  if (titleKey(hit.title) !== titleKey(google.title)) {
    return false;
  }
  if (hit.authors.length === 0 || google.authors.length === 0) {
    return true;
  }
  const hitKeys = new Set(hit.authors.map(authorKey));
  return google.authors.some((name) => hitKeys.has(authorKey(name)));
}

/** Merges one OL hit with its matched Google book, if any. */
export function mergeSearchHit(
  hit: BookWorkHit,
  google: GoogleBook | null,
): UnifiedSearchHit {
  return {
    workId: hit.workId,
    googleId: google?.googleId ?? null,
    title: hit.title,
    authors: hit.authors.length > 0 ? hit.authors : (google?.authors ?? []),
    coverId: hit.coverId,
    thumbnailUrl: google?.thumbnailUrl ?? coverUrl(hit.coverId, "M"),
    firstPublishYear: hit.firstPublishYear ?? google?.publishYear ?? null,
    editionCount: hit.editionCount,
    description: google?.description ?? null,
    categories: dedupeCaseInsensitive([
      ...hit.subjects,
      ...(google?.categories ?? []),
    ]),
  };
}

export class BookAggregator {
  private readonly ol: OpenLibraryLike;
  private readonly gb: GoogleBooksLike;
  private readonly editionScanLimit: number;

  constructor(options: BookAggregatorOptions = {}) {
    this.ol = options.openLibrary ?? openLibrary;
    this.gb = options.googleBooks ?? googleBooks;
    this.editionScanLimit = options.editionScanLimit ?? 10;
  }

  /**
   * Full merged record for a work.
   *
   * Scans a few editions for ISBNs/publishers, enriches via Google by the
   * first ISBN-13 found (any Google failure is non-fatal), and resolves OL
   * author names when Google has none.
   */
  async getBook(workId: string): Promise<UnifiedBook> {
    const work = await this.ol.getWork(workId);

    const scanned = await this.ol
      .getEditions(workId, { limit: this.editionScanLimit, offset: 0 })
      .catch(() => null);
    const editions = scanned?.editions ?? [];

    const isbn13 = dedupeCaseInsensitive(
      editions.flatMap((edition) => edition.isbn13),
    );
    const isbn10 = dedupeCaseInsensitive(
      editions.flatMap((edition) => edition.isbn10),
    );
    const publishers = dedupeCaseInsensitive(
      editions.flatMap((edition) => edition.publishers),
    );
    const languageCodes = dedupeCaseInsensitive(
      editions.flatMap((edition) => edition.languageCodes),
    );
    const firstPageCount =
      editions.find((edition) => edition.pageCount !== null)?.pageCount ??
      null;

    const primaryIsbn = isbn13[0] ?? isbn10[0];
    const google =
      primaryIsbn !== undefined
        ? await this.gb.getByIsbn(primaryIsbn).catch(() => null)
        : null;

    let authorNames: string[] = google?.authors ?? [];
    if (authorNames.length === 0) {
      authorNames = await this.resolveAuthorNames(work.authorIds);
    }

    return mergeWorkWithGoogle(work, google, {
      authors: authorNames,
      editionCount: scanned?.total ?? null,
      publishers,
      isbn13,
      isbn10,
      languageCodes,
      pageCount: firstPageCount,
    });
  }

  /** Merged search: OL hits first (relevance order), Google-only hits after. */
  async searchBooks(
    query: string,
    options: { limit?: number; offset?: number } = {},
  ): Promise<UnifiedSearchPage> {
    const limit = options.limit ?? 20;
    const offset = options.offset ?? 0;

    const [olPage, gbPage] = await Promise.all([
      this.ol.searchWorks(query, { limit, offset }),
      this.gb
        .searchVolumes(query, { maxResults: limit, startIndex: offset })
        .catch(() => null),
    ]);

    const googleBooks = gbPage?.books ?? [];
    const usedGoogle = new Set<string>();

    const hits = olPage.hits.map((hit) => {
      const match = googleBooks.find(
        (book) =>
          !usedGoogle.has(book.googleId) && isSameBookHit(hit, book),
      );
      if (match !== undefined) {
        usedGoogle.add(match.googleId);
      }
      return mergeSearchHit(hit, match ?? null);
    });

    for (const book of googleBooks) {
      if (!usedGoogle.has(book.googleId)) {
        hits.push({
          workId: null,
          googleId: book.googleId,
          title: book.title,
          authors: book.authors,
          coverId: null,
          thumbnailUrl: book.thumbnailUrl,
          firstPublishYear: book.publishYear,
          editionCount: null,
          description: book.description,
          categories: book.categories,
        });
      }
    }

    return { query, total: olPage.total, hits };
  }

  /** Paginated editions for a work, straight from the canonical source. */
  async getEditions(
    workId: string,
    options: EditionPageOptions = {},
  ): Promise<EditionPage> {
    return this.ol.getEditions(workId, options);
  }

  /** One edition enriched with Google metadata by its first ISBN. */
  async getEdition(editionId: string): Promise<UnifiedEdition> {
    const edition = await this.ol.getEdition(editionId);
    const isbn = edition.isbn13[0] ?? edition.isbn10[0];
    const google =
      isbn !== undefined
        ? await this.gb.getByIsbn(isbn).catch(() => null)
        : null;

    return {
      ...edition,
      description: edition.description ?? google?.description ?? null,
      pageCount: edition.pageCount ?? google?.pageCount ?? null,
      googleId: google?.googleId ?? null,
      googleThumbnailUrl: google?.thumbnailUrl ?? null,
    };
  }

  /** Best-effort display names for OL author ids (failures yield `[]`). */
  private async resolveAuthorNames(authorIds: string[]): Promise<string[]> {
    const names: string[] = [];
    for (const authorId of authorIds.slice(0, 3)) {
      const author = await this.ol.getAuthor(authorId).catch(() => null);
      if (author !== null) {
        names.push(author.name);
      }
    }
    return names;
  }
}

/** Shared aggregator wired to the real adapters. */
export const bookAggregator = new BookAggregator();
