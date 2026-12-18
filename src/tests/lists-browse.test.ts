import { Types } from "mongoose";
import { describe, expect, it } from "vitest";

import type { PublicReadingList } from "@/lib/db/models/readingList";
import {
  createInMemoryReadingListStore,
  createList,
} from "@/lib/services/listService";
import {
  curatedLists,
  getListsPageData,
  listsSortLinks,
  parseListsSort,
  sortLists,
} from "@/lib/services/listsBrowseService";
import { createListSchema } from "@/lib/validators/lists";

function fixture(partial: Partial<PublicReadingList> & { id: string }): PublicReadingList {
  return {
    ownerId: "user-1",
    ownerUsername: "bhanu4125",
    title: partial.id,
    slug: partial.id.toLowerCase().replace(/\s+/g, "-"),
    description: "",
    visibility: "public",
    entries: [],
    tags: [],
    likesCount: 0,
    clonesCount: 0,
    sourceListId: null,
    ranked: true,
    entryCount: 0,
    listUrl: `/list/${partial.id.toLowerCase()}`,
    profileUrl: "/bhanu4125",
    createdAt: "2026-01-01T12:00:00.000Z",
    updatedAt: "2026-01-01T12:00:00.000Z",
    ...partial,
  };
}

const LISTS: PublicReadingList[] = [
  fixture({ id: "Alpha", likesCount: 3, clonesCount: 9, updatedAt: "2026-01-03T12:00:00.000Z", entryCount: 5 }),
  fixture({ id: "Beta", likesCount: 30, clonesCount: 1, updatedAt: "2026-01-02T12:00:00.000Z", entryCount: 5 }),
  fixture({ id: "Gamma", likesCount: 30, clonesCount: 4, updatedAt: "2026-01-04T12:00:00.000Z", entryCount: 2 }),
];

describe("lists browse helpers", () => {
  it("parses sort params with a popularity default", () => {
    expect(parseListsSort(undefined)).toBe("popular");
    expect(parseListsSort("recent")).toBe("recent");
    expect(parseListsSort(["title"])).toBe("title");
    expect(parseListsSort("bogus")).toBe("popular");
  });

  it("sorts by popularity, recency, title, and clones", () => {
    expect(sortLists(LISTS, "popular").map((l) => l.title)).toEqual(["Gamma", "Beta", "Alpha"]);
    expect(sortLists(LISTS, "recent").map((l) => l.title)).toEqual(["Gamma", "Alpha", "Beta"]);
    expect(sortLists(LISTS, "title").map((l) => l.title)).toEqual(["Alpha", "Beta", "Gamma"]);
    expect(sortLists(LISTS, "cloned").map((l) => l.title)).toEqual(["Alpha", "Gamma", "Beta"]);
    // Non-mutating.
    expect(LISTS[0]?.title).toBe("Alpha");
  });

  it("builds sort links with the active tab marked", () => {
    const links = listsSortLinks("recent");
    expect(links.find((l) => l.sort === "popular")?.href).toBe("/lists");
    expect(links.find((l) => l.sort === "recent")).toMatchObject({ active: true, label: "Recent" });
    expect(links).toHaveLength(4);
  });

  it("curates liked, well-filled lists only", () => {
    expect(curatedLists(LISTS).map((l) => l.title)).toEqual(["Beta"]);
  });
});

describe("getListsPageData", () => {
  it("returns sorted public lists from the store", async () => {
    const store = createInMemoryReadingListStore();
    const owner = { id: new Types.ObjectId().toString(), username: "bhanu4125" };
    await createList(owner, createListSchema.parse({ title: "One" }), store);
    await createList(owner, createListSchema.parse({ title: "Two", visibility: "private" }), store);

    const data = await getListsPageData("title", store);
    expect(data.total).toBe(1);
    expect(data.lists[0]?.title).toBe("One");
    expect(data.sort).toBe("title");
  });
});
