import { describe, expect, it } from "vitest";

import { themeColors } from "@/lib/theme/tokens";
import { ratingSchema, slugSchema } from "@/lib/validators";

/**
 * Baseline sanity checks: verifies the test runner, the `@/` path alias,
 * and that core theme/validation modules load and behave as expected.
 */
describe("test runner sanity", () => {
  it("runs assertions", () => {
    expect(1 + 1).toBe(2);
  });

  it("exposes the Letterboxd palette through the theme tokens", () => {
    expect(themeColors.canvas).toBe("#14181C");
    expect(themeColors.green).toBe("#00E054");
    expect(themeColors.hairline).toBe("#2C3440");
  });

  it("validates ratings in half-star increments", () => {
    expect(ratingSchema.safeParse(4.5).success).toBe(true);
    expect(ratingSchema.safeParse(4.25).success).toBe(false);
  });

  it("rejects malformed slugs", () => {
    expect(slugSchema.safeParse("best-books-2026").success).toBe(true);
    expect(slugSchema.safeParse("Best Books!").success).toBe(false);
  });
});
