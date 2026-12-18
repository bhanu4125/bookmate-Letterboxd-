import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  user: {
    id: "64b7f0d2c2a4a1b8c3d4e5f6",
    username: "bhanu4125",
    name: "Bhanu",
    email: "bhanu@example.com",
    image: null,
  },
  signedIn: true,
  otherId: "64b7f0d2c2a4a1b8c3d4e5f7",
}));

vi.mock("@/lib/auth/guards", () => ({
  requireApiUser: async () => {
    if (!mocks.signedIn) {
      const { ApiError } = await import("@/lib/api");
      throw new ApiError("UNAUTHORIZED", "Sign in to continue");
    }
    return mocks.user;
  },
  getSessionOrNull: async () => null,
}));

vi.mock("@/lib/services/listService", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/services/listService")>();
  const store = actual.createInMemoryReadingListStore();
  type Owner = { id: string; username: string };
  return {
    ...actual,
    createList: (owner: Owner, input: Parameters<typeof actual.createList>[1]) =>
      actual.createList(owner, input, store),
    listPublicLists: (limit?: number) => actual.listPublicLists(limit ?? 60, store),
    getListBySlug: (slug: string, viewerId?: string | null) =>
      actual.getListBySlug(slug, viewerId ?? null, store),
    updateList: (ownerId: string, slug: string, input: Parameters<typeof actual.updateList>[2]) =>
      actual.updateList(ownerId, slug, input, store),
    deleteList: (ownerId: string, slug: string) => actual.deleteList(ownerId, slug, store),
    addEntry: (ownerId: string, slug: string, input: Parameters<typeof actual.addEntry>[2]) =>
      actual.addEntry(ownerId, slug, input, store),
    removeEntry: (ownerId: string, slug: string, workId: string) =>
      actual.removeEntry(ownerId, slug, workId, store),
    reorderEntries: (ownerId: string, slug: string, ids: readonly string[]) =>
      actual.reorderEntries(ownerId, slug, ids, store),
    updateEntryNote: (ownerId: string, slug: string, workId: string, note: string) =>
      actual.updateEntryNote(ownerId, slug, workId, note, store),
  };
});

import { GET as listLists, POST as createListRoute } from "@/app/api/lists/route";
import { DELETE as deleteListRoute, GET as getListRoute, PATCH as patchListRoute } from "@/app/api/lists/[slug]/route";
import { POST as addEntryRoute } from "@/app/api/lists/[slug]/entries/route";
import { PUT as reorderRoute } from "@/app/api/lists/[slug]/entries/order/route";
import { DELETE as removeEntryRoute, PATCH as patchNoteRoute } from "@/app/api/lists/[slug]/entries/[workId]/route";

function req(path: string, body?: unknown, method = "POST"): Request {
  return new Request(`https://bookmate.example${path}`, {
    method,
    headers: { "content-type": "application/json" },
    ...(body !== undefined
      ? { body: typeof body === "string" ? body : JSON.stringify(body) }
      : {}),
  });
}

function entryBody(workId: string, title: string) {
  return {
    entry: {
      workId,
      title,
      authors: ["An Author"],
      coverId: null,
      coverImageUrl: null,
      firstPublishYear: 2000,
      note: "",
    },
  };
}

describe("lists API", () => {
  beforeEach(() => {
    mocks.signedIn = true;
  });

  it("creates a list, adds entries, reorders, notes and removes", async () => {
    const created = await createListRoute(req("/api/lists", { title: "API Shelf", description: "via test" }));
    expect(created.status).toBe(201);
    const createdBody = (await created.json()) as { data: { slug: string } };
    const slug = createdBody.data.slug;
    expect(slug).toBe("api-shelf");

    const got = await getListRoute(req(`/api/lists/${slug}`, undefined, "GET"), { params: { slug } });
    expect(got.status).toBe(200);

    await addEntryRoute(req(`/api/lists/${slug}/entries`, entryBody("OL1W", "First")), { params: { slug } });
    await addEntryRoute(req(`/api/lists/${slug}/entries`, entryBody("OL2W", "Second")), { params: { slug } });

    const dup = await addEntryRoute(req(`/api/lists/${slug}/entries`, entryBody("OL1W", "First")), { params: { slug } });
    expect(dup.status).toBe(409);

    const reordered = await reorderRoute(
      req(`/api/lists/${slug}/entries/order`, { workIds: ["OL2W", "OL1W"] }, "PUT"),
      { params: { slug } },
    );
    expect(reordered.status).toBe(200);
    const reorderedBody = (await reordered.json()) as { data: { entries: { workId: string }[] } };
    expect(reorderedBody.data.entries.map((e) => e.workId)).toEqual(["OL2W", "OL1W"]);

    const noted = await patchNoteRoute(
      req(`/api/lists/${slug}/entries/OL1W`, { note: "Loved it." }, "PATCH"),
      { params: { slug, workId: "OL1W" } },
    );
    expect(noted.status).toBe(200);

    const removed = await removeEntryRoute(
      req(`/api/lists/${slug}/entries/OL1W`, undefined, "DELETE"),
      { params: { slug, workId: "OL1W" } },
    );
    expect(removed.status).toBe(200);
    const removedBody = (await removed.json()) as { data: { entries: unknown[] } };
    expect(removedBody.data.entries).toHaveLength(1);
  });

  it("lists public lists and patches/deletes owned lists", async () => {
    const created = await createListRoute(req("/api/lists", { title: "Second Shelf" }));
    const body = (await created.json()) as { data: { slug: string } };
    const slug = body.data.slug;

    const listed = await listLists(req("/api/lists", undefined, "GET"));
    expect(listed.status).toBe(200);
    const listedBody = (await listed.json()) as { data: { lists: { slug: string }[] } };
    expect(listedBody.data.lists.some((l) => l.slug === slug)).toBe(true);

    const patched = await patchListRoute(
      req(`/api/lists/${slug}`, { title: "Renamed Shelf" }, "PATCH"),
      { params: { slug } },
    );
    expect(patched.status).toBe(200);

    const deleted = await deleteListRoute(req(`/api/lists/${slug}`, undefined, "DELETE"), { params: { slug } });
    expect(deleted.status).toBe(204);

    const gone = await getListRoute(req(`/api/lists/${slug}`, undefined, "GET"), { params: { slug } });
    expect(gone.status).toBe(404);
  });

  it("requires sign-in for writes and validates bodies", async () => {
    mocks.signedIn = false;
    const anon = await createListRoute(req("/api/lists", { title: "Nope" }));
    expect(anon.status).toBe(401);

    mocks.signedIn = true;
    const bad = await createListRoute(req("/api/lists", { title: "" }));
    expect(bad.status).toBe(400);
    const malformed = await createListRoute(req("/api/lists", "{bad"));
    expect(malformed.status).toBe(400);
  });
});
