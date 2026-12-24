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

vi.mock("@/lib/services/challengeService", async (importOriginal) => {
  const actual = await importOriginal<
    typeof import("@/lib/services/challengeService")
  >();
  const { createInMemoryReadingLogStore } = await import(
    "@/lib/services/readingLogService"
  );
  const challengeStore = actual.createInMemoryChallengeStore();
  const logStore = createInMemoryReadingLogStore();
  return {
    ...actual,
    getChallengeSummary: (userId: string, year: number) =>
      actual.getChallengeSummary(userId, year, { challengeStore, logStore }),
    saveReadingChallenge: (
      userId: string,
      input: Parameters<typeof actual.saveReadingChallenge>[1],
    ) => actual.saveReadingChallenge(userId, input, { challengeStore, logStore }),
  };
});

import { GET, POST } from "@/app/api/challenges/route";
import { computeChallengeProgress } from "@/lib/services/challengeService";

describe("reading challenges service & API", () => {
  beforeEach(() => {
    mocks.signedIn = true;
  });

  it("computes completed, ahead, on-track, and behind pacing statuses", () => {
    const midYear = new Date("2026-07-02T12:00:00Z"); // ~50% through year
    expect(computeChallengeProgress(20, 20, 2026, midYear).status).toBe(
      "completed",
    );
    expect(computeChallengeProgress(20, 15, 2026, midYear).status).toBe("ahead");
    expect(computeChallengeProgress(20, 10, 2026, midYear).status).toBe(
      "on-track",
    );
    expect(computeChallengeProgress(20, 4, 2026, midYear).status).toBe(
      "behind",
    );
  });

  it("creates and retrieves reading challenges via /api/challenges", async () => {
    const postRes = await POST(
      new Request("https://bookmate.example/api/challenges", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ year: 2026, targetBooks: 30 }),
      }),
    );
    expect(postRes.status).toBe(200);
    const postBody = (await postRes.json()) as {
      data: { challenge: { targetBooks: number }; progress: { year: number } };
    };
    expect(postBody.data.challenge.targetBooks).toBe(30);
    expect(postBody.data.progress.year).toBe(2026);

    const getRes = await GET(
      new Request("https://bookmate.example/api/challenges?year=2026"),
    );
    expect(getRes.status).toBe(200);
    const getBody = (await getRes.json()) as {
      data: { challenge: { targetBooks: number } | null };
    };
    expect(getBody.data.challenge?.targetBooks).toBe(30);
  });
});
