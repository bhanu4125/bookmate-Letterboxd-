import { describe, expect, it } from "vitest";

import { getSeriesProgress } from "@/lib/services/seriesService";

describe("seriesService", () => {
  it("orders volumes and computes reader completion percentage", () => {
    const res = getSeriesProgress("middle-earth", new Set(["OL27482W"]));
    expect(res.series?.title).toBe("Middle-earth Legendarium");
    expect(res.volumes.map((v) => v.volumeNumber)).toEqual([0, 1]);
    expect(res.readCount).toBe(1);
    expect(res.completionPercent).toBe(50);

    expect(getSeriesProgress("missing-series").series).toBeNull();
  });
});
