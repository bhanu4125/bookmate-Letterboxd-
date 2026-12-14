import type {
  BookEdition,
  BookWork,
  BookWorkHit,
  EditionPage,
  RawAuthor,
  RawEdition,
  RawEditionPage,
  RawSearchDoc,
  RawSearchPage,
  RawText,
  RawWork,
  WorkSearchPage,
} from "./types";

/**
 * Defensive normalizers for Open Library payloads.
 *
 * Every field is treated as optional: the API omits descriptions, covers,
 * dates, and even titles without warning. Anything unparseable degrades to
 * `null`/`[]` rather than throwing, except a missing title — a record with
 * no title is useless downstream, so it is reported as an invalid response.
 */

/** Thrown when a payload is too broken to normalize. */
export class NormalizeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NormalizeError";
  }
}

const WORK_ID_RE = /^OL\d+W$/;
const EDITION_ID_RE = /^OL\d+M$/;
const AUTHOR_ID_RE = /^OL\d+A$/;
const LANGUAGE_ID_RE = /^([a-z]{2,4}(?:-[a-z0-9]+)*)$/;
const YEAR_RE = /\b(\d{4})\b/;

/** Flattens Open Library's string-or-object text into a trimmed string. */
export function parseText(value: RawText | undefined): string | null {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed === "" ? null : trimmed;
  }
  if (value !== null && typeof value === "object" && typeof value.value === "string") {
    const trimmed = value.value.trim();
    return trimmed === "" ? null : trimmed;
  }
  return null;
}

/** Pulls the four-digit year out of a free-form date string. */
export function parseYear(date: string | null | undefined): number | null {
  if (typeof date !== "string") {
    return null;
  }
  const match = YEAR_RE.exec(date);
  if (match === null) {
    return null;
  }
  const year = Number(match[1]);
  // Open Library predates printing; anything before 1000 is noise.
  return year >= 1000 && year <= 9999 ? year : null;
}

/** `"/works/OL27482W"` → `"OL27482W"`; `null` for anything malformed. */
export function idFromKey(key: string | undefined, pattern: RegExp): string | null {
  if (typeof key !== "string") {
    return null;
  }
  const id = key.split("/").pop() ?? "";
  return pattern.test(id) ? id : null;
}

/** Keeps only ids matching `pattern`, dropping nulls and dupes. */
function collectIds(
  values: readonly string[] | undefined,
  pattern: RegExp,
): string[] {
  if (!Array.isArray(values)) {
    return [];
  }
  const ids = values
    .map((value) => idFromKey(value, pattern))
    .filter((id): id is string => id !== null);
  return [...new Set(ids)];
}

/** Cover ids, ignoring zeros and negatives which mean "no cover". */
function collectCovers(values: readonly number[] | undefined): number[] {
  if (!Array.isArray(values)) {
    return [];
  }
  const covers = values.filter(
    (value) => Number.isInteger(value) && value > 0,
  );
  return [...new Set(covers)];
}

/** Trimmed, de-duplicated string lists with non-strings dropped. */
function collectStrings(values: readonly unknown[] | undefined): string[] {
  if (!Array.isArray(values)) {
    return [];
  }
  const strings = values
    .filter((value): value is string => typeof value === "string")
    .map((value) => value.trim())
    .filter((value) => value !== "");
  return [...new Set(strings)];
}

/** Turns `RawWork` into a strict `BookWork`. Throws without a title. */
export function normalizeWork(raw: RawWork, workId: string): BookWork {
  if (!WORK_ID_RE.test(workId)) {
    throw new NormalizeError(`Not an Open Library work id: ${workId}`);
  }

  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  if (title === "") {
    throw new NormalizeError(`Work ${workId} has no title`);
  }

  const firstPublishDate =
    typeof raw.first_publish_date === "string" &&
    raw.first_publish_date.trim() !== ""
      ? raw.first_publish_date.trim()
      : null;

  return {
    workId,
    title,
    subtitle: typeof raw.subtitle === "string" && raw.subtitle.trim() !== ""
      ? raw.subtitle.trim()
      : null,
    description: parseText(raw.description),
    firstSentence: parseText(raw.first_sentence),
    coverIds: collectCovers(raw.covers),
    firstPublishDate,
    firstPublishYear: parseYear(firstPublishDate),
    subjects: collectStrings(raw.subjects),
    subjectPlaces: collectStrings(raw.subject_places),
    subjectTimes: collectStrings(raw.subject_times),
    genres: collectStrings(raw.genres),
    authorIds: collectIds(
      raw.authors?.map((entry) => entry.author?.key ?? ""),
      AUTHOR_ID_RE,
    ),
    url: `https://openlibrary.org/works/${workId}`,
  };
}

