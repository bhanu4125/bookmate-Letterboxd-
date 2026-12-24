import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  CsvDropzone,
  MAX_CSV_BYTES,
  formatFileSize,
  validateCsvFileMeta,
} from "@/components/import/CsvDropzone";

describe("CsvDropzone", () => {
  it("validates csv extensions, non-empty payloads, and 5 MB limit", () => {
    expect(
      validateCsvFileMeta({ name: "goodreads.csv", size: 1024, type: "text/csv" }),
    ).toBeNull();
    expect(validateCsvFileMeta({ name: "empty.csv", size: 0 })).toMatch(/empty/);
    expect(
      validateCsvFileMeta({ name: "huge.csv", size: MAX_CSV_BYTES + 1 }),
    ).toMatch(/5 MB/);
    expect(
      validateCsvFileMeta({ name: "notes.txt", size: 500, type: "text/plain" }),
    ).toMatch(/\.csv/);
    expect(formatFileSize(1536)).toBe("1.5 KB");
  });

  it("renders empty and selected-file states", () => {
    const emptyHtml = renderToStaticMarkup(
      <CsvDropzone selectedFile={null} onSelect={() => undefined} />,
    );
    expect(emptyHtml).toContain("Drop your library export CSV here");

    const selectedHtml = renderToStaticMarkup(
      <CsvDropzone
        selectedFile={{
          name: "export.csv",
          size: 2048,
          text: "Title\nDune",
          rowEstimate: 1,
        }}
        onSelect={() => undefined}
      />,
    );
    expect(selectedHtml).toContain("export.csv");
    expect(selectedHtml).toContain("~1 row");
  });
});
