import Link from "next/link";

import { BookPosterCard } from "@/components/book/BookPosterCard";
import type { PublicListEntry, PublicReadingList } from "@/lib/db/models/readingList";

/**
 * AnnotatedListView — the editorial reading of a list.
 *
 * Letterboxd lists can be essays: each ranked entry gets a big
 * serif numeral, the poster, and the owner's note set as a pull
 * quote. Entries without notes still render (with a muted
 * placeholder for the owner) so the argument reads end-to-end.
 * `annotationCoverage` powers the "N of M annotated" header stat.
 */

/** Entries carrying a non-empty editorial note, in list order. */
export function annotatedEntries(
  entries: readonly PublicListEntry[],
): PublicListEntry[] {
  return entries.filter((e) => e.note.trim() !== "");
}

/** How much of the list carries annotations (0–100, one decimal). */
export function annotationCoverage(
  entries: readonly PublicListEntry[],
): { annotated: number; total: number; percent: number } {
  const annotated = annotatedEntries(entries).length;
  const total = entries.length;
  const percent = total === 0 ? 0 : Math.round((annotated / total) * 1000) / 10;
  return { annotated, total, percent };
}

/** Header stat line, e.g. `8 of 12 annotated (66.7%)`. */
export function annotationStatLine(list: PublicReadingList): string {
  const { annotated, total, percent } = annotationCoverage(list.entries);
  if (total === 0) return "No entries yet";
  return `${annotated} of ${total} annotated (${percent}%)`;
}

export interface AnnotatedListViewProps {
  list: PublicReadingList;
  /** Show an owner-only ache for missing notes. */
  isOwner?: boolean;
  className?: string;
}

/** Numbered editorial rows with pull-quote notes. */
export function AnnotatedListView({
  list,
  isOwner = false,
  className = "",
}: AnnotatedListViewProps) {
  if (list.entries.length === 0) {
    return (
      <div className={`rounded border border-hairline bg-surface p-10 text-center ${className}`}>
        <p className="font-serif text-xl text-ink">This list has no books yet</p>
        <p className="mt-2 text-sm text-ink-muted">
          {isOwner
            ? "Add books — and a note on each — to make your argument."
            : "The owner hasn't annotated anything yet."}
        </p>
      </div>
    );
  }

  return (
    <ol className={`space-y-8 ${className}`} aria-label={`Annotated list: ${list.title}`}>
      {list.entries.map((entry, index) => {
        const hasNote = entry.note.trim() !== "";
        return (
          <li
            key={entry.workId}
            className="flex gap-4 border-b border-hairline pb-7 last:border-b-0 sm:gap-6"
          >
            <span
              aria-hidden="true"
              className="w-10 shrink-0 pt-1 text-right font-display text-2xl font-semibold tabular-nums text-ink-muted sm:w-14 sm:text-3xl"
            >
              {list.ranked ? `${index + 1}.` : ""}
            </span>
            <div className="w-20 shrink-0 sm:w-24">
              <BookPosterCard
                workId={entry.workId}
                title={entry.title}
                author={entry.authors[0] ?? null}
                coverUrl={entry.coverImageUrl}
                year={entry.firstPublishYear}
              />
            </div>
            <div className="min-w-0">
              <Link
                href={`/book/${entry.workId}`}
                className="font-serif text-xl leading-snug text-ink hover:text-accent-blue sm:text-2xl"
              >
                {entry.title}
              </Link>
              <p className="mt-0.5 text-sm text-ink-muted">
                {entry.authors.join(", ")}
                {entry.firstPublishYear !== null ? ` · ${entry.firstPublishYear}` : ""}
              </p>
              {hasNote ? (
                <blockquote className="mt-3 max-w-2xl border-l-2 border-accent-green pl-4">
                  <p className="font-serif text-base italic leading-relaxed text-ink-body sm:text-lg">
                    {entry.note}
                  </p>
                </blockquote>
              ) : (
                <p className="mt-3 text-sm italic text-ink-muted">
                  {isOwner ? "Add a note for this book in the list builder." : "No annotation yet."}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
