import { renderToStaticMarkup } from "react-dom/server";
import { Types } from "mongoose";
import { describe, expect, it, vi } from "vitest";

import {
  CloneListModal,
  defaultCloneTitle,
  validateCloneDraft,
} from "@/components/list/CloneListModal";
import {
  addEntry,
  cloneList,
  createInMemoryReadingListStore,
  createList,
  getListBySlug,
} from "@/lib/services/listService";
import { createListSchema, listEntryInputSchema } from "@/lib/validators/lists";

const OWNER = { id: new Types.ObjectId().toString(), username: "bhanu4125" };
const CLONER = { id: new Types.ObjectId().toString(), username: "reader2" };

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
  const source = await createList(
    OWNER,
    createListSchema.parse({ title: "Best Fantasy", description: "Essential." }),
    store,
  );
  await addEntry(OWNER.id, source.slug, entry("OL1W", "First", "Note one."), store);
  await addEntry(OWNER.id, source.slug, entry("OL2W", "Second"), store);
  return { store, sourceSlug: source.slug, sourceId: source.id };
}

describe("clone helpers", () => {
  it("defaults and validates the clone title", () => {
    expect(defaultCloneTitle("Best Fantasy")).toBe("Clone of Best Fantasy");
    expect(defaultCloneTitle("x".repeat(250))).toHaveLength(200);
    expect(validateCloneDraft({ title: "  " })).toMatch(/title/i);
    expect(validateCloneDraft({ title: "x".repeat(201) })).toMatch(/too long/i);
    expect(validateCloneDraft({ title: "Fine" })).toBeNull();
  });
});

describe("cloneList service", () => {
  it("deep-copies entries/notes, records lineage, bumps source clones", async () => {
    const { store, sourceSlug, sourceId } = await setup();
    const clone = await cloneList(CLONER, sourceSlug, {}, store);
    expect(clone.ownerUsername).toBe("reader2");
    expect(clone.title).toBe("Clone of Best Fantasy");
    expect(clone.slug).toBe("clone-of-best-fantasy");
    expect(clone.sourceListId).toBe(sourceId);
    expect(clone.entries.map((e) => e.workId)).toEqual(["OL1W", "OL2W"]);
    expect(clone.entries[0]?.note).toBe("Note one.");
    expect(clone.likesCount).toBe(0);

    const source = await getListBySlug(sourceSlug, OWNER.id, store);
    expect(source.clonesCount).toBe(1);
  });

  it("honours custom title/visibility and de-collides repeat clones", async () => {
    const { store, sourceSlug } = await setup();
    const first = await cloneList(CLONER, sourceSlug, { title: "My Fantasy", visibility: "private" }, store);
    expect(first.slug).toBe("my-fantasy");
    expect(first.visibility).toBe("private");
    const second = await cloneList(CLONER, sourceSlug, { title: "My Fantasy" }, store);
    expect(second.slug).toBe("my-fantasy-2");
  });

  it("deep copy is independent (editing clone notes leaves source intact)", async () => {
    const { store, sourceSlug } = await setup();
    const clone = await cloneList(CLONER, sourceSlug, {}, store);
    const { updateEntryNote } = await import("@/lib/services/listService");
    await updateEntryNote(CLONER.id, clone.slug, "OL1W", "Changed.", store);
    const source = await getListBySlug(sourceSlug, OWNER.id, store);
    expect(source.entries[0]?.note).toBe("Note one.");
  });

  it("refuses private sources for non-owners and unknown slugs", async () => {
    const store = createInMemoryReadingListStore();
    const priv = await createList(
      OWNER,
      createListSchema.parse({ title: "Secret", visibility: "private" }),
      store,
    );
    await expect(cloneList(CLONER, priv.slug, {}, store)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    const ownClone = await cloneList(OWNER, priv.slug, {}, store);
    expect(ownClone.visibility).toBe("private");
    await expect(cloneList(CLONER, "nope", {}, store)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
});

describe("CloneListModal", () => {
  it("renders source summary and clone form", () => {
    const html = renderToStaticMarkup(
      <CloneListModal
        open
        onClose={vi.fn()}
        source={{ title: "Best Fantasy", slug: "best-fantasy", ownerUsername: "bhanu4125", entryCount: 2, likesCount: 42 }}
      />,
    );
    expect(html).toContain("Clone this list");
    expect(html).toContain("Best Fantasy");
    expect(html).toContain("Clone of Best Fantasy");
    expect(html).toContain("2 books");
    expect(html).toContain("Clone list");
    expect(html).toContain("Private");
  });

  it("renders nothing when closed", () => {
    const html = renderToStaticMarkup(
      <CloneListModal
        open={false}
        onClose={vi.fn()}
        source={{ title: "Best Fantasy", slug: "best-fantasy", ownerUsername: "bhanu4125", entryCount: 2, likesCount: 42 }}
      />,
    );
    expect(html).not.toContain("Clone this list");
  });
});
