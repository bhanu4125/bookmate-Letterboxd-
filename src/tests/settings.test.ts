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

vi.mock("@/lib/services/settingsService", async (importOriginal) => {
  const actual = await importOriginal<
    typeof import("@/lib/services/settingsService")
  >();
  const store = actual.createInMemorySettingsStore([
    {
      id: "64b7f0d2c2a4a1b8c3d4e5f6",
      username: "bhanu4125",
      name: "Bhanu",
      bio: "",
      image: null,
      favoriteGenres: ["fantasy"],
      favoriteBooks: [],
      privacy: {
        isPrivate: false,
        showDiary: true,
        showStats: true,
        showReviews: true,
        showNetwork: true,
      },
    },
  ]);
  return {
    ...actual,
    mongoSettingsStore: store,
    getSettingsForUser: (userId: string) => actual.getSettingsForUser(userId, store),
    updateProfileSettings: (
      userId: string,
      input: Parameters<typeof actual.updateProfileSettings>[1],
    ) => actual.updateProfileSettings(userId, input, store),
  };
});

import { GET, PATCH } from "@/app/api/settings/profile/route";
import {
  moveFavoriteSlot,
  normalizeFavoriteBooks,
} from "@/lib/services/settingsService";
import { updateProfileSettingsSchema } from "@/lib/validators/settings";

describe("settingsService & profile settings API", () => {
  beforeEach(() => {
    mocks.signedIn = true;
  });

  it("normalizes and reorders Favorite 4 slots cleanly", () => {
    const normalized = normalizeFavoriteBooks([
      { workId: "OL1W", title: " One ", author: " A ", coverId: 1 },
      { workId: "OL1W", title: "Duplicate", author: "A", coverId: 1 },
      { workId: "OL2W", title: "Two", author: "B", coverId: 2 },
      { workId: "OL3W", title: "Three", author: "C", coverId: 3 },
      { workId: "OL4W", title: "Four", author: "D", coverId: 4 },
      { workId: "OL5W", title: "Overflow", author: "E", coverId: 5 },
    ]);
    expect(normalized.map((b) => b.workId)).toEqual([
      "OL1W",
      "OL2W",
      "OL3W",
      "OL4W",
    ]);
    expect(normalized[0]?.title).toBe("One");

    const moved = moveFavoriteSlot(normalized, 0, 2);
    expect(moved.map((b) => b.workId)).toEqual([
      "OL2W",
      "OL3W",
      "OL1W",
      "OL4W",
    ]);
  });

  it("rejects duplicate workIds and unknown genres in schema", () => {
    const dupResult = updateProfileSettingsSchema.safeParse({
      name: "Bhanu",
      bio: "",
      favoriteGenres: ["fantasy"],
      favoriteBooks: [
        { workId: "OL1W", title: "One", author: "A", coverId: 1 },
        { workId: "OL1W", title: "One", author: "A", coverId: 1 },
      ],
    });
    expect(dupResult.success).toBe(false);

    const badGenre = updateProfileSettingsSchema.safeParse({
      name: "Bhanu",
      bio: "",
      favoriteGenres: ["not-a-genre"],
      favoriteBooks: [],
    });
    expect(badGenre.success).toBe(false);
  });

  it("reads and updates profile settings via /api/settings/profile", async () => {
    const getRes = await GET();
    expect(getRes.status).toBe(200);

    const patchRes = await PATCH(
      new Request("https://bookmate.example/api/settings/profile", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Bhanu Reddy",
          bio: "Sci-fi and classics reader.",
          favoriteGenres: ["science-fiction", "classics"],
          favoriteBooks: [
            {
              workId: "OL893415W",
              title: "Dune",
              author: "Frank Herbert",
              coverId: 1001,
            },
          ],
        }),
      }),
    );
    expect(patchRes.status).toBe(200);
    const body = (await patchRes.json()) as {
      data: { name: string; bio: string; favoriteBooks: { workId: string }[] };
    };
    expect(body.data.name).toBe("Bhanu Reddy");
    expect(body.data.favoriteBooks[0]?.workId).toBe("OL893415W");
  });
});
