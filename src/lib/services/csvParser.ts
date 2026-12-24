/**
 * RFC-4180 CSV parser and header auto-mapping service.
 */

export type ImportTargetField =
  | "ignore"
  | "title"
  | "author"
  | "isbn13"
  | "isbn"
  | "rating"
  | "dateRead"
  | "shelf"
  | "review"
  | "tags";

export interface ParsedCsvTable {
  headers: string[];
  rows: Record<string, string>[];
  warnings: string[];
}

export type ColumnMapping = Record<string, ImportTargetField>;

/** Parses RFC-4180 CSV text into raw cell matrices. */
export function parseCsvMatrix(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i] ?? "";
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\r") {
      if (text[i + 1] === "\n") i += 1;
      row.push(cell);
      if (row.some((c) => c !== "")) rows.push(row);
      row = [];
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      if (row.some((c) => c !== "")) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }

  if (cell !== "" || row.length > 0) {
    row.push(cell);
    if (row.some((c) => c !== "")) rows.push(row);
  }

  return rows;
}

/** Parses CSV text into keyed records with row-level mismatch warnings. */
export function parseCsv(rawText: string): ParsedCsvTable {
  const matrix = parseCsvMatrix(rawText);
  if (matrix.length === 0) {
    return { headers: [], rows: [], warnings: ["CSV contains no rows"] };
  }

  const rawHeaders = matrix[0] ?? [];
  const headers = rawHeaders.map((h, idx) => h.trim() || `Column ${idx + 1}`);
  const rows: Record<string, string>[] = [];
  const warnings: string[] = [];

  for (let r = 1; r < matrix.length; r += 1) {
    const cells = matrix[r] ?? [];
    if (cells.length !== headers.length) {
      warnings.push(
        `Row ${r + 1}: expected ${headers.length} columns, got ${cells.length}`,
      );
    }
    const record: Record<string, string> = {};
    for (let c = 0; c < headers.length; c += 1) {
      const header = headers[c] ?? `Column ${c + 1}`;
      record[header] = (cells[c] ?? "").trim();
    }
    rows.push(record);
  }

  return { headers, rows, warnings };
}

const HEADER_ALIASES: [RegExp, ImportTargetField][] = [
  [/^(book\s*)?title$/i, "title"],
  [/^authors?$/i, "author"],
  [/^isbn[-\s]?13$/i, "isbn13"],
  [/^(isbn|isbn\/uid)$/i, "isbn"],
  [/^(my\s*rating|star\s*rating|rating)$/i, "rating"],
  [/^(date\s*read|last\s*date\s*read|read\s*date)$/i, "dateRead"],
  [/^(exclusive\s*shelf|read\s*status|shelf|status)$/i, "shelf"],
  [/^(my\s*review|review)$/i, "review"],
  [/^(bookshelves|tags|moods)$/i, "tags"],
];

/** Guesses canonical Bookmate fields from arbitrary CSV headers. */
export function autoMapCsvColumns(headers: readonly string[]): ColumnMapping {
  const mapping: ColumnMapping = {};
  const usedTargets = new Set<ImportTargetField>();

  for (const header of headers) {
    const cleaned = header.trim();
    let matched: ImportTargetField = "ignore";
    for (const [pattern, field] of HEADER_ALIASES) {
      if (pattern.test(cleaned) && !usedTargets.has(field)) {
        matched = field;
        usedTargets.add(field);
        break;
      }
    }
    mapping[header] = matched;
  }

  return mapping;
}
