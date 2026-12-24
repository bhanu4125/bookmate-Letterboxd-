import type { ColumnMapping } from "@/lib/services/csvParser";
import { cleanGoodreadsIsbn, parseGoodreadsDate } from "./goodreads";
import { roundStoryGraphRating } from "./storygraph";
import type { ImportSourceKind, NormalizedImportRow } from "./types";

/** Detects whether parsed CSV headers came from Goodreads, StoryGraph, or custom CSV. */
export function detectImportSource(headers: readonly string[]): ImportSourceKind {
  const set = new Set(headers.map((h) => h.trim().toLowerCase()));
  if (set.has("exclusive shelf") && set.has("my rating")) {
    return "goodreads";
  }
  if (set.has("read status") && set.has("star rating")) {
    return "storygraph";
  }
  return "custom";
}

/** Maps custom CSV rows using an explicit user-verified ColumnMapping. */
export function mapCustomCsvRows(
  rows: readonly Record<string, string>[],
  mapping: ColumnMapping,
): NormalizedImportRow[] {
  const byField = new Map<string, string>();
  for (const [header, target] of Object.entries(mapping)) {
    if (target !== "ignore" && !byField.has(target)) {
      byField.set(target, header);
    }
  }

  const mapped: NormalizedImportRow[] = [];
  for (let idx = 0; idx < rows.length; idx += 1) {
    const row = rows[idx] ?? {};
    const titleCol = byField.get("title");
    const title = titleCol ? (row[titleCol] ?? "").trim() : "";
    if (!title) continue;

    const authorCol = byField.get("author");
    const authors = authorCol
      ? (row[authorCol] ?? "")
          .split(",")
          .map((a) => a.trim())
          .filter(Boolean)
      : [];

    const isbn13Col = byField.get("isbn13");
    const isbnCol = byField.get("isbn");
    const ratingCol = byField.get("rating");
    const dateCol = byField.get("dateRead");
    const shelfCol = byField.get("shelf");
    const reviewCol = byField.get("review");
    const tagsCol = byField.get("tags");

    const rawShelf = shelfCol ? (row[shelfCol] ?? "").trim().toLowerCase() : "read";
    const shelf =
      rawShelf === "to-read" || rawShelf === "watchlist" || rawShelf === "tbr"
        ? "to-read"
        : rawShelf === "currently-reading"
          ? "currently-reading"
          : "read";

    const tags = tagsCol
      ? (row[tagsCol] ?? "")
          .split(",")
          .map((t) => t.trim().toLowerCase().replace(/\s+/g, "-"))
          .filter(Boolean)
          .slice(0, 12)
      : [];

    mapped.push({
      rowNumber: idx + 2,
      source: "custom",
      title,
      authors,
      isbn13: isbn13Col ? cleanGoodreadsIsbn(row[isbn13Col]) : null,
      isbn10: isbnCol ? cleanGoodreadsIsbn(row[isbnCol]) : null,
      rating: ratingCol ? roundStoryGraphRating(row[ratingCol]) : null,
      readDate: dateCol ? parseGoodreadsDate(row[dateCol]) : null,
      shelf,
      tags,
      review: reviewCol ? (row[reviewCol] ?? "").trim() : "",
      containsSpoiler: false,
      isRewatch: false,
    });
  }

  return mapped;
}
