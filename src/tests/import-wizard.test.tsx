import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ImportProgressTracker } from "@/components/import/ImportProgressTracker";
import {
  detectImportSource,
  mapCustomCsvRows,
} from "@/lib/services/importers/custom";

describe("ImportWizard helpers & ImportProgressTracker", () => {
  it("detects Goodreads, StoryGraph, and custom CSV headers", () => {
    expect(detectImportSource(["Title", "My Rating", "Exclusive Shelf"])).toBe(
      "goodreads",
    );
    expect(detectImportSource(["Title", "Star Rating", "Read Status"])).toBe(
      "storygraph",
    );
    expect(detectImportSource(["Name", "Writer", "Score"])).toBe("custom");
  });

  it("maps custom CSV rows using ColumnMapping", () => {
    const rows = mapCustomCsvRows(
      [
        {
          Book: "Piranesi",
          Author: "Susanna Clarke",
          Score: "4.5",
          Shelf: "tbr",
          Tags: "fantasy, mystery",
        },
      ],
      {
        Book: "title",
        Author: "author",
        Score: "rating",
        Shelf: "shelf",
        Tags: "tags",
      },
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      source: "custom",
      title: "Piranesi",
      rating: 4.5,
      shelf: "to-read",
      tags: ["fantasy", "mystery"],
    });
  });

  it("renders ImportProgressTracker dry-run summary and errors", () => {
    const html = renderToStaticMarkup(
      <ImportProgressTracker
        summary={{
          mode: "dry-run",
          totalRows: 10,
          matched: 8,
          importedLogs: 5,
          importedWatchlist: 2,
          skipped: 1,
          errors: [{ rowNumber: 4, title: "Unknown Book", reason: "No match" }],
        }}
      />,
    );
    expect(html).toContain("Dry-Run Preview");
    expect(html).toContain("8 / 10 matched");
    expect(html).toContain("Row 4 (Unknown Book): No match");
  });
});
