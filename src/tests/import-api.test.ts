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

vi.mock("@/lib/services/importRunner", async (importOriginal) => {
  const actual = await importOriginal<
    typeof import("@/lib/services/importRunner")
  >();
  const { createInMemoryReadingLogStore } = await import(
    "@/lib/services/readingLogService"
  );
  const { createInMemoryReviewStore } = await import(
    "@/lib/services/reviewService"
  );
  const { createInMemoryWatchlistStore } = await import(
    "@/lib/services/watchlistService"
  );
  const logStore = createInMemoryReadingLogStore();
  const reviewStore = createInMemoryReviewStore();
  const watchlistStore = createInMemoryWatchlistStore();
  return {
    ...actual,
    runLibraryImport: (
      user: { id: string; username: string },
      input: Parameters<typeof actual.runLibraryImport>[1],
    ) =>
      actual.runLibraryImport(user, input, {
        logStore,
        reviewStore,
        watchlistStore,
      }),
  };
});

import { POST } from "@/app/api/import/route";

describe("POST /api/import", () => {
  beforeEach(() => {
    mocks.signedIn = true;
  });

  it("rejects unauthenticated requests with 401", async () => {
    mocks.signedIn = false;
    const res = await POST(
      new Request("https://bookmate.example/api/import", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mode: "dry-run", rows: [] }),
      }),
    );
    expect(res.status).toBe(401);
  });

  it("runs dry-run without mutating stores, commits once, and skips duplicates", async () => {
    const payload = {
      rows: [
        {
          rowNumber: 2,
          source: "goodreads",
          title: "Dune",
          authors: ["Frank Herbert"],
          rating: 5,
          readDate: "2026-02-01",
          shelf: "read",
          tags: ["sci-fi"],
          review: "Great worldbuilding.",
          containsSpoiler: false,
          isRewatch: false,
        },
        {
          rowNumber: 3,
          source: "goodreads",
          title: "The Hobbit",
          authors: ["J.R.R. Tolkien"],
          shelf: "to-read",
        },
        {
          rowNumber: 4,
          source: "goodreads",
          title: "Nonexistent Imaginary Tome 999",
          authors: ["Unknown"],
          shelf: "read",
        },
      ],
    };

    const dryRes = await POST(
      new Request("https://bookmate.example/api/import", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mode: "dry-run", ...payload }),
      }),
    );
    expect(dryRes.status).toBe(200);
    const dryBody = (await dryRes.json()) as {
      data: {
        matched: number;
        importedLogs: number;
        importedWatchlist: number;
        errors: unknown[];
      };
    };
    expect(dryBody.data.matched).toBe(2);
    expect(dryBody.data.importedLogs).toBe(1);
    expect(dryBody.data.importedWatchlist).toBe(1);
    expect(dryBody.data.errors).toHaveLength(1);

    // Commit writes the 2 matched rows (dry-run did NOT pollute stores).
    const commitRes = await POST(
      new Request("https://bookmate.example/api/import", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mode: "commit", ...payload }),
      }),
    );
    expect(commitRes.status).toBe(200);
    const commitBody = (await commitRes.json()) as {
      data: { importedLogs: number; importedWatchlist: number; skipped: number };
    };
    expect(commitBody.data.importedLogs).toBe(1);
    expect(commitBody.data.importedWatchlist).toBe(1);
    expect(commitBody.data.skipped).toBe(0);

    // Second commit skips both duplicates cleanly.
    const repeatRes = await POST(
      new Request("https://bookmate.example/api/import", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mode: "commit", ...payload }),
      }),
    );
    const repeatBody = (await repeatRes.json()) as {
      data: { importedLogs: number; importedWatchlist: number; skipped: number };
    };
    expect(repeatBody.data.importedLogs).toBe(0);
    expect(repeatBody.data.importedWatchlist).toBe(0);
    expect(repeatBody.data.skipped).toBe(2);
  });
});
