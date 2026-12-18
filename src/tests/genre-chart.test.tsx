import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  GenreBreakdownChart,
  rollupGenres,
} from "@/components/stats/GenreBreakdownChart";
import type { BucketStat } from "@/lib/services/statsService";

describe("GenreBreakdownChart", () => {
  it("rolls tail genres into Other when exceeding maxBars", () => {
    const input: BucketStat[] = Array.from({ length: 10 }, (_, idx) => ({
      key: `g${idx}`,
      label: `genre-${idx}`,
      count: 10 - idx,
      avgRating: 4.0,
    }));

    const rows = rollupGenres(input, 4);
    expect(rows).toHaveLength(5);
    expect(rows[4]?.key).toBe("__other__");
    expect(rows[4]?.count).toBe(6 + 5 + 4 + 3 + 2 + 1);
  });

  it("renders empty state and proportional genre bars", () => {
    const emptyHtml = renderToStaticMarkup(<GenreBreakdownChart genres={[]} />);
    expect(emptyHtml).toContain("Log books with genres or tags");

    const html = renderToStaticMarkup(
      <GenreBreakdownChart
        genres={[
          { key: "sci-fi", label: "sci-fi", count: 8, avgRating: 4.6 },
          { key: "fantasy", label: "fantasy", count: 2, avgRating: 4.0 },
        ]}
      />,
    );
    expect(html).toContain("sci-fi");
    expect(html).toContain("8 (80%)");
    expect(html).toContain("★ 4.6");
  });
});
