import { describe, expect, it } from "vitest";

import {
  BCRYPT_ROUNDS,
  equalizeTiming,
  hashPassword,
  needsRehash,
  verifyPassword,
} from "@/lib/auth/password";

describe("hashPassword", () => {
  it("produces a bcrypt hash at the configured cost factor", async () => {
    const hash = await hashPassword("correct horse battery staple");

    expect(hash).toMatch(/^\$2[aby]\$12\$/);
    expect(hash).not.toContain("correct horse");
  });

  it("salts each hash so identical passwords differ", async () => {
    const [a, b] = await Promise.all([
      hashPassword("same-password"),
      hashPassword("same-password"),
    ]);

    expect(a).not.toBe(b);
  });
});

describe("verifyPassword", () => {
  it("accepts the original password", async () => {
    const hash = await hashPassword("s3cret!");

    await expect(verifyPassword("s3cret!", hash)).resolves.toBe(true);
  });

  it("rejects a wrong password", async () => {
    const hash = await hashPassword("s3cret!");

    await expect(verifyPassword("s3cret", hash)).resolves.toBe(false);
  });

  it("returns false instead of throwing on a malformed hash", async () => {
    await expect(verifyPassword("anything", "not-a-bcrypt-hash")).resolves.toBe(
      false,
    );
  });
});

describe("equalizeTiming", () => {
  it("always resolves to false", async () => {
    await expect(equalizeTiming("anyone@example.com")).resolves.toBe(false);
  });
});

describe("needsRehash", () => {
  it("flags hashes below the current cost factor", () => {
    expect(needsRehash("$2b$10$abcdefghijklmnopqrstuu")).toBe(true);
  });

  it("accepts hashes at the current cost factor", async () => {
    const hash = await hashPassword("up-to-date");

    expect(needsRehash(hash)).toBe(false);
    expect(BCRYPT_ROUNDS).toBe(12);
  });

  it("flags unrecognised hash formats", () => {
    expect(needsRehash("plaintext")).toBe(true);
  });
});
