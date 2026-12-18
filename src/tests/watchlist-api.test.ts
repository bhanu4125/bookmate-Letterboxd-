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
}));

vi.mock("@/lib/auth/guards", () => ({
  requireApiUser: async () => {
    if (!mocks.signedIn) {
      const { ApiError } = await import("@/lib/api");
      throw new ApiError("UNAUTHORIZED", "Sign in to continue");
    }
    return mocks.user;
  },
}));

vi.mock("@/lib/services/watchlistService", async (importOriginal) => {
  const actual = await importOriginal<
    typeof import("@/lib/services/watchlistService")
  >();
  const store = actual.createInMemoryWatchlistStore();
  return {
    ...actual,
    mongoWatchlistStore: store,
    addToWatchlist: (
      user: { id: string; username: string },
      input: Parameters<typeof actual.addToWatchlist>[1],
    ) => actual.addToWatchlist(user, input, store),
    removeFromWatchlist: (userId: string, workId: string) =>
      actual.removeFromWatchlist(userId, workId, store),
    toggleWatchlistItem: (
      user: { id: string; username: string },
      book: Parameters<typeof actual.toggleWatchlistItem>[1],
    ) => actual.toggleWatchlistItem(user, book, store),
  };
});

import { DELETE, GET, POST } from "@/app/api/watchlist/route";
import { POST as TOGGLE } from "@/app/api/watchlist/toggle/route";

function bookPayload(workId = "OL27482W") {
  return {
    book: {
      workId,
      title: "The Hobbit",
      authors: ["J.R.R. Tolkien"],
      coverId: 14627509,
      coverImageUrl: null,
      firstPublishYear: 1937,
    },
    priority: "high",
    note: "Read before winter",
  };
}

describe("watchlist API routes", () => {
  beforeEach(() => {
    mocks.signedIn = true;
  });

  it("rejects unauthenticated requests with 401", async () => {
    mocks.signedIn = false;
    const res = await GET(new Request("https://bookmate.example/api/watchlist"));
    expect(res.status).toBe(401);
  });

  it("adds, lists, toggles, and removes watchlist items", async () => {
    const addRes = await POST(
      new Request("https://bookmate.example/api/watchlist", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(bookPayload("OL27482W")),
      }),
    );
    expect(addRes.status).toBe(201);

    const listRes = await GET(
      new Request("https://bookmate.example/api/watchlist?sort=priority"),
    );
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as {
      data: { items: { workId: string }[]; totalCount: number };
    };
    expect(listBody.data.totalCount).toBe(1);
    expect(listBody.data.items[0]?.workId).toBe("OL27482W");

    // Toggle removes existing book.
    const toggleOff = await TOGGLE(
      new Request("https://bookmate.example/api/watchlist/toggle", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ book: bookPayload("OL27482W").book }),
      }),
    );
    expect(toggleOff.status).toBe(200);
    const offBody = (await toggleOff.json()) as {
      data: { inWatchlist: boolean; count: number };
    };
    expect(offBody.data.inWatchlist).toBe(false);
    expect(offBody.data.count).toBe(0);

    // Toggle again adds it back, then DELETE removes it.
    const toggleOn = await TOGGLE(
      new Request("https://bookmate.example/api/watchlist/toggle", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ book: bookPayload("OL27482W").book }),
      }),
    );
    expect(toggleOn.status).toBe(200);

    const delRes = await DELETE(
      new Request("https://bookmate.example/api/watchlist?workId=OL27482W", {
        method: "DELETE",
      }),
    );
    expect(delRes.status).toBe(200);
    const delBody = (await delRes.json()) as { data: { removed: boolean } };
    expect(delBody.data.removed).toBe(true);
  });
});
