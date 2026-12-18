import { Types } from "mongoose";
import { describe, expect, it } from "vitest";

import {
  MIN_COMMON_BOOKS,
  TasteMatchCalculator,
  compareTaste,
  genreOverlap,
  pearsonCorrelation,
  ratingsAndLikesFromLogs,
  tasteTier,
  toRatingMap,
  type RatingEntry,
} from "@/lib/services/tasteMatchService";
import {
  createInMemoryReadingLogStore,
  createReadingLog,
} from "@/lib/services/readingLogService";
import { createLogSchema } from "@/lib/validators/logs";

const A = [
  { workId: "OL1W", rating: 5 },
  { workId: "OL2W", rating: 4 },
  { workId: "OL3W", rating: 3 },
  { workId: "OL4W", rating: 2 },
] satisfies RatingEntry[];

describe("pearsonCorrelation", () => {
  it("is 1 for identical series, -1 for inverted, null for constant", () => {
    expect(pearsonCorrelation([1, 2, 3], [1, 2, 3])).toBeCloseTo(1);
    expect(pearsonCorrelation([1, 2, 3], [3, 2, 1])).toBeCloseTo(-1);
    expect(pearsonCorrelation([4, 4, 4], [1, 2, 3])).toBeNull();
    expect(pearsonCorrelation([1], [1])).toBeNull();
    expect(pearsonCorrelation([], [])).toBeNull();
  });
});

describe("compareTaste", () => {
  it("scores identical tastes at the top", () => {
    const result = compareTaste(A, A.map((r) => ({ ...r })));
    expect(result.score).toBe(100);
    expect(result.tier).toBe("Kindred spirits");
    expect(result.commonBooks).toBe(4);
    expect(result.meanDifference).toBe(0);
    expect(result.correlation).toBeCloseTo(1);
  });

  it("is symmetric", () => {
    const b = A.map((r) => ({ workId: r.workId, rating: 6 - r.rating }));
    expect(compareTaste(A, b).score).toBe(compareTaste(b, A).score);
    expect(compareTaste(A, b).tier).toBe(compareTaste(b, A).tier);
  });

  it("scores inverted tastes low", () => {
    const inverted = A.map((r) => ({ workId: r.workId, rating: 6 - r.rating }));
    const result = compareTaste(A, inverted);
    expect(result.score).not.toBeNull();
    expect(result.score as number).toBeLessThan(35);
    expect(result.meanDifference).toBeGreaterThan(1);
    expect(result.correlation).toBeCloseTo(-1);
  });

  it("returns null score below the minimum overlap", () => {
    const result = compareTaste(A.slice(0, 2), A.slice(0, 2));
    expect(result.score).toBeNull();
    expect(result.tier).toBe("Not enough overlap");
    expect(result.commonBooks).toBe(2);

    const none = compareTaste(A, [{ workId: "OL99W", rating: 5 }]);
    expect(none.score).toBeNull();
    expect(none.meanDifference).toBeNull();
    expect(MIN_COMMON_BOOKS).toBe(3);
  });

  it("falls back to agreement when correlation is undefined (constant ratings)", () => {
    const flatA = A.map((r) => ({ workId: r.workId, rating: 4 }));
    const flatB = A.map((r) => ({ workId: r.workId, rating: 4 }));
    const result = compareTaste(flatA, flatB);
    expect(result.correlation).toBeNull();
    expect(result.score).toBe(100);
  });

  it("counts shared likes independently of common rated books", () => {
    const result = compareTaste(A, A, ["OL1W", "OL9W"], ["OL9W", "OL10W"]);
    expect(result.sharedLikes).toBe(1);
  });

  it("ignores out-of-range ratings via toRatingMap", () => {
    const map = toRatingMap([
      { workId: "OL1W", rating: 5 },
      { workId: "OL2W", rating: 9 },
      { workId: "OL3W", rating: 0 },
    ]);
    expect([...map.keys()]).toEqual(["OL1W"]);
  });
});

describe("tiers and genre overlap", () => {
  it("labels score bands", () => {
    expect(tasteTier(95)).toBe("Kindred spirits");
    expect(tasteTier(85)).toBe("Kindred spirits");
    expect(tasteTier(70)).toBe("Great taste match");
    expect(tasteTier(55)).toBe("Compatible");
    expect(tasteTier(54)).toBe("Different shelves");
  });

  it("computes Jaccard genre overlap case-insensitively", () => {
    expect(genreOverlap(["Fantasy", "Sci-Fi"], ["sci-fi", "Horror"])).toBeCloseTo(1 / 3);
    expect(genreOverlap([], [])).toBe(0);
    expect(genreOverlap(["Fantasy"], ["fantasy"])).toBe(1);
  });
});

describe("TasteMatchCalculator over diary logs", () => {
  const USER_A = { id: new Types.ObjectId().toString(), username: "bhanu4125" };
  const USER_B = { id: new Types.ObjectId().toString(), username: "reader2" };

  function logInput(workId: string, rating: number | null, liked = false, readDate = "2026-01-15") {
    return createLogSchema.parse({
      book: { workId, title: workId, authors: [], coverId: null, coverImageUrl: null, firstPublishYear: null },
      readDate,
      rating,
      liked,
      tags: [],
      review: "",
      containsSpoiler: false,
      isRewatch: false,
    });
  }

  it("compares two members from their reading logs", async () => {
    const store = createInMemoryReadingLogStore();
    const books: [string, number][] = [["OL1W", 5], ["OL2W", 4], ["OL3W", 3], ["OL4W", 2]];
    for (const [workId, rating] of books) {
      await createReadingLog(USER_A, logInput(workId, rating, workId === "OL1W", `2026-01-0${workId[2]}`), store);
      await createReadingLog(USER_B, logInput(workId, rating, workId === "OL1W", `2026-02-0${workId[2]}`), store);
    }
    // Unrated log for A must not pollute the comparison.
    await createReadingLog(USER_A, logInput("OL9W", null, false, "2026-03-01"), store);

    const result = await new TasteMatchCalculator(store).compare(USER_A.id, USER_B.id);
    expect(result.score).toBe(100);
    expect(result.commonBooks).toBe(4);
    expect(result.sharedLikes).toBe(1);
  });

  it("extracts ratings and likes from logs", () => {
    const { ratings, liked } = ratingsAndLikesFromLogs([
      {
        workId: "OL1W", rating: 4.5, liked: true,
      } as never,
      { workId: "OL2W", rating: null, liked: true } as never,
    ]);
    expect(ratings).toEqual([{ workId: "OL1W", rating: 4.5 }]);
    expect(liked).toEqual(["OL1W", "OL2W"]);
  });
});
