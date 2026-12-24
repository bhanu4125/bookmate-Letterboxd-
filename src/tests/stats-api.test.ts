import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  viewer: null as { id: string; username: string } | null,
  privateStats: false,
  userFound: true,
  calls: 0,
}));

vi.mock("@/lib/auth/guards", () => ({
  getSessionOrNull: async () =>
    mocks.viewer ? { user: mocks.viewer } : null,
}));

vi.mock("@/lib/db/config", () => ({
  isDatabaseConfigured: true,
}));

vi.mock("@/lib/services/statsService", async (importOriginal) => {
  const actual = await importOriginal<
    typeof import("@/lib/services/statsService")
  >();
  return {
    ...actual,
    getMemberReadingStats: async (
      _username: string,
      _viewer: { id: string; username?: string } | null,
      options: { year?: number | null } = {},
    ) => {
      mocks.calls += 1;
      if (!mocks.userFound) {
        return { userFound: false, isPrivate: false, isSelf: false, stats: null };
      }
      if (mocks.privateStats) {
        return { userFound: true, isPrivate: true, isSelf: false, stats: null };
      }
      return {
        userFound: true,
        isPrivate: false,
        isSelf: false,
        stats: actual.computeReadingStats([], { year: options.year ?? null }),
      };
    },
  };
});

import { GET } from "@/app/api/members/[username]/stats/route";
import { bookCache } from "@/lib/cache";
import { memberStatsCacheKey } from "@/lib/services/statsService";

describe("GET /api/members/[username]/stats", () => {
  beforeEach(async () => {
    mocks.viewer = null;
    mocks.privateStats = false;
    mocks.userFound = true;
    mocks.calls = 0;
    await bookCache.delete(memberStatsCacheKey("bhanu", 2026));
    await bookCache.delete(memberStatsCacheKey("nobody", null));
    await bookCache.delete(memberStatsCacheKey("locked", null));
  });

  it("rejects invalid usernames and invalid year params with 400", async () => {
    const badUser = await GET(
      new Request("https://bookmate.example/api/members/bad!user/stats"),
      { params: { username: "bad!user" } },
    );
    expect(badUser.status).toBe(400);

    const badYear = await GET(
      new Request("https://bookmate.example/api/members/bhanu/stats?year=abc"),
      { params: { username: "bhanu" } },
    );
    expect(badYear.status).toBe(400);
  });

  it("returns 404 when user is missing and 403 when stats are private", async () => {
    mocks.userFound = false;
    const missing = await GET(
      new Request("https://bookmate.example/api/members/nobody/stats"),
      { params: { username: "nobody" } },
    );
    expect(missing.status).toBe(404);

    mocks.userFound = true;
    mocks.privateStats = true;
    const priv = await GET(
      new Request("https://bookmate.example/api/members/locked/stats"),
      { params: { username: "locked" } },
    );
    expect(priv.status).toBe(403);
  });

  it("serves and caches public member stats", async () => {
    expect(memberStatsCacheKey("Bhanu", 2026)).toBe("member-stats:bhanu:2026");

    const first = await GET(
      new Request("https://bookmate.example/api/members/bhanu/stats?year=2026"),
      { params: { username: "bhanu" } },
    );
    expect(first.status).toBe(200);
    expect(first.headers.get("cache-control")).toContain("public");
    expect(mocks.calls).toBe(1);

    const second = await GET(
      new Request("https://bookmate.example/api/members/bhanu/stats?year=2026"),
      { params: { username: "bhanu" } },
    );
    expect(second.status).toBe(200);
    expect(mocks.calls).toBe(1);
  });
});
