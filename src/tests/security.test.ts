import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { redactSecret, validateServerEnv } from "@/lib/env";
import { SECURITY_HEADERS } from "@/lib/security/headers";

describe("security headers & runtime env hardening", () => {
  it("enforces AUTH_SECRET strength in production and warns on partial Redis config", () => {
    const badProd = validateServerEnv({
      NODE_ENV: "production",
      AUTH_SECRET: "short",
    });
    expect(badProd.ok).toBe(false);
    expect(badProd.errors[0]).toContain("AUTH_SECRET");

    const goodProd = validateServerEnv({
      NODE_ENV: "production",
      AUTH_SECRET: "0123456789abcdef0123456789abcdef",
      MONGODB_URI: "mongodb+srv://cluster.example/bookmate",
    });
    expect(goodProd.ok).toBe(true);
    expect(goodProd.errors).toEqual([]);

    const partialRedis = validateServerEnv({
      NODE_ENV: "development",
      UPSTASH_REDIS_REST_URL: "https://redis.example",
    });
    expect(partialRedis.warnings.some((w) => w.includes("UPSTASH_REDIS"))).toBe(
      true,
    );
  });

  it("redacts secrets and configures security headers in next.config.mjs", () => {
    expect(redactSecret(undefined)).toBe("[unset]");
    expect(redactSecret("abc")).toBe("***");
    expect(redactSecret("super-secret-token")).toBe("su***en");

    expect(SECURITY_HEADERS.some((h) => h.key === "X-Frame-Options")).toBe(true);
    expect(
      SECURITY_HEADERS.some((h) => h.key === "Content-Security-Policy"),
    ).toBe(true);

    const cfg = readFileSync(
      path.join(process.cwd(), "next.config.mjs"),
      "utf8",
    );
    expect(cfg).toContain("X-Frame-Options");
    expect(cfg).toContain("X-Content-Type-Options");
  });
});
