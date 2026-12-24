import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ColumnMapper } from "@/components/import/ColumnMapper";
import { autoMapCsvColumns, parseCsv } from "@/lib/services/csvParser";

describe("csvParser & ColumnMapper", () => {
  it("parses quoted commas, escaped quotes, newlines, and BOM cleanly", () => {
    const raw =
      '\uFEFFTitle,Author,My Review\r\n"Dune, Messiah","Frank ""The"" Herbert","Line 1\nLine 2"\r\n';
    const parsed = parseCsv(raw);
    expect(parsed.warnings).toEqual([]);
    expect(parsed.headers).toEqual(["Title", "Author", "My Review"]);
    expect(parsed.rows[0]).toEqual({
      Title: "Dune, Messiah",
      Author: 'Frank "The" Herbert',
      "My Review": "Line 1\nLine 2",
    });
  });

  it("auto-maps Goodreads/StoryGraph headers and renders ColumnMapper", () => {
    const headers = ["Title", "Authors", "ISBN/UID", "Star Rating", "Unknown"];
    const mapping = autoMapCsvColumns(headers);
    expect(mapping).toEqual({
      Title: "title",
      Authors: "author",
      "ISBN/UID": "isbn",
      "Star Rating": "rating",
      Unknown: "ignore",
    });

    const html = renderToStaticMarkup(
      <ColumnMapper
        headers={headers}
        sampleRow={{ Title: "Dune", Authors: "Frank Herbert" }}
        mapping={mapping}
        onChange={() => undefined}
      />,
    );
    expect(html).toContain("Map column Title");
    expect(html).toContain("Frank Herbert");
  });
});
