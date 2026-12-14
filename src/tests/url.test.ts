import { describe, expect, it } from "vitest";

import { safeCallbackUrl } from "@/lib/utils/url";

describe("safeCallbackUrl", () => {
  it("keeps a normal in-app path", () => {
    expect(safeCallbackUrl("/bhanu4125/diary")).toBe("/bhanu4125/diary");
  });

  it("keeps a root destination", () => {
    expect(safeCallbackUrl("/")).toBe("/");
  });

  it("keeps a path with a query string", () => {
    expect(safeCallbackUrl("/books?decade=1990")).toBe("/books?decade=1990");
  });

  it("trims surrounding whitespace", () => {
    expect(safeCallbackUrl("  /settings  ")).toBe("/settings");
  });

  it("rejects absolute URLs", () => {
    expect(safeCallbackUrl("https://evil.example/phish")).toBe("/");
  });

  it("rejects protocol-relative URLs", () => {
    expect(safeCallbackUrl("//evil.example")).toBe("/");
    expect(safeCallbackUrl("///evil.example")).toBe("/");
  });

  it("rejects javascript: payloads", () => {
    expect(safeCallbackUrl("javascript:alert(1)")).toBe("/");
  });

  it("rejects backslash tricks", () => {
    expect(safeCallbackUrl("/\\evil.example")).toBe("/");
  });

  it("rejects control characters", () => {
    expect(safeCallbackUrl("/next\u0000page")).toBe("/");
  });

  it("rejects oversized destinations", () => {
    expect(safeCallbackUrl(`/${"a".repeat(600)}`)).toBe("/");
  });

  it("treats empty and missing values as the fallback", () => {
    expect(safeCallbackUrl("")).toBe("/");
    expect(safeCallbackUrl("   ")).toBe("/");
    expect(safeCallbackUrl(null)).toBe("/");
    expect(safeCallbackUrl(undefined)).toBe("/");
  });

  it("honours a custom fallback", () => {
    expect(safeCallbackUrl("https://evil.example", "/login")).toBe("/login");
    expect(safeCallbackUrl(null, "/login")).toBe("/login");
  });
});
