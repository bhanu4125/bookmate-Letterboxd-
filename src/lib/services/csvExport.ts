import type { PublicReadingLog } from "@/lib/db/models/readingLog";
import type { PublicReview } from "@/lib/db/models/review";

/**
 * RFC-4180 CSV exporter for reading diary logs and linked reviews.
 *
 * Neutralizes spreadsheet formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`)
 * by prefixing a leading apostrophe before quoting.
 */

const CSV_HEADERS = [
  "WorkId",
  "Title",
  "Authors",
  "Year",
  "Rating",
  "Liked",
  "ReadDate",
  "Reread",
  "Tags",
  "Review",
  "Spoiler",
] as const;

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

/** Escapes a single CSV cell per RFC-4180 and neutralizes spreadsheet formulas. */
export function escapeCsvCell(raw: string | number | boolean | null | undefined): string {
  if (raw === null || raw === undefined) return "";
  let value = String(raw);
  if (FORMULA_PREFIX.test(value)) {
    value = `'${value}`;
  }
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/** Serializes a member's logs and reviews into a UTF-8 CSV string with CRLF rows. */
export function buildReadingLogsCsv(
  logs: readonly PublicReadingLog[],
  reviews: readonly PublicReview[] = [],
): string {
  const reviewByLogId = new Map<string, PublicReview>();
  for (const review of reviews) {
    reviewByLogId.set(review.logId, review);
  }

  const rows: string[] = [CSV_HEADERS.join(",")];
  for (const log of logs) {
    const review = reviewByLogId.get(log.id);
    const cells = [
      escapeCsvCell(log.workId),
      escapeCsvCell(log.title),
      escapeCsvCell(log.authors.join("; ")),
      escapeCsvCell(log.firstPublishYear),
      escapeCsvCell(log.rating),
      escapeCsvCell(log.liked ? "yes" : "no"),
      escapeCsvCell(log.readDate.slice(0, 10)),
      escapeCsvCell(log.isRewatch ? "yes" : "no"),
      escapeCsvCell(log.tags.join("; ")),
      escapeCsvCell(review?.body ?? ""),
      escapeCsvCell(review?.containsSpoiler ? "yes" : "no"),
    ];
    rows.push(cells.join(","));
  }

  return `${rows.join("\r\n")}\r\n`;
}
