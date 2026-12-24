import type { AuthorStat } from "@/lib/services/statsService";

export interface TopAuthorsWidgetProps {
  authors: readonly AuthorStat[];
}

/**
 * Most-read and highest-rated authors widget for `/[username]/stats`.
 */
export function TopAuthorsWidget({ authors }: TopAuthorsWidgetProps) {
  return (
    <section
      aria-labelledby="top-authors-heading"
      className="rounded border border-hairline bg-surface p-5"
    >
      <h2
        id="top-authors-heading"
        className="font-display text-lg font-semibold text-ink"
      >
        Most-Read Authors
      </h2>

      {authors.length === 0 ? (
        <p className="mt-4 text-sm text-ink-muted">
          Log books to track your most-read authors.
        </p>
      ) : (
        <ol className="mt-4 divide-y divide-hairline">
          {authors.map((entry, idx) => (
            <li
              key={entry.author}
              className="flex items-baseline justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink">
                  <span className="mr-2 tabular-nums text-ink-faint">
                    {idx + 1}.
                  </span>
                  {entry.author}
                </p>
                {entry.titles.length > 0 ? (
                  <p className="truncate pl-5 text-xs text-ink-muted">
                    {entry.titles.slice(0, 3).join(" · ")}
                  </p>
                ) : null}
              </div>
              <span className="micro-label shrink-0 tabular-nums text-ink-muted">
                {entry.count} {entry.count === 1 ? "read" : "reads"}
                {entry.avgRating !== null
                  ? ` · ★ ${entry.avgRating.toFixed(1)}`
                  : ""}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
