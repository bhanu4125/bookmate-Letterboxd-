"use client";

import { useState } from "react";

import type { BookEdition } from "@/lib/books/openlibrary/types";
import { coverUrl } from "@/lib/utils/coverUrl";
import { FallbackCover } from "./FallbackCover";

export interface EditionSelectorProps {
  editions: readonly BookEdition[];
  /** Controlled selection; falls back to internal state when omitted. */
  selectedEditionId?: string | null;
  /** Fired when the reader picks an edition (controlled or not). */
  onSelect?: (edition: BookEdition) => void;
  /** Total editions known upstream, when more exist than are shown. */
  totalEditions?: number | null;
  className?: string;
}

/**
 * Display order for editions: newest printing first, undated last,
 * hardcovers before paperbacks before ebooks within the same year.
 */
export function sortEditionsForDisplay(
  editions: readonly BookEdition[],
): BookEdition[] {
  const formatRank = (edition: BookEdition): number => {
    const format = (edition.format ?? "").toLowerCase();
    if (format.includes("hard")) return 0;
    if (format.includes("paper")) return 1;
    if (format.includes("board")) return 2;
    if (format.includes("ebook") || format.includes("e-book")) return 3;
    if (format.includes("audio")) return 4;
    return 5;
  };

  return [...editions].sort((a, b) => {
    const yearA = a.publishYear ?? Number.NEGATIVE_INFINITY;
    const yearB = b.publishYear ?? Number.NEGATIVE_INFINITY;
    if (yearB !== yearA) return yearB - yearA;
    const rank = formatRank(a) - formatRank(b);
    if (rank !== 0) return rank;
    return a.title.localeCompare(b.title);
  });
}

/** One-line metadata summary for an edition row. */
export function formatEditionMeta(edition: BookEdition): string {
  const isbn = edition.isbn13[0] ?? edition.isbn10[0];
  return [
    edition.format,
    edition.publishYear !== null ? String(edition.publishYear) : null,
    edition.publishers[0] ?? null,
    edition.pageCount !== null ? `${edition.pageCount.toLocaleString()} pp.` : null,
    isbn !== undefined ? `ISBN ${isbn}` : null,
  ]
    .filter((bit): bit is string => bit !== null && bit !== "")
    .join(" · ");
}

/**
 * Edition picker for the book page: cover thumb, format/year/publisher
 * meta, and an emerald ring + check on the selected printing. Works
 * controlled (parent owns selection) or uncontrolled (own state).
 */
export function EditionSelector({
  editions,
  selectedEditionId,
  onSelect,
  totalEditions,
  className = "",
}: EditionSelectorProps) {
  const [internalSelection, setInternalSelection] = useState<string | null>(
    selectedEditionId ?? null,
  );
  const selected = selectedEditionId ?? internalSelection;
  const sorted = sortEditionsForDisplay(editions);

  if (sorted.length === 0) {
    return (
      <p className={`prose-body text-ink-muted ${className}`}>
        No editions recorded for this book yet.
      </p>
    );
  }

  const hiddenCount =
    totalEditions !== null && totalEditions !== undefined
      ? Math.max(0, totalEditions - sorted.length)
      : 0;

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <ul className="flex flex-col gap-2" aria-label="Editions">
        {sorted.map((edition) => {
          const isSelected = edition.editionId === selected;
          const thumb = coverUrl(edition.coverIds[0] ?? null, "S");
          const meta = formatEditionMeta(edition);

          return (
            <li key={edition.editionId}>
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  setInternalSelection(edition.editionId);
                  onSelect?.(edition);
                }}
                className={`flex w-full items-center gap-3 rounded-md border p-3 text-left transition-colors duration-fast ease-bm focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-blue ${
                  isSelected
                    ? "border-accent-green bg-surface"
                    : "border-hairline bg-surface hover:border-surface-hover hover:bg-surface-raised"
                }`}
              >
                <span className="w-10 shrink-0">
                  {thumb !== null ? (
                    <span className="relative block aspect-[2/3] w-full overflow-hidden rounded-sm ring-1 ring-white/10">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={thumb}
                        alt=""
                        loading="lazy"
                        className="absolute inset-0 h-full w-full object-cover"
                      />
                    </span>
                  ) : (
                    <FallbackCover title={edition.title} />
                  )}
                </span>

                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate font-display text-base font-medium text-ink">
                    {edition.title}
                    {edition.subtitle !== null ? (
                      <span className="italic text-ink-muted">
                        {" "}
                        — {edition.subtitle}
                      </span>
                    ) : null}
                  </span>
                  {meta !== "" ? (
                    <span className="tabular truncate font-sans text-xs text-ink-muted">
                      {meta}
                    </span>
                  ) : null}
                </span>

                {isSelected ? (
                  <span className="flex shrink-0 items-center gap-1.5">
                    <span className="micro-label text-accent-green">
                      Selected
                    </span>
                    <span
                      aria-hidden="true"
                      className="flex h-5 w-5 items-center justify-center rounded-full bg-accent-green font-sans text-[11px] font-bold text-[#14181C]"
                    >
                      ✓
                    </span>
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>

      {hiddenCount > 0 ? (
        <p className="micro-label tabular">
          Showing {sorted.length} of {totalEditions?.toLocaleString()} editions
        </p>
      ) : null}
    </div>
  );
}
