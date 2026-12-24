import { describe, expect, it, vi } from "vitest";
import {
  createInMemoryBlockMuteStore,
  filterBlockedAuthors,
  getHiddenAuthorIds,
  setMemberMuteOrBlock,
} from "@/lib/services/blockMuteService";

const mockStore = createInMemoryBlockMuteStore({
  alice: "u1",
  bob: "u2",
  carol: "u3",
});

vi.mock("@/lib/auth/guards", () => ({
  requireApiUser: vi.fn(async () => ({ id: "u1", username: "alice" })),
}));

vi.mock("@/lib/services/blockMuteService", async () => {
  const actual = await vi.importActual<typeof import("@/lib/services/blockMuteService")>(
    "@/lib/services/blockMuteService"
  );
  return {
    ...actual,
    setMemberMuteOrBlock: (
      actorId: string,
      targetUsername: string,
      input: Parameters<typeof actual.setMemberMuteOrBlock>[2],
      customStore = mockStore
    ) => actual.setMemberMuteOrBlock(actorId, targetUsername, input, customStore),
  };
});

import { DELETE, POST } from "@/app/api/members/[username]/mute/route";

describe("Mute and block controls", () => {
  it("mutes, blocks, prevents self-mute, and filters feed/comment authors", async () => {
    const store = createInMemoryBlockMuteStore({
      alice: "u1",
      bob: "u2",
      carol: "u3",
    });

    await expect(
      setMemberMuteOrBlock("u1", "alice", { kind: "mute", active: true }, store)
    ).rejects.toThrow("cannot mute yourself");

    await setMemberMuteOrBlock("u1", "bob", { kind: "mute", active: true }, store);
    await setMemberMuteOrBlock("u1", "carol", { kind: "block", active: true }, store);

    const hidden = await getHiddenAuthorIds("u1", store);
    expect(hidden.sort()).toEqual(["u2", "u3"]);

    const feed = [
      { id: "e1", authorId: "u1", body: "My review" },
      { id: "e2", authorId: "u2", body: "Muted user review" },
      { id: "e3", userId: "u3", body: "Blocked user comment" },
      { id: "e4", authorId: "u4", body: "Other reader" },
    ];
    const filtered = filterBlockedAuthors(feed, hidden);
    expect(filtered.map((item) => item.id)).toEqual(["e1", "e4"]);
  });

  it("handles POST and DELETE /api/members/[username]/mute", async () => {
    const postRes = await POST(
      new Request("http://localhost/api/members/bob/mute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "mute", active: true }),
      }),
      { params: { username: "bob" } }
    );
    expect(postRes.status).toBe(200);
    const postJson = await postRes.json();
    expect(postJson.data).toEqual({ targetId: "u2", kind: "mute", active: true });

    const delRes = await DELETE(
      new Request("http://localhost/api/members/bob/mute", { method: "DELETE" }),
      { params: { username: "bob" } }
    );
    expect(delRes.status).toBe(200);
    const delJson = await delRes.json();
    expect(delJson.data.active).toBe(false);
  });
});
