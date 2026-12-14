import { describe, expect, it } from "vitest";

import { isGenreSlug } from "@/lib/catalog/genres";
import { STARTER_SHELF } from "@/lib/catalog/starterShelf";
import { SEED_CATALOG, seedCatalog, type SeedStore } from "@/lib/db/seedCatalog";

describe("SEED_CATALOG assembly", () => {
  it("covers every starter-shelf book exactly once", () => {
    const seedIds = SEED_CATALOG.map((book) => book.workId);
    const shelfIds = STARTER_SHELF.map((book) => book.workId);

    expect(seedIds).toEqual(shelfIds);
    expect(new Set(seedIds).size).toBe(seedIds.length);
    expect(SEED_CATALOG.length).toBeGreaterThanOrEqual(20);
  });

  it("carries valid work ids, covers, years, and genre slugs", () => {
    for (const book of SEED_CATALOG) {
      expect(book.workId).toMatch(/^OL\d+W$/);
      expect(book.title.trim().length).toBeGreaterThan(0);
      expect(book.authors).toHaveLength(1);
      expect(book.coverIds).toHaveLength(1);
      expect(book.coverIds[0]).toBeGreaterThan(0);
      expect(book.coverImageUrl).toBe(
        `https://covers.openlibrary.org/b/id/${book.coverIds[0]}-L.jpg`,
      );
      expect(book.firstPublishYear).toBeGreaterThanOrEqual(1800);
      expect(book.firstPublishYear).toBeLessThanOrEqual(2026);
      expect(book.genres.length).toBeGreaterThan(0);
      for (const genre of book.genres) {
        expect(isGenreSlug(genre)).toBe(true);
      }
      expect(book.url).toBe(`https://openlibrary.org/works/${book.workId}`);
    }
  });

  it("matches shelf titles and authors", () => {
    for (const shelfBook of STARTER_SHELF) {
      const seeded = SEED_CATALOG.find((book) => book.workId === shelfBook.workId);
      expect(seeded?.title).toBe(shelfBook.title);
      expect(seeded?.authors).toEqual([shelfBook.author]);
    }
  });
});

describe("seedCatalog", () => {
  it("upserts every record without stats fields", async () => {
    const written: Record<string, unknown>[] = [];
    const store: SeedStore = {
      async upsertBook(data) {
        written.push(data);
      },
    };

    const result = await seedCatalog(store);

    expect(result.upserted).toBe(SEED_CATALOG.length);
    expect(written).toHaveLength(SEED_CATALOG.length);
    for (const data of written) {
      expect(data).not.toHaveProperty("stats");
      expect(data.workId).toMatch(/^OL\d+W$/);
    }
  });

  it("is idempotent against a keyed store", async () => {
    const byId = new Map<string, Record<string, unknown>>();
    const store: SeedStore = {
      async upsertBook(data) {
        byId.set(String(data.workId), data);
      },
    };

    await seedCatalog(store);
    await seedCatalog(store);

    expect(byId.size).toBe(SEED_CATALOG.length);
  });

  it("propagates store failures", async () => {
    const failing: SeedStore = {
      async upsertBook() {
        throw new Error("connection refused");
      },
    };

    await expect(seedCatalog(failing)).rejects.toThrow("connection refused");
  });
});
