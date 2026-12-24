import { describe, expect, it } from "vitest";

import {
  charProgress,
  countWords,
  readingTimeMinutes,
  truncateAtWord,
} from "@/lib/utils/text";
import {
  formatZodError,
  isoDateSchema,
  paginationSchema,
  ratingSchema,
  slugSchema,
  tagsSchema,
  usernameSchema,
  workIdSchema,
} from "@/lib/validators";

describe("common validators", () => {
  it("validates workId, slug, rating, tags, isoDate, username, and pagination", () => {
    expect(workIdSchema.safeParse("OL45804W").success).toBe(true);
    expect(workIdSchema.safeParse("OL45804M").success).toBe(false);

    expect(slugSchema.safeParse("top-10-scifi").success).toBe(true);
    expect(slugSchema.safeParse("Bad_Slug!").success).toBe(false);

    expect(ratingSchema.safeParse(3.5).success).toBe(true);
    expect(ratingSchema.safeParse(3.25).success).toBe(false);
    expect(ratingSchema.safeParse(0).success).toBe(false);

    expect(tagsSchema.safeParse(["sci-fi", "classic"]).success).toBe(true);
    expect(tagsSchema.safeParse(Array(13).fill("tag")).success).toBe(false);

    expect(isoDateSchema.safeParse("2026-12-18").success).toBe(true);
    expect(isoDateSchema.safeParse("2026-13-45").success).toBe(false);

    expect(usernameSchema.safeParse("bhanu_4125").success).toBe(true);
    expect(usernameSchema.safeParse("ab").success).toBe(false);
    expect(usernameSchema.safeParse("Bad-User").success).toBe(false);

    expect(paginationSchema.parse({ page: "2", pageSize: "25" })).toEqual({
      page: 2,
      pageSize: 25,
    });
  });

  it("formats Zod validation errors cleanly", () => {
    const res = paginationSchema.safeParse({ page: 0, pageSize: 200 });
    expect(res.success).toBe(false);
    if (!res.success) {
      const formatted = formatZodError(res.error);
      expect(Array.isArray(formatted.page)).toBe(true);
      expect(Array.isArray(formatted.pageSize)).toBe(true);
    }
  });
});

describe("text utilities", () => {
  it("computes word counts, reading time, char progress, and word truncation", () => {
    expect(countWords("   ")).toBe(0);
    expect(countWords("One  two\nthree")).toBe(3);
    expect(readingTimeMinutes(0)).toBe(0);
    expect(readingTimeMinutes(150)).toBe(1);
    expect(readingTimeMinutes(401)).toBe(3);

    expect(charProgress("hello", 10)).toEqual({
      count: 5,
      remaining: 5,
      over: false,
    });
    expect(charProgress("toolong", 4)).toEqual({
      count: 7,
      remaining: -3,
      over: true,
    });

    expect(truncateAtWord("Short text", 20)).toBe("Short text");
    expect(
      truncateAtWord("The quick brown fox jumps over the lazy dog", 18),
    ).toBe("The quick brown…");
  });
});
