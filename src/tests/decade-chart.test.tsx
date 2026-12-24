import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { DecadeBarChart } from "@/components/stats/DecadeBarChart";
import {
  PageCountChart,
  bucketPageLengths,
} from "@/components/stats/PageCountChart";

describe("DecadeBarChart & PageCountChart", () => {
  it("highlights the peak decade and handles empty decades", () => {
    const empty = renderToStaticMarkup(<DecadeBarChart decades={[]} />);
    expect(empty).toContain("No publication years recorded");

    const html = renderToStaticMarkup(
      <DecadeBarChart
        decades={[
          { key: "1960", label: "1960s", count: 5, avgRating: 4.5 },
          { key: "1990", label: "1990s", count: 2, avgRating: 4.0 },
        ]}
      />,
    );
    expect(html).toContain("1960s: 5 books (avg ★ 4.5)");
    expect(html).toContain("bg-accent-orange");
  });

  it("buckets page lengths accurately and renders monthly pace", () => {
    const buckets = bucketPageLengths([120, 250, 399, 450, 720, -5, Number.NaN]);
    expect(buckets).toEqual([
      { label: "< 200 pp", count: 1 },
      { label: "200–399 pp", count: 2 },
      { label: "400–599 pp", count: 1 },
      { label: "600+ pp", count: 1 },
    ]);

    const paceHtml = renderToStaticMarkup(
      <PageCountChart
        monthlyCounts={[2, 0, 4, 1, 0, 0, 0, 0, 0, 0, 0, 0]}
        totalPages={2100}
        totalLogs={7}
      />,
    );
    expect(paceHtml).toContain("7 books");
    expect(paceHtml).toContain("2,100 pages");
  });
});
