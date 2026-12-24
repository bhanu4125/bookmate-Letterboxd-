import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { EditorialCollectionsBanner } from "@/components/list/EditorialCollectionsBanner";
import {
  getEditorialCollectionBySlug,
  getEditorialCollections,
} from "@/lib/catalog/editorialCollections";

describe("editorialCollections", () => {
  it("resolves all curated collection books from SEED_CATALOG", () => {
    const collections = getEditorialCollections();
    expect(collections).toHaveLength(3);
    for (const col of collections) {
      expect(col.books.length).toBeGreaterThanOrEqual(3);
    }

    const scifi = getEditorialCollectionBySlug("essential-sci-fi");
    expect(scifi?.title).toBe("Essential Science Fiction");
    expect(getEditorialCollectionBySlug("nonexistent")).toBeNull();
  });

  it("renders EditorialCollectionsBanner", () => {
    const html = renderToStaticMarkup(
      <EditorialCollectionsBanner collections={getEditorialCollections()} />,
    );
    expect(html).toContain("Editorial Collections");
    expect(html).toContain("Essential Science Fiction");
    expect(html).toContain("Dune");
  });
});
