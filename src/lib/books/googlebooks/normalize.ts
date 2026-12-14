import { parseYear } from "@/lib/books/openlibrary/normalize";

import type { GoogleBook, RawIndustryIdentifier, RawVolume } from "./types";

/**
 * Defensive normalizers for Google Books payloads.
 *
 * Same philosophy as the Open Library adapter: degrade missing fields to
 * `null`/`[]`, strip the HTML the API embeds in descriptions, and refuse
 * only records too broken to use (no id, no title).
 */

/** Thrown when a payload is too broken to normalize. */
export class GoogleNormalizeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GoogleNormalizeError";
  }
}

/** Removes tags and decodes the handful of entities Google actually sends. */
export function stripHtml(value: string | undefined | null): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const text = value
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .replace(/\s+([.,!?;:])/g, "$1")
    .trim();
  return text === "" ? null : text;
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

/** Identifiers of one industry type (`ISBN_13`), hyphens removed. */
function collectIsbns(
  identifiers: RawIndustryIdentifier[] | undefined,
  type: string,
): string[] {
  if (!Array.isArray(identifiers)) {
    return [];
  }
  const isbns = identifiers
    .filter(
      (entry): entry is { identifier: string } =>
        typeof entry?.identifier === "string" && entry.type === type,
    )
    .map((entry) => entry.identifier.replace(/[^0-9Xx]/g, "").toUpperCase())
    .filter((value) => value !== "");
  return [...new Set(isbns)];
}

/** Upgrades Google's `http://` image links to https. */
function httpsUrl(value: string | undefined | null): string | null {
  if (typeof value !== "string" || value.trim() === "") {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.startsWith("http://") ? `https://${trimmed.slice(7)}` : trimmed;
}

/** Turns one raw volume into a strict `GoogleBook`. Throws without id/title. */
export function normalizeVolume(raw: RawVolume): GoogleBook {
  const googleId = typeof raw.id === "string" ? raw.id.trim() : "";
  if (googleId === "") {
    throw new GoogleNormalizeError("Google volume has no id");
  }

  const info = raw.volumeInfo ?? {};
  const title = typeof info.title === "string" ? info.title.trim() : "";
  if (title === "") {
    throw new GoogleNormalizeError(`Google volume ${googleId} has no title`);
  }

  const publishedDate =
    typeof info.publishedDate === "string" && info.publishedDate.trim() !== ""
      ? info.publishedDate.trim()
      : null;

  const pageCount =
    typeof info.pageCount === "number" &&
    Number.isFinite(info.pageCount) &&
    info.pageCount > 0
      ? Math.trunc(info.pageCount)
      : null;

  const thumbnailUrl = httpsUrl(info.imageLinks?.thumbnail);
  const smallThumbnailUrl = httpsUrl(info.imageLinks?.smallThumbnail);

  return {
    googleId,
    title,
    subtitle:
      typeof info.subtitle === "string" && info.subtitle.trim() !== ""
        ? info.subtitle.trim()
        : null,
    authors: collectStrings(info.authors),
    publisher:
      typeof info.publisher === "string" && info.publisher.trim() !== ""
        ? info.publisher.trim()
        : null,
    publishedDate,
    publishYear: parseYear(publishedDate),
    description: stripHtml(info.description),
    pageCount,
    categories: collectStrings(info.categories),
    language:
      typeof info.language === "string" && info.language.trim() !== ""
        ? info.language.trim()
        : null,
    isbn10: collectIsbns(info.industryIdentifiers, "ISBN_10"),
    isbn13: collectIsbns(info.industryIdentifiers, "ISBN_13"),
    thumbnailUrl,
    smallThumbnailUrl,
    textSnippet: stripHtml(raw.searchInfo?.textSnippet),
    url: `https://books.google.com/books?id=${googleId}`,
  };
}

/** Normalizes a list payload, skipping unusable entries. */
export function normalizeVolumeList(raw: {
  totalItems?: number;
  items?: RawVolume[];
}): GoogleBook[] {
  const items = Array.isArray(raw?.items) ? raw.items : [];
  const books: GoogleBook[] = [];
  for (const item of items) {
    try {
      books.push(normalizeVolume(item));
    } catch {
      // Title-less or id-less entries are unusable but not fatal.
    }
  }
  return books;
}
