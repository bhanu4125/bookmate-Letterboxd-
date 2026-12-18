import { renderToStaticMarkup } from "react-dom/server";
import { Types } from "mongoose";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => undefined, refresh: () => undefined }),
}));

import { ListEditorClient, searchHitToEntryInput } from "@/components/list/ListEditorClient";
import type { UnifiedSearchHit } from "@/lib/books/types";
import type { PublicReadingList } from "@/lib/db/models/readingList";
import {
  createInMemoryLikeStore,
  toggleListLike,
} from "@/lib/services/likeService";
import {
  addEntry,
  createInMemoryReadingListStore,
  createList,
} from "@/lib/services/listService";
import {
  createUserListsLookup,
  getUserListsPageData,
  parseUserListsTab,
} from "@/lib/services/userListsService";
import { createListSchema, listEntryInputSchema } from "@/lib/validators/lists";

const OWNER = { id: new Types.ObjectId().toString(), username: "bhanu4125" };
const FAN = { id: new Types.ObjectId().toString(), username: "fanreader" };

function entry(workId: string, title: string) {
  return listEntryInputSchema.parse({
    workId,
    title,
    authors: ["An Author"],
    coverId: null,
    coverImageUrl: null,
    firstPublishYear: 2000,
    note: "",
  });
}

async function setup() {
  const listStore = createInMemoryReadingListStore();
  const likeStore = createInMemoryLikeStore();
  const pub = await createList(OWNER, createListSchema.parse({ title: "Public Shelf" }), listStore);
  await addEntry(OWNER.id, pub.slug, entry("OL1W", "First"), listStore);
  const priv = await createList(
    OWNER,
    createListSchema.parse({ title: "Secret Shelf", visibility: "private" }),
    listStore,
  );
  // Fan likes both lists via the polymorphic like store.
  await likeStore.insert({
    userId: FAN.id,
    username: FAN.username,
    targetType: "list",
    targetId: pub.id,
    targetAuthorId: OWNER.id,
  });
  await likeStore.insert({
    userId: FAN.id,
    username: FAN.username,
    targetType: "list",
    targetId: priv.id,
    targetAuthorId: OWNER.id,
  });
  const lookup = createUserListsLookup({
    bhanu4125: OWNER.id,
    fanreader: FAN.id,
  });
  return { listStore, likeStore, lookup, pubSlug: pub.slug, privSlug: priv.slug };
}

describe("parseUserListsTab", () => {
  it("defaults to created and accepts liked", () => {
    expect(parseUserListsTab(undefined)).toBe("created");
    expect(parseUserListsTab("liked")).toBe("liked");
    expect(parseUserListsTab(["liked"])).toBe("liked");
    expect(parseUserListsTab("bogus")).toBe("created");
  });
});

describe("getUserListsPageData", () => {
  it("shows private lists only on the owner's own page", async () => {
    const { listStore, likeStore, lookup } = await setup();

    const self = await getUserListsPageData("bhanu4125", OWNER, { listStore, likeStore, userLookup: lookup });
    expect(self.userFound).toBe(true);
    expect(self.isSelf).toBe(true);
    expect(self.created.map((l) => l.title)).toEqual(expect.arrayContaining(["Public Shelf", "Secret Shelf"]));

    const visitor = await getUserListsPageData("bhanu4125", FAN, { listStore, likeStore, userLookup: lookup });
    expect(visitor.isSelf).toBe(false);
    expect(visitor.created.map((l) => l.title)).toEqual(["Public Shelf"]);
  });

  it("resolves liked lists, hiding private ones from other viewers", async () => {
    const { listStore, likeStore, lookup } = await setup();
    const fanPage = await getUserListsPageData("fanreader", FAN, {
      tab: "liked",
      listStore,
      likeStore,
      userLookup: lookup,
    });
    // Fan liked both, but the private one is the owner's — fan is not
    // the owner, so only the public list resolves for fan's own page
    // viewing rules (isSelf is true for fanreader, private owner is
    // bhanu4125, viewer is fan => hidden).
    expect(fanPage.liked.map((l) => l.title)).toEqual(["Public Shelf"]);
    expect(fanPage.tab).toBe("liked");
  });

  it("returns userFound=false for unknown handles", async () => {
    const { listStore, likeStore, lookup } = await setup();
    const data = await getUserListsPageData("ghostuser", null, { listStore, likeStore, userLookup: lookup });
    expect(data.userFound).toBe(false);
    expect(data.created).toEqual([]);
  });
});

const LIST: PublicReadingList = {
  id: "list-1",
  ownerId: OWNER.id,
  ownerUsername: "bhanu4125",
  title: "Shelf",
  slug: "shelf",
  description: "desc",
  visibility: "public",
  entries: [
    {
      workId: "OL1W",
      title: "First",
      authors: ["An Author"],
      coverId: null,
      coverImageUrl: null,
      firstPublishYear: 2000,
      note: "",
      addedAt: "2026-01-15T12:00:00.000Z",
    },
  ],
  tags: [],
  likesCount: 0,
  clonesCount: 0,
  sourceListId: null,
  ranked: true,
  entryCount: 1,
  listUrl: "/list/shelf",
  profileUrl: "/bhanu4125",
  createdAt: "2026-01-15T12:00:00.000Z",
  updatedAt: "2026-01-15T12:00:00.000Z",
};

function hit(partial: Partial<UnifiedSearchHit>): UnifiedSearchHit {
  return {
    workId: "OL9W",
    googleId: null,
    title: "Ninth Book",
    authors: ["Writer"],
    coverId: 42,
    thumbnailUrl: "https://covers.example/9.jpg",
    firstPublishYear: null,
    editionCount: 3,
    description: null,
    categories: [],
    ...partial,
  };
}

describe("ListEditorClient helpers", () => {
  it("maps search hits to entry snapshots and rejects Google-only hits", () => {
    expect(searchHitToEntryInput(hit({}))?.workId).toBe("OL9W");
    expect(searchHitToEntryInput(hit({}))?.coverImageUrl).toBe("https://covers.example/9.jpg");
    expect(searchHitToEntryInput(hit({ workId: null }))).toBeNull();
  });

  it("renders metadata form, add-book search and builder", () => {
    const html = renderToStaticMarkup(<ListEditorClient initialList={LIST} />);
    expect(html).toContain("List details");
    expect(html).toContain("Save details");
    expect(html).toContain("Add a book");
    expect(html).toContain("Books (1)");
    expect(html).toContain("First");
    expect(vi).toBeDefined();
  });
});

describe("toggleListLike", () => {
  it("toggles list hearts and moves the list counter", async () => {
    const likeStore = createInMemoryLikeStore();
    const listStore = createInMemoryReadingListStore([LIST]);
    const liked = await toggleListLike(FAN, LIST, likeStore, listStore);
    expect(liked.liked).toBe(true);
    expect(liked.likeCount).toBe(1);
    expect(liked.target.likesCount).toBe(1);

    const unliked = await toggleListLike(FAN, liked.target, likeStore, listStore);
    expect(unliked.liked).toBe(false);
    expect(unliked.likeCount).toBe(0);
    expect(await listStore.findById(LIST.id)).toMatchObject({ likesCount: 0 });
  });
});
