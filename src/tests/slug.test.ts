import { describe, expect, it } from "vitest";

import { slugifyHandle } from "@/lib/utils/slug";

describe("slugifyHandle", () => {
  it("lowercases and strips an email local-part", () => {
    expect(slugifyHandle("Bhanu.Reddy@example.com")).toBe("bhanureddyexamplecom");
  });

  it("keeps underscores from GitHub logins", () => {
    expect(slugifyHandle("bhanu_4125")).toBe("bhanu_4125");
  });

  it("caps at the 24-character username limit", () => {
    expect(slugifyHandle("a".repeat(60))).toHaveLength(24);
  });

  it("falls back for handles shorter than three characters", () => {
    expect(slugifyHandle("ab")).toBe("reader_ab");
  });

  it("never returns an unusable handle for empty input", () => {
    const handle = slugifyHandle("");
    expect(handle.length).toBeGreaterThanOrEqual(3);
    expect(handle).toMatch(/^[a-z0-9_]+$/);
  });

  it("handles null and undefined", () => {
    expect(slugifyHandle(null)).toBe("reader_");
    expect(slugifyHandle(undefined)).toBe("reader_");
  });
});
