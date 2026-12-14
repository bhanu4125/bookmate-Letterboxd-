import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api";
import {
  InMemoryRateLimiter,
  assertWithinLimit,
  clientKey,
  rateLimitHeaders,
  rateLimitKey,
} from "@/lib/rate-limit";

describe("InMemoryRateLimiter", () => {
  it("allows up to the limit, then denies with a retry delay", async () => {
    let now = 10_000;
    const limiter = new InMemoryRateLimiter({
      limit: 3,
      windowMs: 60_000,
      now: () => now,
    });

    const first = await limiter.check("ip:1.2.3.4");
    const second = await limiter.check("ip:1.2.3.4");
    const third = await limiter.check("ip:1.2.3.4");
    const fourth = await limiter.check("ip:1.2.3.4");

    expect(first).toMatchObject({ allowed: true, remaining: 2, retryAfterMs: 0 });
    expect(second.remaining).toBe(1);
    expect(third).toMatchObject({ allowed: true, remaining: 0 });
    expect(fourth.allowed).toBe(false);
    expect(fourth.remaining).toBe(0);
    expect(fourth.retryAfterMs).toBeGreaterThan(0);
    expect(fourth.resetAt).toBe(70_000);

    now = 70_001;
    const afterReset = await limiter.check("ip:1.2.3.4");
    expect(afterReset.allowed).toBe(true);
    expect(afterReset.remaining).toBe(2);
  });

  it("tracks keys independently", async () => {
    const limiter = new InMemoryRateLimiter({ limit: 1, windowMs: 1000 });

    expect((await limiter.check("a")).allowed).toBe(true);
    expect((await limiter.check("a")).allowed).toBe(false);
    expect((await limiter.check("b")).allowed).toBe(true);
  });
});

describe("assertWithinLimit", () => {
  it("returns the decision while room remains", async () => {
    const limiter = new InMemoryRateLimiter({ limit: 2, windowMs: 1000 });

    const decision = await assertWithinLimit(limiter, "k");

    expect(decision.allowed).toBe(true);
  });

  it("throws the standard RATE_LIMITED ApiError when exhausted", async () => {
    const limiter = new InMemoryRateLimiter({ limit: 1, windowMs: 1000 });
    await limiter.check("k");

    const error = await assertWithinLimit(limiter, "k").catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe("RATE_LIMITED");
    expect((error as ApiError).status).toBe(429);
    expect((error as ApiError).details).toMatchObject({
      retryAfterMs: expect.any(Number),
    });
  });
});

describe("clientKey", () => {
  function requestWith(headers: Record<string, string>): Request {
    return new Request("https://bookmate.example/api/books/search", { headers });
  }

  it("prefers the authenticated user id", () => {
    const request = requestWith({ "x-forwarded-for": "1.2.3.4" });

    expect(clientKey(request, { userId: "user-42" })).toBe("user:user-42");
  });

  it("uses the first forwarded hop, then proxy fallbacks", () => {
    expect(
      clientKey(requestWith({ "x-forwarded-for": "5.6.7.8, 9.9.9.9" })),
    ).toBe("ip:5.6.7.8");
    expect(clientKey(requestWith({ "x-real-ip": "2.2.2.2" }))).toBe(
      "ip:2.2.2.2",
    );
    expect(clientKey(requestWith({}))).toBe("ip:unknown");
  });

  it("scopes keys per surface", () => {
    expect(rateLimitKey("books:search", "ip:1.1.1.1")).toBe(
      "books:search:ip:1.1.1.1",
    );
  });
});

describe("rateLimitHeaders", () => {
  it("emits the standard header set, with Retry-After only when denied", () => {
    const allowed = rateLimitHeaders({
      allowed: true,
      limit: 30,
      remaining: 29,
      resetAt: 70_000,
      retryAfterMs: 0,
    });
    expect(allowed).toEqual({
      "X-RateLimit-Limit": "30",
      "X-RateLimit-Remaining": "29",
      "X-RateLimit-Reset": "70",
    });

    const denied = rateLimitHeaders({
      allowed: false,
      limit: 30,
      remaining: 0,
      resetAt: 70_000,
      retryAfterMs: 5_500,
    });
    expect(denied["Retry-After"]).toBe("6");
  });
});
