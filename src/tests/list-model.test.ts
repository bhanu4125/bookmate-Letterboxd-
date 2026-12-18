import { Types } from "mongoose";
import { describe, expect, it } from "vitest";

import { ReadingList, toPublicReadingList } from "@/lib/db/models/readingList";
import {
  addEntry,
  createInMemoryReadingListStore,
  createList,
  deleteList,
  getListBySlug,
  listCompletion,
  removeEntry,
  reorderEntries,
  uniqueSlug,
  updateEntryNote,
  updateList,
} from "@/lib/services/listService";
import { slugifyTitle } from "@/lib/utils/slug";
import { createListSchema, listEntryInputSchema } from "@/lib/validators/lists";

const OWNER = { id: new Types.ObjectId().toString(), username: "bhanu4125" };
const OTHER_ID = new Types.ObjectId().toString();

function entry(workId = "OL27482W", title = "The Hobbit") {
  return listEntryInputSchema.parse({
    workId,
    title,
    authors: ["J.R.R. Tolkien"],
    coverId: 42,
    coverImageUrl: null,
    firstPublishYear: 1937,
    note: "",
  });
}

function makeDoc(overrides: Record<string, unknown> = {}) {
  return new ReadingList({
    ownerId: OWNER.id,
    ownerUsername: "Bhanu4125",
    title: "  Best Fantasy  ",
    slug: "best-fantasy",
    entries: [
      { workId: "OL27482W", title: "The Hobbit", authors: ["J.R.R. Tolkien"] },
      { workId: "OL27482W", title: "Duplicate Hobbit" },
      { workId: "OL45804W", title: "1984", note: "Essential." },
    ],
    ...overrides,
  }) as InstanceType<typeof ReadingList> & { validate(): Promise<void> };
}

describe("slugifyTitle", () => {
  it("kebab-cases, folds accents, expands &, and falls back", () => {
    expect(slugifyTitle("Best Fantasy Books!")).toBe("best-fantasy-books");
    expect(slugifyTitle("Café Münchën")).toBe("cafe-munchen");
    expect(slugifyTitle("Salt & Pepper")).toBe("salt-and-pepper");
    expect(slugifyTitle("!!!")).toBe("list");
    expect(slugifyTitle("  --Dune--  ")).toBe("dune");
  });
});

describe("reading list schema", () => {
  it("is strict/timestamped, trims, and dedupes entries on validate", async () => {
    const doc = makeDoc();
    expect(ReadingList.schema.get("strict")).toBe(true);
    await doc.validate();
    expect(doc.title).toBe("Best Fantasy");
    expect(doc.ownerUsername).toBe("bhanu4125");
    expect(doc.entries).toHaveLength(2);
    expect(doc.entryCount).toBe(2);
    expect(doc.listUrl).toBe("/list/best-fantasy");
    const pub = toPublicReadingList(doc);
    expect(pub.entries[1]?.note).toBe("Essential.");
    expect(pub).not.toHaveProperty("_id");
  });

  it("requires a kebab slug and valid entry work ids", async () => {
    await expect(makeDoc({ slug: "Not A Slug!" }).validate()).rejects.toThrow(/slug/i);
    await expect(
      makeDoc({ entries: [{ workId: "bad", title: "X" }] }).validate(),
    ).rejects.toThrow(/work id/i);
  });

  it("registers slug uniqueness and browse indexes", () => {
    expect(ReadingList.schema.path("slug")?.options.unique).toBe(true);
    const keys = ReadingList.schema.indexes().map(([f]) => Object.keys(f));
    expect(keys).toEqual(
      expect.arrayContaining([
        ["ownerId", "updatedAt"],
        ["visibility", "likesCount", "updatedAt"],
      ]),
    );
  });
});

