import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  FAVORITE_SLOTS,
  FourFavorites,
  favoriteCoverUrl,
  favoriteSlots,
  favoritesCompletion,
  normalizeFavorites,
} from "@/components/social/FourFavorites";
import type { FavoriteBook } from "@/lib/db/models/user";

function fav(n: number, coverId: number | null = n * 100): FavoriteBook {
  return { workId: `OL${n}W`, title: `Book ${n}`, author: "An Author", coverId };
}

describe("favorite helpers", () => {
  it("normalizes to at most four in order", () => {
    expect(normalizeFavorites([fav(1), fav(2), fav(3), fav(4), fav(5)]).map((f) => f.workId)).toEqual([
      "OL1W",
      "OL2W",
      "OL3W",
      "OL4W",
    ]);
    expect(FAVORITE_SLOTS).toBe(4);
  });

  it("pads display slots to exactly four", () => {
    const slots = favoriteSlots([fav(1)]);
    expect(slots).toHaveLength(4);
    expect(slots[0]?.title).toBe("Book 1");
    expect(slots.slice(1)).toEqual([null, null, null]);
    expect(favoriteSlots([fav(1), fav(2), fav(3), fav(4)]).every((s) => s !== null)).toBe(true);
  });

  it("reports completion", () => {
    expect(favoritesCompletion([])).toEqual({ filled: 0, total: 4, percent: 0 });
    expect(favoritesCompletion([fav(1), fav(2)])).toEqual({ filled: 2, total: 4, percent: 50 });
    expect(favoritesCompletion([fav(1), fav(2), fav(3), fav(4), fav(5)])).toEqual({
      filled: 4,
      total: 4,
      percent: 100,
    });
  });

  it("resolves cover urls from OL cover ids", () => {
    expect(favoriteCoverUrl(fav(1, 42))).toBe("https://covers.openlibrary.org/b/id/42-L.jpg");
    expect(favoriteCoverUrl(fav(1, null))).toBeNull();
  });
});

describe("FourFavorites", () => {
  it("renders filled posters plus dashed empty slots for visitors", () => {
    const html = renderToStaticMarkup(
      <FourFavorites favorites={[fav(1), fav(2)]} username="bhanu4125" />,
    );
    expect(html).toContain("Four Favorites");
    expect(html).toContain("(2/4)");
    expect(html).toContain("Book 1");
    expect(html).toContain("/book/OL1W");
    expect(html).toContain("border-dashed");
    expect(html).not.toContain("Pin a book");
  });

  it("prompts owners to pin into empty slots", () => {
    const html = renderToStaticMarkup(
      <FourFavorites favorites={[fav(1)]} isOwner username="bhanu4125" />,
    );
    expect(html).toContain("Pin a book");
    expect(html).toContain("/settings");
  });

  it("renders a full quartet without placeholders or prompts", () => {
    const html = renderToStaticMarkup(
      <FourFavorites favorites={[fav(1), fav(2), fav(3), fav(4)]} isOwner />,
    );
    expect(html).toContain("(4/4)");
    expect(html).toContain("Book 4");
    expect(html).not.toContain("border-dashed");
    expect(html).not.toContain("Pin a book");
  });
});
