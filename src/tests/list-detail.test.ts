import { Types } from "mongoose";
import { describe, expect, it } from "vitest";

import {
  completionCopy,
  getListDetailData,
  rankLabel,
} from "@/lib/services/listDetailService";
import {
  addEntry,
  createInMemoryReadingListStore,
  createList,
} from "@/lib/services/listService";
import { createInMemoryReadingLogStore, createReadingLog } from "@/lib/services/readingLogService";
import { createListSchema, listEntryInputSchema } from "@/lib/validators/lists";
import { createLogSchema } from "@/lib/validators/logs";

const OWNER = { id: new Types.ObjectId().toString(), username: "bhanu4125" };
const VIEWER = { id: new Types.ObjectId().toString(), username: "reader2" };

function entry(workId: string, title: string, note = "") {
  return listEntryInputSchema.parse({
    workId,
    title,
    authors: ["An Author"],
    coverId: null,
    coverImageUrl: null,
    firstPublishYear: 2000,
    note,
  });
}

async function setup() {
  const store = createInMemoryReadingListStore();
  const list = await createList(OWNER, createListSchema.parse({ title: "Shelf" }), store);
  await addEntry(OWNER.id, list.slug, entry("OL27482W", "The Hobbit", "Comfort classic."), store);
  await addEntry(OWNER.id, list.slug, entry("OL45804W", "1984"), store);
  await addEntry(OWNER.id, list.slug, entry("OL123W", "Third Book"), store);
  return { store, slug: list.slug };
}

describe("list detail helpers", () => {
  it("labels ranks only for ranked lists", () => {
    expect(rankLabel(0, true)).toBe("#1");
    expect(rankLabel(4, true)).toBe("#5");
    expect(rankLabel(0, false)).toBeNull();
  });

  it("writes completion copy for every state", () => {
    expect(completionCopy({ read: 0, total: 0, percent: 0 })).toBe("This list is empty");
    expect(completionCopy({ read: 0, total: 3, percent: 0 })).toMatch(/haven't read/i);
    expect(completionCopy({ read: 2, total: 3, percent: 66.7 })).toContain("You've read 2 of 3");
    expect(completionCopy({ read: 2, total: 3, percent: 66.7 })).toContain("66.7%");
  });
});

describe("getListDetailData", () => {
  it("returns the list with owner flag for the owner", async () => {
    const { store, slug } = await setup();
    const data = await getListDetailData(slug, OWNER, { store });
    expect(data.list.title).toBe("Shelf");
    expect(data.list.entries).toHaveLength(3);
    expect(data.list.entries[0]?.note).toBe("Comfort classic.");
    expect(data.isOwner).toBe(true);
    expect(data.completion).toBeNull();
  });

  it("computes viewer completion from injected read ids", async () => {
    const { store, slug } = await setup();
    const data = await getListDetailData(slug, VIEWER, {
      store,
      readWorkIds: new Set(["OL27482W", "OL45804W"]),
    });
    expect(data.isOwner).toBe(false);
    expect(data.completion).toEqual({ read: 2, total: 3, percent: 66.7 });
  });

  it("computes completion from the viewer's reading log store", async () => {
    const { store, slug } = await setup();
    const logStore = createInMemoryReadingLogStore();
    await createReadingLog(
      VIEWER,
      createLogSchema.parse({
        book: { workId: "OL27482W", title: "The Hobbit", authors: [], coverId: null, coverImageUrl: null, firstPublishYear: null },
        readDate: "2026-01-01",
        rating: 5,
        liked: true,
        tags: [],
        review: "",
        containsSpoiler: false,
        isRewatch: false,
      }),
      logStore,
    );
    const data = await getListDetailData(slug, VIEWER, { store, logStore });
    expect(data.completion).toEqual({ read: 1, total: 3, percent: 33.3 });
  });

  it("404s unknown and private slugs for non-owners", async () => {
    const { store, slug } = await setup();
    await expect(getListDetailData("nope", null, { store })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    const priv = await createList(
      OWNER,
      createListSchema.parse({ title: "Secret", visibility: "private" }),
      store,
    );
    await expect(getListDetailData(priv.slug, VIEWER, { store })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect(slug).toBeTruthy();
  });
});
