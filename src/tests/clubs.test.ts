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

vi.mock("@/lib/services/clubService", async (importOriginal) => {
  const actual = await importOriginal<
    typeof import("@/lib/services/clubService")
  >();
  const store = actual.createInMemoryClubStore();
  return {
    ...actual,
    mongoClubStore: store,
    createBookClub: (
      owner: { id: string; username: string },
      input: Parameters<typeof actual.createBookClub>[1],
      customStore = store,
    ) => actual.createBookClub(owner, input, customStore),
  };
});

import { GET, POST } from "@/app/api/clubs/route";
import {
  createBookClub,
  createInMemoryClubStore,
  toggleClubMembership,
} from "@/lib/services/clubService";

describe("clubService & /api/clubs", () => {
  beforeEach(() => {
    mocks.signedIn = true;
  });

  it("de-collides slugs and toggles club membership cleanly", async () => {
    const store = createInMemoryClubStore();
    const first = await createBookClub(
      { id: "u1", username: "alice" },
      {
        name: "Sci-Fi Circle",
        description: "Monthly speculative fiction",
        currentWorkId: null,
        currentBookTitle: null,
      },
      store,
    );
    const second = await createBookClub(
      { id: "u2", username: "bob" },
      {
        name: "Sci-Fi Circle",
        description: "Another group",
        currentWorkId: null,
        currentBookTitle: null,
      },
      store,
    );
    expect(first.slug).toBe("sci-fi-circle");
    expect(second.slug).toBe("sci-fi-circle-2");

    const joined = await toggleClubMembership("u2", first.slug, store);
    expect(joined.joined).toBe(true);
    expect(joined.club.memberCount).toBe(2);

    const left = await toggleClubMembership("u2", first.slug, store);
    expect(left.joined).toBe(false);
    expect(left.club.memberCount).toBe(1);
  });

  it("creates and lists book clubs via /api/clubs", async () => {
    const postRes = await POST(
      new Request("https://bookmate.example/api/clubs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Midnight Readers",
          description: "Late night classics",
        }),
      }),
    );
    expect(postRes.status).toBe(201);

    const getRes = await GET(new Request("https://bookmate.example/api/clubs"));
    expect(getRes.status).toBe(200);
    const body = (await getRes.json()) as { data: { clubs: { slug: string }[] } };
    expect(body.data.clubs[0]?.slug).toBe("midnight-readers");
  });
});
