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

vi.mock("@/lib/services/bingoService", async (importOriginal) => {
  const actual = await importOriginal<
    typeof import("@/lib/services/bingoService")
  >();
  const store = actual.createInMemoryBingoStore();
  return {
    ...actual,
    getBingoBoard: (userId: string, year: number) =>
      actual.getBingoBoard(userId, year, store),
    updateBingoSquare: (
      userId: string,
      input: Parameters<typeof actual.updateBingoSquare>[1],
    ) => actual.updateBingoSquare(userId, input, store),
  };
});

import { GET, PATCH } from "@/app/api/challenges/bingo/route";
import {
  createDefaultBingoSquares,
  detectBingoLines,
} from "@/lib/services/bingoService";

describe("bingoService & /api/challenges/bingo", () => {
  beforeEach(() => {
    mocks.signedIn = true;
  });

  it("detects row, column, diagonal, and blackout completions", () => {
    const squares = createDefaultBingoSquares(3);
    const fill = (idx: number) => {
      const sq = squares[idx];
      if (sq) {
        sq.workId = `OL${idx + 1}W`;
        sq.title = `Book ${idx + 1}`;
        sq.completedAt = "2026-01-01T00:00:00.000Z";
      }
    };

    // Row 1 (0, 1, 2)
    fill(0);
    fill(1);
    fill(2);
    const rowStatus = detectBingoLines(squares, 3);
    expect(rowStatus.completedLines).toEqual(["Row 1"]);
    expect(rowStatus.blackout).toBe(false);

    // Fill main diagonal (4, 8)
    fill(4);
    fill(8);
    const diagStatus = detectBingoLines(squares, 3);
    expect(diagStatus.completedLines).toContain("Diagonal ↘");

    // Fill remaining for blackout
    [3, 5, 6, 7].forEach(fill);
    const blackout = detectBingoLines(squares, 3);
    expect(blackout.blackout).toBe(true);
    expect(blackout.completedLines).toHaveLength(8);
  });

  it("creates, fills, and clears bingo squares via API", async () => {
    const getRes = await GET(
      new Request("https://bookmate.example/api/challenges/bingo?year=2026"),
    );
    expect(getRes.status).toBe(200);

    const fillRes = await PATCH(
      new Request("https://bookmate.example/api/challenges/bingo", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          year: 2026,
          index: 0,
          workId: "OL893414W",
          title: "Dune",
          coverId: 11481354,
        }),
      }),
    );
    expect(fillRes.status).toBe(200);
    const filled = (await fillRes.json()) as {
      data: { status: { completedCount: number } };
    };
    expect(filled.data.status.completedCount).toBe(1);

    const clearRes = await PATCH(
      new Request("https://bookmate.example/api/challenges/bingo", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          year: 2026,
          index: 0,
          workId: null,
        }),
      }),
    );
    const cleared = (await clearRes.json()) as {
      data: { status: { completedCount: number } };
    };
    expect(cleared.data.status.completedCount).toBe(0);
  });
});
