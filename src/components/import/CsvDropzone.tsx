"use client";

import { useRef, useState } from "react";

export const MAX_CSV_BYTES = 5 * 1024 * 1024;

export interface CsvFileSummary {
  name: string;
  size: number;
  text: string;
  rowEstimate: number;
}

export function validateCsvFileMeta(file: {
  name: string;
  size: number;
  type?: string;
}): string | null {
  if (file.size <= 0) {
    return "The selected CSV file is empty.";
  }
  if (file.size > MAX_CSV_BYTES) {
    return "CSV file must be 5 MB or smaller.";
  }
  const lowerName = file.name.toLowerCase();
  const mime = (file.type ?? "").toLowerCase();
  const looksCsv =
    lowerName.endsWith(".csv") ||
    mime === "text/csv" ||
    mime === "application/csv";
  if (!looksCsv) {
    return "Please choose a .csv file exported from Goodreads, StoryGraph, or a spreadsheet.";
  }
  return null;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export interface CsvDropzoneProps {
  selectedFile: CsvFileSummary | null;
  onSelect: (file: CsvFileSummary | null) => void;
}

/**
 * Drag-and-drop and keyboard-accessible CSV uploader for `/import`.
 */
export function CsvDropzone({ selectedFile, onSelect }: CsvDropzoneProps) {
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function processFile(file: File | undefined) {
    if (!file) return;
    const validationError = validateCsvFileMeta(file);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim() !== "");
    onSelect({
      name: file.name,
      size: file.size,
      text,
      rowEstimate: Math.max(0, lines.length - 1),
    });
  }

  return (
    <div className="space-y-3">
      <div
        role="region"
        aria-label="CSV file upload"
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void processFile(e.dataTransfer.files[0]);
        }}
        className={`flex flex-col items-center justify-center rounded border-2 border-dashed p-8 text-center transition-colors ${
          dragging
            ? "border-accent-green bg-accent-green/10"
            : "border-hairline bg-canvas hover:border-surface-hover"
        }`}
      >
        <input
          ref={inputRef}
          id="csv-dropzone-input"
          type="file"
          accept=".csv,text/csv"
          onChange={(e) => void processFile(e.target.files?.[0])}
          className="sr-only"
        />

        {selectedFile ? (
          <div className="space-y-2">
            <p className="font-display text-lg font-semibold text-ink">
              {selectedFile.name}
            </p>
            <p className="micro-label tabular-nums text-accent-green">
              {formatFileSize(selectedFile.size)} · ~{selectedFile.rowEstimate}{" "}
              {selectedFile.rowEstimate === 1 ? "row" : "rows"}
            </p>
            <div className="flex justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="micro-label text-accent-blue hover:underline"
              >
                Replace file
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelect(null);
                  setError(null);
                  if (inputRef.current) inputRef.current.value = "";
                }}
                className="micro-label text-accent-orange hover:underline"
              >
                Clear
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="font-serif text-lg text-ink">
              Drop your library export CSV here
            </p>
            <p className="text-xs text-ink-muted">
              Supports Goodreads, StoryGraph, or custom CSV files up to 5 MB.
            </p>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="micro-label mt-2 rounded border border-hairline bg-surface px-4 py-2 text-ink hover:border-accent-green hover:text-accent-green"
            >
              Choose CSV file
            </button>
          </div>
        )}
      </div>

      {error ? (
        <p role="alert" className="text-xs text-accent-orange">
          {error}
        </p>
      ) : null}
    </div>
  );
}
