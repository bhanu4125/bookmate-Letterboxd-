/**
 * Shared normalized row shape produced by Goodreads, StoryGraph, and custom CSV mappers.
 */

export type ImportShelfTarget = "read" | "to-read" | "currently-reading";

export type ImportSourceKind = "goodreads" | "storygraph" | "custom";

export interface NormalizedImportRow {
  rowNumber: number;
  source: ImportSourceKind;
  title: string;
  authors: string[];
  isbn13: string | null;
  isbn10: string | null;
  /** Half-star rating 0.5–5.0 or null when unrated. */
  rating: number | null;
  /** ISO calendar day `yyyy-mm-dd` or null. */
  readDate: string | null;
  shelf: ImportShelfTarget;
  tags: string[];
  review: string;
  containsSpoiler: boolean;
  isRewatch: boolean;
}
