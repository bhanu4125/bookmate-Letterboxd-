import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  BookDetailSkeleton,
  FriendsRatingsSkeleton,
  HistogramSkeleton,
  PosterGridSkeleton,
} from "@/components/book/BookSkeletons";

function occurrences(html: string, needle: string): number {
  return html.split(needle).length - 1;
}

describe("PosterGridSkeleton", () => {
  it("renders the requested number of poster placeholders", () => {
    const html = renderToStaticMarkup(<PosterGridSkeleton count={4} />);

    expect(occurrences(html, "aspect-[2/3]")).toBe(4);
    expect(html).toContain('aria-label="Loading books"');
    expect(html).toContain("grid-cols-2");
  });

  it("defaults to ten posters and clamps bad counts", () => {
    expect(
      occurrences(renderToStaticMarkup(<PosterGridSkeleton />), "aspect-[2/3]"),
    ).toBe(10);
    expect(
      occurrences(
        renderToStaticMarkup(<PosterGridSkeleton count={0} />),
        "aspect-[2/3]",
      ),
    ).toBe(1);
  });
});

describe("BookDetailSkeleton", () => {
  it("mirrors the hero + two-column detail layout", () => {
    const html = renderToStaticMarkup(<BookDetailSkeleton />);

    expect(html).toContain('aria-label="Loading book"');
    expect(html).toContain('aria-busy="true"');
    // Hero poster + shimmering text lines.
    expect(occurrences(html, "aspect-[2/3]")).toBe(1);
    expect(occurrences(html, "animate-pulse")).toBeGreaterThan(10);
  });
});

describe("HistogramSkeleton", () => {
  it("renders ten bars of varying heights", () => {
    const html = renderToStaticMarkup(<HistogramSkeleton />);

    expect(html).toContain('aria-label="Loading ratings"');
    expect(occurrences(html, "rounded-t-sm")).toBe(10);
    expect(html).toContain("height:100%");
  });
});

describe("FriendsRatingsSkeleton", () => {
  it("renders avatar + line rows", () => {
    const html = renderToStaticMarkup(<FriendsRatingsSkeleton rows={2} />);

    expect(html).toContain('aria-label="Loading friends ratings"');
    expect(occurrences(html, "rounded-full")).toBe(2);
  });
});
