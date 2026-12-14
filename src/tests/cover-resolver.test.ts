import { describe, expect, it } from "vitest";

import {
  coverForBook,
  resolveCover,
} from "@/lib/books/coverResolver";
import {
  FALLBACK_PALETTES,
  fallbackCoverSpec,
  hashString,
  wrapTitle,
} from "@/lib/books/fallbackCover";
import {
  coverUrlByIsbn,
  normalizeGoogleThumbnail,
} from "@/lib/utils/coverUrl";

describe("coverUrlByIsbn", () => {
  it("builds ISBN cover URLs and strips hyphens", () => {
    expect(coverUrlByIsbn("978-0-261-10221-7", "L")).toBe(
      "https://covers.openlibrary.org/b/isbn/9780261102217-L.jpg",
    );
  });

  it("rejects unusable ISBNs", () => {
    expect(coverUrlByIsbn(null)).toBeNull();
    expect(coverUrlByIsbn(undefined)).toBeNull();
    expect(coverUrlByIsbn("123")).toBeNull();
    expect(coverUrlByIsbn("")).toBeNull();
  });
});

describe("normalizeGoogleThumbnail", () => {
  it("upgrades http to https and sets zoom", () => {
    const url = normalizeGoogleThumbnail(
      "http://books.google.com/books/content?id=abc&printsec=frontcover&img=1&zoom=5&edge=curl",
      1,
    );

    expect(url).toContain("https://books.google.com/");
    expect(url).toContain("zoom=1");
    expect(url).toContain("id=abc");
  });

  it("upgrades non-Google hosts without adding a zoom parameter", () => {
    expect(
      normalizeGoogleThumbnail(
        "http://covers.openlibrary.org/b/id/14627509-L.jpg",
      ),
    ).toBe("https://covers.openlibrary.org/b/id/14627509-L.jpg");
  });

  it("rejects malformed and non-http(s) input", () => {
    expect(normalizeGoogleThumbnail(null)).toBeNull();
    expect(normalizeGoogleThumbnail("")).toBeNull();
    expect(normalizeGoogleThumbnail("not a url")).toBeNull();
    expect(normalizeGoogleThumbnail("ftp://example.com/x.jpg")).toBeNull();
  });
});

describe("resolveCover priority", () => {
  it("prefers the Google thumbnail over everything else", () => {
    const resolved = resolveCover({
      thumbnailUrl: "http://books.google.com/books/content?id=abc&zoom=5",
      isbn13: ["9780261102217"],
      coverIds: [14627509],
    });

    expect(resolved.source).toBe("google");
    expect(resolved.url).toContain("https://books.google.com/");
    expect(resolved.url).toContain("zoom=1");
  });

  it("falls back to the ISBN cover, then the cover-id cover", () => {
    const byIsbn = resolveCover({ isbn13: ["9780261102217"], coverIds: [1] }, "L");
    expect(byIsbn).toEqual({
      url: "https://covers.openlibrary.org/b/isbn/9780261102217-L.jpg",
      source: "openlibrary-isbn",
    });

    const byId = resolveCover({ coverIds: [14627509] });
    expect(byId).toEqual({
      url: "https://covers.openlibrary.org/b/id/14627509-M.jpg",
      source: "openlibrary-id",
    });
  });

  it("returns nulls when no source has artwork", () => {
    expect(resolveCover({})).toEqual({ url: null, source: null });
    expect(resolveCover({ coverIds: [], isbn13: [] })).toEqual({
      url: null,
      source: null,
    });
  });

  it("resolves unified-book-shaped records", () => {
    const resolved = coverForBook({
      coverIds: [14627509],
      googleThumbnailUrl: null,
      coverImageUrl: null,
      isbn13: [],
      isbn10: [],
    });

    expect(resolved.url).toBe(
      "https://covers.openlibrary.org/b/id/14627509-M.jpg",
    );
  });
});

describe("fallback cover generation", () => {
  it("wraps titles to poster-width lines", () => {
    expect(wrapTitle("The Hobbit")).toEqual(["The Hobbit"]);
    expect(wrapTitle("Harry Potter and the Sorcerer's Stone")).toEqual([
      "Harry Potter",
      "and the",
      "Sorcerer's",
      "Stone",
    ]);
    expect(wrapTitle("")).toEqual(["Untitled"]);
  });

  it("hard-splits words longer than a line", () => {
    const lines = wrapTitle("Supercalifragilistic", 8);

    expect(lines.every((line) => line.length <= 8)).toBe(true);
    expect(lines.join("")).toBe("Supercalifragilistic");
  });

  it("is deterministic per title + author", () => {
    const first = fallbackCoverSpec("Dune", "Frank Herbert");
    const second = fallbackCoverSpec("Dune", "Frank Herbert");

    expect(first).toEqual(second);
    expect(first.palette).toBe(
      FALLBACK_PALETTES[hashString("Dune|Frank Herbert") % FALLBACK_PALETTES.length],
    );
    expect(first.author).toBe("Frank Herbert");
    expect(first.titleLines).toEqual(["Dune"]);
  });

  it("varies palettes across the catalog", () => {
    const indices = new Set(
      [
        "Dune",
        "1984",
        "The Hobbit",
        "Pride and Prejudice",
        "Jane Eyre",
        "Moby-Dick",
        "Educated",
        "Beloved",
      ].map((title) => fallbackCoverSpec(title, null).paletteIndex),
    );

    expect(indices.size).toBeGreaterThan(1);
    for (const palette of FALLBACK_PALETTES) {
      expect(palette.background).toMatch(/^#[0-9A-F]{6}$/);
      expect(palette.accent).toMatch(/^#[0-9A-F]{6}$/);
    }
  });

  it("handles missing author and blank titles", () => {
    const spec = fallbackCoverSpec("   ", undefined);

    expect(spec.title).toBe("Untitled");
    expect(spec.author).toBeNull();
  });
});
