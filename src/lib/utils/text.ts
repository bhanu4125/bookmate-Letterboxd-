/**
 * Client-safe text helpers (no Mongoose/Node imports) shared by the
 * review model, the review editor, and review cards.
 */

/** Counts whitespace-separated words (0 for blank text). */
export function countWords(text: string): number {
  const trimmed = text.trim();
  if (trimmed === "") return 0;
  return trimmed.split(/\s+/).length;
}

/** Estimated reading time in minutes at ~200 wpm, minimum 1. */
export function readingTimeMinutes(wordCount: number): number {
  if (wordCount <= 0) return 0;
  return Math.max(1, Math.ceil(wordCount / 200));
}

/** Character-limit progress for editors: `{ count, remaining, over }`. */
export function charProgress(
  text: string,
  max: number,
): { count: number; remaining: number; over: boolean } {
  const count = text.length;
  return { count, remaining: max - count, over: count > max };
}

/** Truncates to `max` characters, preferring a word boundary. */
export function truncateAtWord(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.5 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}
