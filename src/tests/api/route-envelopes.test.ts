import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  signedIn: true,
  user: {
    id: "64b7f0d2c2a4a1b8c3d4e5f6",
    username: "bhanu4125",
    name: "Bhanu",
    email: "bhanu@example.com",
    image: null,
  },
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

import { POST as CHALLENGE_POST } from "@/app/api/challenges/route";
import { PATCH as BINGO_PATCH } from "@/app/api/challenges/bingo/route";
import { POST as IMPORT_POST } from "@/app/api/import/route";
import { PATCH as PRIVACY_PATCH } from "@/app/api/settings/privacy/route";
import { PATCH as PROFILE_PATCH } from "@/app/api/settings/profile/route";
import { POST as WATCHLIST_POST } from "@/app/api/watchlist/route";

describe("API route auth and malformed-payload envelopes", () => {
  beforeEach(() => {
    mocks.signedIn = true;
  });

  it("enforces 401 UNAUTHORIZED across protected write endpoints", async () => {
    mocks.signedIn = false;
    const req = () =>
      new Request("https://bookmate.example/api/test", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      });

    const responses = await Promise.all([
      WATCHLIST_POST(req()),
      PROFILE_PATCH(req()),
      PRIVACY_PATCH(req()),
      CHALLENGE_POST(req()),
      BINGO_PATCH(req()),
      IMPORT_POST(req()),
    ]);

    for (const res of responses) {
      expect(res.status).toBe(401);
      const body = (await res.json()) as { error: { code: string } };
      expect(body.error.code).toBe("UNAUTHORIZED");
    }
  });

  it("returns 400 BAD_REQUEST for malformed JSON and invalid Zod payloads", async () => {
    const badJson = () =>
      new Request("https://bookmate.example/api/test", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{not-json",
      });

    for (const handler of [
      WATCHLIST_POST,
      PROFILE_PATCH,
      PRIVACY_PATCH,
      CHALLENGE_POST,
      BINGO_PATCH,
      IMPORT_POST,
    ]) {
      const res = await handler(badJson());
      expect(res.status).toBe(400);
      const body = (await res.json()) as { error: { code: string } };
      expect(body.error.code).toBe("BAD_REQUEST");
    }

    const emptyPrivacy = await PRIVACY_PATCH(
      new Request("https://bookmate.example/api/settings/privacy", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      }),
    );
    expect(emptyPrivacy.status).toBe(400);

    const outOfRangeChallenge = await CHALLENGE_POST(
      new Request("https://bookmate.example/api/challenges", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ year: 2026, targetBooks: 0 }),
      }),
    );
    expect(outOfRangeChallenge.status).toBe(400);
  });
});
