import { ApiError } from "@/lib/api";

/**
 * Fixed-window rate limiting for external-API-backed endpoints.
 *
 * One limiter instance per surface (search is tighter than reads). The
 * in-memory implementation is per-process — correct for dev and
 * single-instance deploys; the `RateLimiter` interface is the seam where a
 * Redis/Upstash sliding-window store plugs in without touching call sites.
 */

export interface RateLimitDecision {
  allowed: boolean;
  limit: number;
  /** Requests still available in this window after this check. */
  remaining: number;
  /** Epoch ms when the current window resets. */
  resetAt: number;
  /** Milliseconds until the caller may retry (0 when allowed). */
  retryAfterMs: number;
}

export interface RateLimiter {
  /** Counts one request against `key` and reports the outcome. */
  check(key: string): Promise<RateLimitDecision>;
}

export interface InMemoryRateLimiterOptions {
  /** Requests allowed per window per key. */
  limit: number;
  /** Window length in milliseconds. */
  windowMs: number;
  /** Clock injection for tests. */
  now?: () => number;
}

interface WindowState {
  count: number;
  windowStart: number;
}

/** Fixed-window limiter with lazy expiry of stale keys. */
export class InMemoryRateLimiter implements RateLimiter {
  private readonly windows = new Map<string, WindowState>();
  private readonly limit: number;
  private readonly windowMs: number;
  private readonly now: () => number;

  constructor(options: InMemoryRateLimiterOptions) {
    this.limit = Math.max(1, Math.trunc(options.limit));
    this.windowMs = Math.max(1, Math.trunc(options.windowMs));
    this.now = options.now ?? Date.now;
  }

  async check(key: string): Promise<RateLimitDecision> {
    const now = this.now();
    let state = this.windows.get(key);

    if (state === undefined || now >= state.windowStart + this.windowMs) {
      state = { count: 0, windowStart: now };
      this.windows.set(key, state);
      this.sweep(now);
    }

    state.count += 1;
    const resetAt = state.windowStart + this.windowMs;
    const allowed = state.count <= this.limit;

    return {
      allowed,
      limit: this.limit,
      remaining: Math.max(0, this.limit - state.count),
      resetAt,
      retryAfterMs: allowed ? 0 : Math.max(0, resetAt - now),
    };
  }

  /** Drops expired windows so the map cannot grow without bound. */
  private sweep(now: number): void {
    if (this.windows.size < 1024) {
      return;
    }
    for (const [key, state] of this.windows) {
      if (now >= state.windowStart + this.windowMs) {
        this.windows.delete(key);
      }
    }
  }

  /** Live key count (tests/diagnostics). */
  get trackedKeys(): number {
    return this.windows.size;
  }
}

/* ------------------------------------------------------------------ */
/* Key derivation                                                      */
/* ------------------------------------------------------------------ */

/**
 * Derives a stable caller key from a request.
 *
 * Prefers the authenticated user id when given; otherwise the first
 * `x-forwarded-for` hop (set by every common proxy), then `x-real-ip` /
 * `cf-connecting-ip`, then a shared `"unknown"` bucket.
 */
export function clientKey(
  request: Request,
  options: { userId?: string | null } = {},
): string {
  if (options.userId !== null && options.userId !== undefined && options.userId !== "") {
    return `user:${options.userId}`;
  }

  const forwarded = request.headers.get("x-forwarded-for");
  const ip =
    forwarded?.split(",")[0]?.trim() ||
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-real-ip");

  return `ip:${ip ?? "unknown"}`;
}

/** Scopes a caller key to one limiter surface. */
export function rateLimitKey(scope: string, callerKey: string): string {
  return `${scope}:${callerKey}`;
}

/* ------------------------------------------------------------------ */
/* Route helpers                                                       */
/* ------------------------------------------------------------------ */

/** Throws the standard 429 envelope when `key` is over its allowance. */
export async function assertWithinLimit(
  limiter: RateLimiter,
  key: string,
): Promise<RateLimitDecision> {
  const decision = await limiter.check(key);
  if (!decision.allowed) {
    throw new ApiError(
      "RATE_LIMITED",
      "Too many requests — slow down and retry shortly",
      {
        retryAfterMs: decision.retryAfterMs,
        resetAt: new Date(decision.resetAt).toISOString(),
      },
      rateLimitHeaders(decision),
    );
  }
  return decision;
}

/** Standard `X-RateLimit-*` headers for a decision. */
export function rateLimitHeaders(decision: RateLimitDecision): Record<string, string> {
  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(decision.limit),
    "X-RateLimit-Remaining": String(decision.remaining),
    "X-RateLimit-Reset": String(Math.ceil(decision.resetAt / 1000)),
  };
  if (!decision.allowed && decision.retryAfterMs > 0) {
    headers["Retry-After"] = String(Math.ceil(decision.retryAfterMs / 1000));
  }
  return headers;
}

/* ------------------------------------------------------------------ */
/* Shared limiters                                                     */
/* ------------------------------------------------------------------ */

/** Book search: 30 queries/minute per caller (upstream quotas are tight). */
export const searchRateLimiter = new InMemoryRateLimiter({
  limit: 30,
  windowMs: 60_000,
});

/** Book reads: 120 requests/minute per caller. */
export const booksApiRateLimiter = new InMemoryRateLimiter({
  limit: 120,
  windowMs: 60_000,
});

/** Diary writes/reads: 60 requests/minute per member. */
export const logsRateLimiter = new InMemoryRateLimiter({
  limit: 60,
  windowMs: 60_000,
});
