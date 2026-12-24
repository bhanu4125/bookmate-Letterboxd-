import type { ImportShelfTarget, NormalizedImportRow } from "./types";

/** Rounds StoryGraph quarter-star ratings onto Bookmate's half-star grid. */
export function roundStoryGraphRating(raw: string | undefined): number | null {
  if (!raw) return null;
  const value = Number(raw.trim());
  if (!Number.isFinite(value) || value <= 0) return null;
  const snapped = Math.round(value * 2) / 2;
  return Math.min(5, Math.max(0.5, snapped));
}

function parseStoryGraphDate(raw: string | undefined): string | null {
  if (!raw) return null;
  const firstSegment = raw.split(",")[0]?.trim() ?? "";
  // StoryGraph may use `YYYY/MM/DD`, `YYYY-MM-DD`, or `YYYY/MM/DD-YYYY/MM/DD`.
  const datePart = firstSegment.includes("-") && firstSegment.includes("/")
    ? (firstSegment.split("-").pop()?.trim() ?? firstSegment)
    : firstSegment;
  const match = datePart.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (!match) return null;
  const [, y, m, d] = match;
  if (!y || !m || !d) return null;
  return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
}

function mapStoryGraphShelf(raw: string | undefined): ImportShelfTarget {
  const status = (raw ?? "").trim().toLowerCase();
  if (status === "to-read") return "to-read";
  if (status === "currently-reading") return "currently-reading";
  return "read";
}

function splitIsbnUid(raw: string | undefined): {
  isbn13: string | null;
  isbn10: string | null;
} {
  const cleaned = (raw ?? "").replace(/[^0-9Xx]/g, "").toUpperCase();
  if (cleaned.length === 13) return { isbn13: cleaned, isbn10: null };
  if (cleaned.length === 10) return { isbn13: null, isbn10: cleaned };
  return { isbn13: null, isbn10: null };
}

function mergeTags(moods: string | undefined, tags: string | undefined): string[] {
  const combined = `${moods ?? ""},${tags ?? ""}`;
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of combined.split(",")) {
    const cleaned = part.trim().toLowerCase().replace(/\s+/g, "-");
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    out.push(cleaned.slice(0, 32));
    if (out.length >= 12) break;
  }
  return out;
}

/** Maps parsed StoryGraph CSV records into normalized Bookmate import rows. */
export function mapStoryGraphRows(
  rows: readonly Record<string, string>[],
): NormalizedImportRow[] {
  const mapped: NormalizedImportRow[] = [];

  for (let idx = 0; idx < rows.length; idx += 1) {
    const row = rows[idx] ?? {};
    const title = (row["Title"] ?? "").trim();
    if (!title) continue;

    const authors = (row["Authors"] ?? "")
      .split(",")
      .map((a) => a.trim())
      .filter(Boolean);

    const { isbn13, isbn10 } = splitIsbnUid(row["ISBN/UID"]);
    const spoilerRaw = (row["Contains Spoilers"] ?? "").trim().toLowerCase();
    const readCount = Number(row["Read Count"] ?? "1");

    mapped.push({
      rowNumber: idx + 2,
      source: "storygraph",
      title,
      authors,
      isbn13,
      isbn10,
      rating: roundStoryGraphRating(row["Star Rating"]),
      readDate:
        parseStoryGraphDate(row["Last Date Read"]) ??
        parseStoryGraphDate(row["Dates Read"]),
      shelf: mapStoryGraphShelf(row["Read Status"]),
      tags: mergeTags(row["Moods"], row["Tags"]),
      review: (row["Review"] ?? "").trim(),
      containsSpoiler: spoilerRaw === "yes" || spoilerRaw === "true",
      isRewatch: Number.isFinite(readCount) && readCount > 1,
    });
  }

  return mapped;
}
