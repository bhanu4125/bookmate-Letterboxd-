import type { ImportShelfTarget, NormalizedImportRow } from "./types";

/** Strips Goodreads' `="0441172717"` Excel formula wrapper and returns clean digits/X. */
export function cleanGoodreadsIsbn(raw: string | undefined): string | null {
  if (!raw) return null;
  const unwrapped = raw.replace(/^="?/, "").replace(/"?$/, "");
  const cleaned = unwrapped.replace(/[^0-9Xx]/g, "").toUpperCase();
  if (cleaned.length === 10 || cleaned.length === 13) {
    return cleaned;
  }
  return null;
}

/** Converts Goodreads `YYYY/MM/DD` or `YYYY-MM-DD` to `yyyy-mm-dd`. */
export function parseGoodreadsDate(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const match = trimmed.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (!match) return null;
  const [, y, m, d] = match;
  if (!y || !m || !d) return null;
  return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
}

function mapGoodreadsShelf(raw: string | undefined): ImportShelfTarget {
  const normalized = (raw ?? "").trim().toLowerCase();
  if (normalized === "to-read") return "to-read";
  if (normalized === "currently-reading") return "currently-reading";
  return "read";
}

function parseGoodreadsRating(raw: string | undefined): number | null {
  if (!raw) return null;
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.min(5, Math.max(0.5, Math.round(value * 2) / 2));
}

function parseGoodreadsTags(raw: string | undefined): string[] {
  if (!raw) return [];
  const excluded = new Set(["read", "to-read", "currently-reading"]);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(",")) {
    const cleaned = part.trim().toLowerCase().replace(/\s+/g, "-");
    if (!cleaned || excluded.has(cleaned) || seen.has(cleaned)) continue;
    seen.add(cleaned);
    out.push(cleaned.slice(0, 32));
    if (out.length >= 12) break;
  }
  return out;
}

/** Maps parsed Goodreads CSV records into normalized Bookmate import rows. */
export function mapGoodreadsRows(
  rows: readonly Record<string, string>[],
): NormalizedImportRow[] {
  const mapped: NormalizedImportRow[] = [];

  for (let idx = 0; idx < rows.length; idx += 1) {
    const row = rows[idx] ?? {};
    const title = (row["Title"] ?? "").trim();
    if (!title) continue;

    const primaryAuthor = (row["Author"] ?? row["Author l-f"] ?? "").trim();
    const additionalAuthors = (row["Additional Authors"] ?? "")
      .split(",")
      .map((a) => a.trim())
      .filter(Boolean);
    const authors = primaryAuthor
      ? [primaryAuthor, ...additionalAuthors]
      : additionalAuthors;

    const readCount = Number(row["Read Count"] ?? "1");
    const shelf = mapGoodreadsShelf(row["Exclusive Shelf"]);
    const readDate =
      parseGoodreadsDate(row["Date Read"]) ??
      parseGoodreadsDate(row["Date Added"]);

    mapped.push({
      rowNumber: idx + 2,
      source: "goodreads",
      title,
      authors,
      isbn13: cleanGoodreadsIsbn(row["ISBN13"]),
      isbn10: cleanGoodreadsIsbn(row["ISBN"]),
      rating: parseGoodreadsRating(row["My Rating"]),
      readDate,
      shelf,
      tags: parseGoodreadsTags(row["Bookshelves"]),
      review: (row["My Review"] ?? "").trim(),
      containsSpoiler: false,
      isRewatch: Number.isFinite(readCount) && readCount > 1,
    });
  }

  return mapped;
}