describe("reading list service", () => {
  it("creates lists with derived, de-collided slugs", async () => {
    const store = createInMemoryReadingListStore();
    const first = await createList(OWNER, createListSchema.parse({ title: "Dune Reads" }), store);
    const second = await createList(OWNER, createListSchema.parse({ title: "Dune Reads" }), store);
    expect(first.slug).toBe("dune-reads");
    expect(second.slug).toBe("dune-reads-2");
    expect(first.listUrl).toBe("/list/dune-reads");
    expect(await uniqueSlug("dune-reads", store)).toBe("dune-reads-3");
  });

  it("honours explicit slugs and rejects empty titles", async () => {
    const store = createInMemoryReadingListStore();
    const list = await createList(
      OWNER,
      createListSchema.parse({ title: "Whatever", slug: "my-shelf" }),
      store,
    );
    expect(list.slug).toBe("my-shelf");
    await expect(
      createList(OWNER, { title: "   " } as never, store),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("appends entries, rejecting duplicates with 409", async () => {
    const store = createInMemoryReadingListStore();
    const list = await createList(OWNER, createListSchema.parse({ title: "Shelf" }), store);
    const withOne = await addEntry(OWNER.id, list.slug, entry(), store);
    expect(withOne.entries).toHaveLength(1);
    await expect(addEntry(OWNER.id, list.slug, entry(), store)).rejects.toMatchObject({
      code: "CONFLICT",
    });
    const withTwo = await addEntry(OWNER.id, list.slug, entry("OL45804W", "1984"), store);
    expect(withTwo.entries.map((e) => e.workId)).toEqual(["OL27482W", "OL45804W"]);
  });

  it("reorders only by full permutation", async () => {
    const store = createInMemoryReadingListStore();
    const list = await createList(OWNER, createListSchema.parse({ title: "Shelf" }), store);
    await addEntry(OWNER.id, list.slug, entry(), store);
    await addEntry(OWNER.id, list.slug, entry("OL45804W", "1984"), store);

    await expect(
      reorderEntries(OWNER.id, list.slug, ["OL45804W"], store),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    const reordered = await reorderEntries(
      OWNER.id,
      list.slug,
      ["OL45804W", "OL27482W"],
      store,
    );
    expect(reordered.entries.map((e) => e.workId)).toEqual(["OL45804W", "OL27482W"]);
  });

  it("enforces ownership on mutate/delete and updates notes", async () => {
    const store = createInMemoryReadingListStore();
    const list = await createList(OWNER, createListSchema.parse({ title: "Shelf" }), store);
    await addEntry(OWNER.id, list.slug, entry(), store);

    await expect(
      addEntry(OTHER_ID, list.slug, entry("OL45804W", "1984"), store),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(deleteList(OTHER_ID, list.slug, store)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });

    const noted = await updateEntryNote(OWNER.id, list.slug, "OL27482W", "Comfort classic.", store);
    expect(noted.entries[0]?.note).toBe("Comfort classic.");

    const removed = await removeEntry(OWNER.id, list.slug, "OL27482W", store);
    expect(removed.entries).toHaveLength(0);
    await expect(
      removeEntry(OWNER.id, list.slug, "OL27482W", store),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    await deleteList(OWNER.id, list.slug, store);
    await expect(getListBySlug(list.slug, OWNER.id, store)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("hides private lists from non-owners but not the owner", async () => {
    const store = createInMemoryReadingListStore();
    const list = await createList(
      OWNER,
      createListSchema.parse({ title: "Secret Shelf", visibility: "private" }),
      store,
    );
    await expect(getListBySlug(list.slug, null, store)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(getListBySlug(list.slug, OTHER_ID, store)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    const own = await getListBySlug(list.slug, OWNER.id, store);
    expect(own.slug).toBe(list.slug);
  });

  it("renames without changing the slug", async () => {
    const store = createInMemoryReadingListStore();
    const list = await createList(OWNER, createListSchema.parse({ title: "Old Name" }), store);
    const updated = await updateList(OWNER.id, list.slug, { title: "New Name" }, store);
    expect(updated.title).toBe("New Name");
    expect(updated.slug).toBe("old-name");
  });

  it("computes completion percentages", async () => {
    const store = createInMemoryReadingListStore();
    const list = await createList(OWNER, createListSchema.parse({ title: "Shelf" }), store);
    await addEntry(OWNER.id, list.slug, entry(), store);
    const two = await addEntry(OWNER.id, list.slug, entry("OL45804W", "1984"), store);
    expect(listCompletion(two, new Set(["OL27482W"]))).toEqual({ read: 1, total: 2, percent: 50 });
    expect(listCompletion(two, [])).toEqual({ read: 0, total: 2, percent: 0 });
    expect(listCompletion({ entries: [] }, ["OL1W"])).toEqual({ read: 0, total: 0, percent: 0 });
    const three = await addEntry(OWNER.id, list.slug, entry("OL123W", "Third"), store);
    expect(listCompletion(three, ["OL27482W"]).percent).toBe(33.3);
  });
});
