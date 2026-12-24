"use client";

import type {
  ColumnMapping,
  ImportTargetField,
} from "@/lib/services/csvParser";

const TARGET_OPTIONS: { value: ImportTargetField; label: string }[] = [
  { value: "ignore", label: "Skip column" },
  { value: "title", label: "Book title" },
  { value: "author", label: "Author" },
  { value: "isbn13", label: "ISBN-13" },
  { value: "isbn", label: "ISBN / UID" },
  { value: "rating", label: "Rating" },
  { value: "dateRead", label: "Date read" },
  { value: "shelf", label: "Shelf / status" },
  { value: "review", label: "Review text" },
  { value: "tags", label: "Tags / shelves" },
];

export interface ColumnMapperProps {
  headers: readonly string[];
  sampleRow: Readonly<Record<string, string>> | null;
  mapping: ColumnMapping;
  onChange: (next: ColumnMapping) => void;
}

/**
 * Interactive CSV header-to-field mapper with live sample row values.
 */
export function ColumnMapper({
  headers,
  sampleRow,
  mapping,
  onChange,
}: ColumnMapperProps) {
  return (
    <div className="overflow-x-auto rounded border border-hairline bg-surface">
      <table className="w-full text-left text-xs">
        <thead className="border-b border-hairline bg-canvas text-ink-faint">
          <tr>
            <th className="micro-label px-3 py-2">CSV Header</th>
            <th className="micro-label px-3 py-2">Sample Value</th>
            <th className="micro-label px-3 py-2">Bookmate Field</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-hairline">
          {headers.map((header) => (
            <tr key={header}>
              <td className="px-3 py-2 font-medium text-ink">{header}</td>
              <td className="max-w-[14rem] truncate px-3 py-2 text-ink-muted">
                {sampleRow?.[header] || "—"}
              </td>
              <td className="px-3 py-2">
                <select
                  aria-label={`Map column ${header}`}
                  value={mapping[header] ?? "ignore"}
                  onChange={(e) =>
                    onChange({
                      ...mapping,
                      [header]: e.target.value as ImportTargetField,
                    })
                  }
                  className="rounded border border-hairline bg-canvas px-2 py-1 text-xs text-ink focus:border-accent-blue focus:outline-none"
                >
                  {TARGET_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