/** Turns one `RawEdition` into a strict `BookEdition`. Throws without a title. */
export function normalizeEdition(raw: RawEdition, editionId: string): BookEdition {
  if (!EDITION_ID_RE.test(editionId)) {
    throw new NormalizeError(`Not an Open Library edition id: ${editionId}`);
  }

  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  if (title === "") {
    throw new NormalizeError(`Edition ${editionId} has no title`);
  }

  const publishDate =
    typeof raw.publish_date === "string" && raw.publish_date.trim() !== ""
      ? raw.publish_date.trim()
      : null;

  const pageCount =
    typeof raw.number_of_pages === "number" && Number.isFinite(raw.number_of_pages)
      ? raw.number_of_pages
      : typeof raw.number_of_pages === "string" &&
          /^\d+$/.test(raw.number_of_pages.trim())
        ? Number(raw.number_of_pages.trim())
        : null;

  const workId = idFromKey(raw.works?.[0]?.key, WORK_ID_RE);

  return {
    editionId,
    workId,
    title,
    subtitle: typeof raw.subtitle === "string" && raw.subtitle.trim() !== ""
      ? raw.subtitle.trim()
      : null,
    description: parseText(raw.description),
    coverIds: collectCovers(raw.covers),
    isbn10: collectStrings(raw.isbn_10),
    isbn13: collectStrings(raw.isbn_13),
    publishDate,
    publishYear: parseYear(publishDate),
    publishers: collectStrings(raw.publishers),
    pageCount,
    languageCodes: collectIds(
      raw.languages?.map((entry) => entry.key ?? ""),
      LANGUAGE_ID_RE,
    ),
    format:
      typeof raw.physical_format === "string" && raw.physical_format.trim() !== ""
        ? raw.physical_format.trim()
        : null,
    url: `https://openlibrary.org/books/${editionId}`,
  };
}

/**
 * Normalizes the paginated editions envelope.
 *
 * Entries missing a `key` are dropped rather than guessed at — an edition
 * without an id can never be linked back to.
 */
export function normalizeEditionPage(
  raw: RawEditionPage,
  workId: string,
  offset: number,
): EditionPage {
  const entries = Array.isArray(raw.entries) ? raw.entries : [];

  const editions: BookEdition[] = [];
  for (const entry of entries) {
    const editionId = idFromKey(entry?.key, EDITION_ID_RE);
    if (editionId === null) {
      continue;
    }
    try {
      editions.push(normalizeEdition(entry, editionId));
    } catch {
      // Title-less entries are skipped: unusable but not fatal to the page.
    }
  }

  const total =
    typeof raw.size === "number" && Number.isFinite(raw.size) && raw.size >= 0
      ? raw.size
      : editions.length;

  const fetched = entries.length;
  const nextOffset = offset + fetched < total ? offset + fetched : null;

  return { workId, total, editions, nextOffset };
}

/** Normalizes one search doc; `null` when it has no usable id or title. */
export function normalizeSearchHit(doc: RawSearchDoc): BookWorkHit | null {
  const workId = idFromKey(doc?.key, WORK_ID_RE);
  const title = typeof doc?.title === "string" ? doc.title.trim() : "";
  if (workId === null || title === "") {
    return null;
  }

  return {
    workId,
    title,
    authors: collectStrings(doc.author_name),
    coverId:
      typeof doc.cover_i === "number" &&
      Number.isInteger(doc.cover_i) &&
      doc.cover_i > 0
        ? doc.cover_i
        : null,
    firstPublishYear:
      typeof doc.first_publish_year === "number" &&
      Number.isFinite(doc.first_publish_year)
        ? Math.trunc(doc.first_publish_year)
        : null,
    editionCount:
      typeof doc.edition_count === "number" &&
      Number.isFinite(doc.edition_count) &&
      doc.edition_count >= 0
        ? Math.trunc(doc.edition_count)
        : null,
    subjects: collectStrings(doc.subject),
  };
}

/** Normalizes a search envelope, skipping unusable docs. */
export function normalizeSearchPage(
  raw: RawSearchPage,
  offset: number,
): WorkSearchPage {
  const docs = Array.isArray(raw.docs) ? raw.docs : [];
  const hits: BookWorkHit[] = [];
  for (const doc of docs) {
    const hit = normalizeSearchHit(doc);
    if (hit !== null) {
      hits.push(hit);
    }
  }

  const totalCandidate = raw.numFound ?? raw.num_found;
  const total =
    typeof totalCandidate === "number" &&
    Number.isFinite(totalCandidate) &&
    totalCandidate >= 0
      ? Math.trunc(totalCandidate)
      : hits.length;

  return { total, start: offset, hits };
}

/** Normalizes an author record to `{ authorId, name }`, or `null`. */
export function normalizeAuthor(
  raw: RawAuthor,
  authorId: string,
): { authorId: string; name: string } | null {
  if (!AUTHOR_ID_RE.test(authorId)) {
    return null;
  }
  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  return name === "" ? null : { authorId, name };
}
