import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { RatingStars } from "@/components/book/RatingStars";
import {
  clampRating,
  formatAverageRating,
  isValidRating,
  roundToHalfStar,
  starFillStates,
  starString,
} from "@/lib/utils/rating";

describe("rating math", () => {
  it("clamps into the 0–5 range and neutralizes bad input", () => {
    expect(clampRating(-2)).toBe(0);
    expect(clampRating(7)).toBe(5);
    expect(clampRating(3.2)).toBe(3.2);
    expect(clampRating(null)).toBe(0);
    expect(clampRating(undefined)).toBe(0);
    expect(clampRating(Number.NaN)).toBe(0);
  });

  it("rounds to the nearest half star", () => {
    expect(roundToHalfStar(4.24)).toBe(4);
    expect(roundToHalfStar(4.25)).toBe(4.5);
    expect(roundToHalfStar(4.74)).toBe(4.5);
    expect(roundToHalfStar(4.76)).toBe(5);
    expect(roundToHalfStar(0)).toBe(0);
    expect(roundToHalfStar(9)).toBe(5);
  });

  it("derives per-star fill states", () => {
    expect(starFillStates(5)).toEqual([1, 1, 1, 1, 1]);
    expect(starFillStates(3.5)).toEqual([1, 1, 1, 0.5, 0]);
    expect(starFillStates(0.5)).toEqual([0.5, 0, 0, 0, 0]);
    expect(starFillStates(0)).toEqual([0, 0, 0, 0, 0]);
    expect(starFillStates(null)).toEqual([0, 0, 0, 0, 0]);
  });

  it("formats compact star strings and averages", () => {
    expect(starString(4.5)).toBe("★★★★½");
    expect(starString(0)).toBe("☆☆☆☆☆");
    expect(starString(3)).toBe("★★★☆☆");
    expect(formatAverageRating(4.26)).toBe("4.3");
    expect(formatAverageRating(5)).toBe("5.0");
    expect(formatAverageRating(null)).toBe("—");
  });

  it("validates half-star steps", () => {
    expect(isValidRating(0.5)).toBe(true);
    expect(isValidRating(4.5)).toBe(true);
    expect(isValidRating(5)).toBe(true);
    expect(isValidRating(0)).toBe(false);
    expect(isValidRating(4.25)).toBe(false);
    expect(isValidRating(5.5)).toBe(false);
    expect(isValidRating("4")).toBe(false);
  });
});

describe("RatingStars rendering", () => {
  it("renders a labelled display row for a value", () => {
    const html = renderToStaticMarkup(<RatingStars value={3.5} readOnly />);

    expect(html).toContain('aria-label="Rating: 3.5 out of 5 stars"');
    // Five base glyphs + clipped fills for the three full and one half star.
    expect(html.match(/★/g)).toHaveLength(9);
    expect(html).not.toContain("<button");
  });

  it("renders ten radio halves in interactive mode", () => {
    const html = renderToStaticMarkup(
      <RatingStars value={4} onChange={vi.fn()} label="Your rating" />,
    );

    expect(html).toContain('aria-label="Your rating"');
    expect(html).toContain('role="radiogroup"');
    for (const text of ["0.5 stars", "1.0 stars", "2.5 stars", "5.0 stars"]) {
      expect(html).toContain(`aria-label="${text}"`);
    }
    expect(html.match(/<button/g)).toHaveLength(10);
    expect(html).toContain('aria-checked="true"');
  });

  it("treats readOnly as display even with an onChange handler", () => {
    const html = renderToStaticMarkup(
      <RatingStars value={2} onChange={vi.fn()} readOnly />,
    );

    expect(html).not.toContain("<button");
  });

  it("shows an unrated display for null", () => {
    const html = renderToStaticMarkup(<RatingStars value={null} readOnly />);

    expect(html).toContain("0.0 out of 5 stars");
  });
});
