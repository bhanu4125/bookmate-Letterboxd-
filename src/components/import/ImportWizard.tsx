"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { ApiRequestError, postJson } from "@/lib/api/client";
import {
  autoMapCsvColumns,
  parseCsv,
  type ColumnMapping,
} from "@/lib/services/csvParser";
import {
  detectImportSource,
  mapCustomCsvRows,
} from "@/lib/services/importers/custom";
import { mapGoodreadsRows } from "@/lib/services/importers/goodreads";
import { mapStoryGraphRows } from "@/lib/services/importers/storygraph";
import type {
  ImportSourceKind,
  NormalizedImportRow,
} from "@/lib/services/importers/types";
import { ColumnMapper } from "./ColumnMapper";
import { CsvDropzone, type CsvFileSummary } from "./CsvDropzone";
import {
  ImportProgressTracker,
  type ImportRunSummary,
} from "./ImportProgressTracker";

export interface ImportWizardProps {
  username: string;
}

/**
 * Multi-step library import wizard (`/import`): upload CSV → map columns →
 * dry-run preview → commit into diary & watchlist.
 */
export function ImportWizard({ username }: ImportWizardProps) {
  const [file, setFile] = useState<CsvFileSummary | null>(null);
  const [source, setSource] = useState<ImportSourceKind>("goodreads");
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [summary, setSummary] = useState<ImportRunSummary | null>(null);
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();

  const parsed = useMemo(() => {
    if (!file) return null;
    return parseCsv(file.text);
  }, [file]);

  function handleSelectFile(next: CsvFileSummary | null) {
    setFile(next);
    setSummary(null);
    if (!next) {
      setMapping({});
      return;
    }
    const table = parseCsv(next.text);
    setSource(detectImportSource(table.headers));
    setMapping(autoMapCsvColumns(table.headers));
  }

  const normalizedRows: NormalizedImportRow[] = useMemo(() => {
    if (!parsed) return [];
    if (source === "goodreads") return mapGoodreadsRows(parsed.rows);
    if (source === "storygraph") return mapStoryGraphRows(parsed.rows);
    return mapCustomCsvRows(parsed.rows, mapping);
  }, [parsed, source, mapping]);

  async function runImport(mode: "dry-run" | "commit") {
    if (normalizedRows.length === 0 || busy) return;
    setBusy(true);
    try {
      const result = await postJson<ImportRunSummary>("/api/import", {
        mode,
        rows: normalizedRows.slice(0, 2000),
      });
      setSummary(result);
      toast({
        message:
          mode === "dry-run"
            ? `Dry-run checked ${result.totalRows} books`
            : `Imported ${result.importedLogs} logs and ${result.importedWatchlist} watchlist books`,
        tone: "success",
      });
    } catch (err) {
      toast({
        message:
          err instanceof ApiRequestError ? err.message : "Import request failed.",
        tone: "error",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-6 space-y-6">
      <section className="space-y-4 rounded border border-hairline bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-ink">
            1. Upload CSV Export
          </h2>
          <div className="flex gap-1.5" role="group" aria-label="Import format">
            {(["goodreads", "storygraph", "custom"] as const).map((kind) => (
              <button
                key={kind}
                type="button"
                aria-pressed={source === kind}
                onClick={() => setSource(kind)}
                className={`micro-label rounded border px-2.5 py-1 capitalize transition-colors ${
                  source === kind
                    ? "border-accent-green text-accent-green"
                    : "border-hairline text-ink-muted hover:text-ink"
                }`}
              >
                {kind}
              </button>
            ))}
          </div>
        </div>

        <CsvDropzone selectedFile={file} onSelect={handleSelectFile} />
      </section>

      {parsed && source === "custom" ? (
        <section className="space-y-3 rounded border border-hairline bg-surface p-6">
          <h2 className="font-display text-lg font-semibold text-ink">
            2. Map Columns
          </h2>
          <ColumnMapper
            headers={parsed.headers}
            sampleRow={parsed.rows[0] ?? null}
            mapping={mapping}
            onChange={setMapping}
          />
        </section>
      ) : null}

      {normalizedRows.length > 0 ? (
        <section className="space-y-4 rounded border border-hairline bg-surface p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-ink">
                Ready to Import ({normalizedRows.length} books)
              </h2>
              <p className="text-xs text-ink-muted">
                Run a dry-run first to preview matches, or commit directly to your diary.
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={busy}
                onClick={() => void runImport("dry-run")}
              >
                {busy ? "Working..." : "Preview dry-run"}
              </Button>
              <Button
                type="button"
                disabled={busy}
                onClick={() => void runImport("commit")}
              >
                {busy ? "Importing..." : "Commit import"}
              </Button>
            </div>
          </div>
        </section>
      ) : null}

      {summary ? (
        <div className="space-y-3">
          <ImportProgressTracker summary={summary} />
          {summary.mode === "commit" ? (
            <div className="flex gap-4 text-xs">
              <Link
                href={`/${username}/diary`}
                className="micro-label text-accent-green hover:underline"
              >
                Open your diary →
              </Link>
              <Link
                href={`/${username}/watchlist`}
                className="micro-label text-accent-blue hover:underline"
              >
                Open watchlist →
              </Link>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
