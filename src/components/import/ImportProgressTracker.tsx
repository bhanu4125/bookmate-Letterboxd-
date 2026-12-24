export interface ImportRunSummary {
  mode: "dry-run" | "commit";
  totalRows: number;
  matched: number;
  importedLogs: number;
  importedWatchlist: number;
  skipped: number;
  errors: { rowNumber: number; title: string; reason: string }[];
}

export interface ImportProgressTrackerProps {
  summary: ImportRunSummary;
}

/**
 * Displays dry-run or committed CSV import counts, progress bar, and errors.
 */
export function ImportProgressTracker({ summary }: ImportProgressTrackerProps) {
  const processed =
    summary.importedLogs +
    summary.importedWatchlist +
    summary.skipped +
    summary.errors.length;
  const pct =
    summary.totalRows > 0
      ? Math.min(100, Math.round((processed / summary.totalRows) * 100))
      : 100;

  return (
    <section
      aria-labelledby="import-progress-heading"
      className="space-y-4 rounded border border-hairline bg-surface p-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="import-progress-heading"
          className="font-display text-lg font-semibold text-ink"
        >
          {summary.mode === "dry-run" ? "Dry-Run Preview" : "Import Complete"}
        </h2>
        <span className="micro-label tabular-nums text-accent-green">
          {summary.matched} / {summary.totalRows} matched ({pct}%)
        </span>
      </div>

      <div className="h-2 w-full overflow-hidden rounded-full bg-canvas">
        <div
          className="h-full rounded-full bg-accent-green transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded border border-hairline bg-canvas p-3">
          <dt className="micro-label text-ink-faint">Diary logs</dt>
          <dd className="font-display text-xl font-semibold tabular-nums text-accent-green">
            {summary.importedLogs}
          </dd>
        </div>
        <div className="rounded border border-hairline bg-canvas p-3">
          <dt className="micro-label text-ink-faint">Watchlist</dt>
          <dd className="font-display text-xl font-semibold tabular-nums text-accent-blue">
            {summary.importedWatchlist}
          </dd>
        </div>
        <div className="rounded border border-hairline bg-canvas p-3">
          <dt className="micro-label text-ink-faint">Skipped</dt>
          <dd className="font-display text-xl font-semibold tabular-nums text-ink-muted">
            {summary.skipped}
          </dd>
        </div>
        <div className="rounded border border-hairline bg-canvas p-3">
          <dt className="micro-label text-ink-faint">Unmatched</dt>
          <dd className="font-display text-xl font-semibold tabular-nums text-accent-orange">
            {summary.errors.length}
          </dd>
        </div>
      </dl>

      {summary.errors.length > 0 ? (
        <div className="rounded border border-hairline bg-canvas p-3">
          <p className="micro-label text-accent-orange">
            Diagnostics ({summary.errors.length})
          </p>
          <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto text-xs text-ink-muted">
            {summary.errors.slice(0, 20).map((err) => (
              <li key={`${err.rowNumber}-${err.title}`}>
                Row {err.rowNumber} ({err.title}): {err.reason}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
