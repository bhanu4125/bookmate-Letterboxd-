import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { RatingHistogram } from "@/components/book/RatingHistogram";
import {
  RATING_BUCKETS,
  barHeightsPercent,
  formatCount,
  histogramMax,
  histogramTotal,
  normalizeHistogram,
  weightedAverageFromHistogram,
} from "@/lib/utils/ratingHistogram";

describe("histogram math", () => {
  it("normalizes to exactly ten non-negative integer buckets", () => {
    expect(normalizeHistogram([1, 2, 3])).toEqual([
      1, 2, 3, 0, 0, 0, 0, 0, 0, 0,
    ]);
    expect(normalizeHistogram(null)).toHaveLength(10);
    expect(normalizeHistogram([...Array(14).keys()])).toHaveLength(10);
    expect(normalizeHistogram([-5, 2.9, Number.NaN])).toEqual([
      0, 2, 0, 0, 0, 0, 0, 0, 0, 0,
    ]);
  });

  it("totals and maxes buckets", () => {
    expect(histogramTotal([1, 2, 3])).toBe(6);
    expect(histogramMax([1, 9, 3])).toBe(9);
    expect(histogramMax([])).toBe(0);
    expect(RATING_BUCKETS).toEqual([
      0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5,
    ]);
  });

  it("computes the weighted average", () => {
    // 0.5★ ×2 + 5.0★ ×2 → (1 + 10) / 4 = 2.75
    expect(weightedAverageFromHistogram([2, 0, 0, 0, 0, 0, 0, 0, 0, 2])).toBe(
      2.75,
    );
    expect(weightedAverageFromHistogram([0, 0, 0, 0, 0, 0, 0, 0, 0, 4])).toBe(5);
    expect(weightedAverageFromHistogram([])).toBeNull();
    expect(weightedAverageFromHistogram(null)).toBeNull();
  });

  it("scales bar heights to the tallest bucket", () => {
    expect(barHeightsPercent([0, 5, 10])).toEqual([
      0, 50, 100, 0, 0, 0, 0, 0, 0, 0,
    ]);
    expect(barHeightsPercent([])).toEqual(Array(10).fill(0));
  });

  it("formats compact counts", () => {
    expect(formatCount(0)).toBe("0");
    expect(formatCount(999)).toBe("999");
    expect(formatCount(1200)).toBe("1.2k");
    expect(formatCount(10000)).toBe("10k");
    expect(formatCount(1_500_000)).toBe("1.5M");
    expect(formatCount(-4)).toBe("0");
  });
});

describe("RatingHistogram rendering", () => {
  const DISTRIBUTION = [2, 0, 0, 0, 0, 0, 0, 0, 0, 2];

  it("renders ten bars with a weighted average", () => {
    const html = renderToStaticMarkup(
      <RatingHistogram histogram={DISTRIBUTION} />,
    );

    expect(html.match(/★:/g)).toHaveLength(10);
    expect(html).toContain("2.8"); // 2.75 to one decimal
    expect(html).toContain("4 ratings");
    expect(html).toContain("0.5★");
    expect(html).toContain("5.0★");
    expect(html).toContain('aria-label="Rating distribution"');
  });

  it("prefers a stored average and count when provided", () => {
    const html = renderToStaticMarkup(
      <RatingHistogram
        histogram={DISTRIBUTION}
        averageRating={4.3}
        ratingsCount={1200}
      />,
    );

    expect(html).toContain("4.3");
    expect(html).toContain("1.2k ratings");
  });

  it("shows the empty state with a dash average", () => {
    const html = renderToStaticMarkup(<RatingHistogram histogram={[]} />);

    expect(html).toContain("No ratings yet");
    expect(html).toContain("—");
    expect(html).toContain("0 ratings");
    expect(html.match(/★:/g)).toHaveLength(10);
  });

  it("highlights the peak bucket in orange", () => {
    const html = renderToStaticMarkup(
      <RatingHistogram histogram={[0, 0, 0, 0, 0, 0, 0, 0, 3, 9]} />,
    );

    expect(html).toContain("bg-accent-orange");
    expect(html).toContain("bg-accent-green");
  });
});
