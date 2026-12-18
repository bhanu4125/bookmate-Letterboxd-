import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ReadingHeatmap } from "@/components/stats/ReadingHeatmap";
import {
  buildHeatmapGrid,
  computeReadingStreaks,
  countToIntensity,
} from "@/lib/utils/heatmap";

describe("ReadingHeatmap & heatmap utilities", () => {
  it("builds accurate leap-year and standard-year grids", () => {
    const leap = buildHeatmapGrid(2024, { "2024-02-29": 2 });
    const leapInYear = leap.weeks.flat().filter((c) => c.inYear);
    expect(leapInYear).toHaveLength(366);
    expect(leap.totalLogsInYear).toBe(2);
    expect(leap.activeDaysInYear).toBe(1);

    const standard = buildHeatmapGrid(2026, { "2026-01-01": 1 });
    expect(standard.weeks.flat().filter((c) => c.inYear)).toHaveLength(365);
  });

  it("maps counts to intensity levels and computes streaks", () => {
    expect(countToIntensity(0)).toBe(0);
    expect(countToIntensity(1)).toBe(1);
    expect(countToIntensity(2)).toBe(2);
    expect(countToIntensity(3)).toBe(3);
    expect(countToIntensity(8)).toBe(4);

    const streaks = computeReadingStreaks({
      "2026-01-01": 1,
      "2026-01-02": 2,
      "2026-01-03": 1,
      "2026-01-10": 1,
      "2026-01-11": 1,
    });
    expect(streaks.longestStreakDays).toBe(3);
    expect(streaks.currentStreakDays).toBe(2);
    expect(streaks.activeDays).toBe(5);
  });

  it("renders ReadingHeatmap markup with accessible cell labels", () => {
    const html = renderToStaticMarkup(
      <ReadingHeatmap year={2026} dailyCounts={{ "2026-04-12": 3 }} />,
    );
    expect(html).toContain("2026 Reading Calendar");
    expect(html).toContain("3 books logged on 2026-04-12");
  });
});
