import { describe, expect, it, vi } from "vitest";
import {
  addBookToCustomShelf,
  createCustomShelf,
  createInMemoryCustomShelfStore,
  listUserCustomShelves,
} from "@/lib/services/customShelfService";

const mockStore = createInMemoryCustomShelfStore();

vi.mock("@/lib/auth/guards", () => ({
  requireApiUser: vi.fn(async () => ({ id: "u1", username: "reader1" })),
}));

vi.mock("@/lib/services/customShelfService", async () => {
  const actual = await vi.importActual<typeof import("@/lib/services/customShelfService")>(
    "@/lib/services/customShelfService"
  );
  return {
    ...actual,
    listUserCustomShelves: (userId: string, customStore = mockStore) =>
      actual.listUserCustomShelves(userId, customStore),
    createCustomShelf: (
      userId: string,
      input: Parameters<typeof actual.createCustomShelf>[1],
      customStore = mockStore
    ) => actual.createCustomShelf(userId, input, customStore),
  };
});

import { GET, POST } from "@/app/api/shelves/route";

describe("Custom bookshelves", () => {
  it("creates shelves with slug de-collision and adds unique books", async () => {
    const store = createInMemoryCustomShelfStore();
    const first = await createCustomShelf(
      "u1",
      {
        name: "Cozy Mysteries",
        description: "Rainy weekend reads",
        isPublic: true,
        workIds: ["OL1W"],
      },
      store
    );
    expect(first.slug).toBe("cozy-mysteries");

    const second = await createCustomShelf(
      "u1",
      { name: "Cozy Mysteries", description: "", isPublic: false, workIds: [] },
      store
    );
    expect(second.slug).toBe("cozy-mysteries-2");

    const updated = await addBookToCustomShelf("u1", first.id, "OL2W", store);
    expect(updated.workIds).toEqual(["OL1W", "OL2W"]);

    const list = await listUserCustomShelves("u1", store);
    expect(list).toHaveLength(2);
  });

  it("handles GET and POST /api/shelves", async () => {
    const postRes = await POST(
      new Request("http://localhost/api/shelves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "2026 Favorites",
          description: "Best reads of the year",
          isPublic: true,
          workIds: ["OL10W"],
        }),
      })
    );
    expect(postRes.status).toBe(201);
    const postJson = await postRes.json();
    expect(postJson.data.shelf.slug).toBe("2026-favorites");

    const getRes = await GET(new Request("http://localhost/api/shelves"));
    expect(getRes.status).toBe(200);
    const getJson = await getRes.json();
    expect(getJson.data.shelves).toHaveLength(1);
  });
});
