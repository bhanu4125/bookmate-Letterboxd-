/**
 * Cache layer for external book-API responses.
 *
 * Two stores behind one interface:
 * - `MemoryBookCache` — bounded LRU with per-entry TTL, the zero-config
 *   default for dev, tests, and single-instance deployments.
 * - `UpstashCache` — the same contract over the Upstash Redis REST API
 *   (plain `fetch`, no SDK), used when `UPSTASH_REDIS_REST_URL`/`TOKEN`
 *   are configured so serverless instances share one cache.
 *
 * `createBookCache` picks; `withCache` is the read-through helper callers
 * actually use. Cache failures never break a request: reads degrade to a
 * miss and writes are best-effort.
 */

/** Minimal string-keyed store every backend implements. */
export interface CacheStore {
  get<T>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T, ttlMs?: number): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface CacheStats {
  hits: number;
  misses: number;
  evictions: number;
  size: number;
}

export interface MemoryBookCacheOptions {
  /** Max live entries before least-recently-used eviction. Default 500. */
  maxEntries?: number;
  /** TTL when `set` passes none. Default 5 minutes. */
  defaultTtlMs?: number;
  /** Clock injection for tests. */
  now?: () => number;
}

interface MemoryEntry {
  value: unknown;
  expiresAt: number;
}

/** Bounded LRU cache with TTL expiry and hit/miss accounting. */
export class MemoryBookCache implements CacheStore {
  private readonly entries = new Map<string, MemoryEntry>();
  private readonly maxEntries: number;
  private readonly defaultTtlMs: number;
  private readonly now: () => number;
  private hits = 0;
  private misses = 0;
  private evictions = 0;

  constructor(options: MemoryBookCacheOptions = {}) {
    this.maxEntries = Math.max(1, Math.trunc(options.maxEntries ?? 500));
    this.defaultTtlMs = options.defaultTtlMs ?? 5 * 60 * 1000;
    this.now = options.now ?? Date.now;
  }

  async get<T>(key: string): Promise<T | undefined> {
    const entry = this.entries.get(key);
    if (entry === undefined) {
      this.misses += 1;
      return undefined;
    }
    if (entry.expiresAt <= this.now()) {
      this.entries.delete(key);
      this.misses += 1;
      return undefined;
    }
    // Refresh recency: delete + re-insert moves the key to the MRU end.
    this.entries.delete(key);
    this.entries.set(key, entry);
    this.hits += 1;
    return clone(entry.value) as T;
  }

  async set<T>(key: string, value: T, ttlMs?: number): Promise<void> {
    const ttl = ttlMs ?? this.defaultTtlMs;
    if (ttl > 0) {
      this.entries.delete(key);
      this.entries.set(key, { value: clone(value), expiresAt: this.now() + ttl });
      this.prune();
    } else {
      this.entries.delete(key);
    }
  }

  async delete(key: string): Promise<void> {
    this.entries.delete(key);
  }

  /** Drops expired entries, then evicts LRU entries past the bound. */
  private prune(): void {
    const now = this.now();
    for (const [key, entry] of this.entries) {
      if (entry.expiresAt <= now) {
        this.entries.delete(key);
      }
    }
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) {
        break;
      }
      this.entries.delete(oldest);
      this.evictions += 1;
    }
  }

  stats(): CacheStats {
    return {
      hits: this.hits,
      misses: this.misses,
      evictions: this.evictions,
      size: this.entries.size,
    };
  }

  clear(): void {
    this.entries.clear();
  }
}

function clone<T>(value: T): T {
  if (value === null || typeof value !== "object") {
    return value;
  }
  return structuredClone(value);
}

/* ------------------------------------------------------------------ */
/* Upstash Redis (REST)                                                */
/* ------------------------------------------------------------------ */

export interface UpstashCacheOptions {
  baseUrl: string;
  token: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

/** Raised when Redis is configured but unreachable or erroring. */
export class CacheError extends Error {
  readonly status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = "CacheError";
    this.status = status;
  }
}

/**
 * Redis store via the Upstash REST command endpoint (`POST ["GET", key]`).
 * Values are JSON-serialized; TTLs become `EX` seconds (min 1).
 */
export class UpstashCache implements CacheStore {
  private readonly baseUrl: string;
  private readonly token: string;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;

  constructor(options: UpstashCacheOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, "");
    this.token = options.token;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.timeoutMs = options.timeoutMs ?? 5_000;
  }

  async get<T>(key: string): Promise<T | undefined> {
    const result = await this.command<string | null>(["GET", key]);
    if (result === null || result === undefined) {
      return undefined;
    }
    try {
      return JSON.parse(result) as T;
    } catch {
      // A foreign writer stored a non-JSON value — treat as a miss.
      return undefined;
    }
  }

  async set<T>(key: string, value: T, ttlMs?: number): Promise<void> {
    const command: string[] = ["SET", key, JSON.stringify(value)];
    if (ttlMs !== undefined && ttlMs > 0) {
      command.push("EX", String(Math.max(1, Math.ceil(ttlMs / 1000))));
    }
    await this.command(command);
  }

  async delete(key: string): Promise<void> {
    await this.command(["DEL", key]);
  }

  private async command<T>(command: string[]): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    let response: Response;
    try {
      response = await this.fetchImpl(this.baseUrl, {
        method: "POST",
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${this.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(command),
      });
    } catch (error) {
      throw new CacheError(
        error instanceof Error && error.name === "AbortError"
          ? "Redis timed out"
          : "Redis is unreachable",
      );
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      throw new CacheError(`Redis responded ${response.status}`, response.status);
    }

    const payload = (await response.json().catch(() => null)) as {
      result?: T;
      error?: string;
    } | null;
    if (payload === null || "error" in payload) {
      throw new CacheError(payload?.error ?? "Malformed Redis response");
    }
    return payload.result as T;
  }
}

/* ------------------------------------------------------------------ */
/* Factory + read-through helper                                       */
/* ------------------------------------------------------------------ */

export interface CacheEnv {
  UPSTASH_REDIS_REST_URL?: string;
  UPSTASH_REDIS_REST_TOKEN?: string;
}

/** Upstash when both env vars are present; in-memory LRU otherwise. */
export function createBookCache(
  env: CacheEnv = process.env as CacheEnv,
  fetchImpl?: typeof fetch,
): CacheStore {
  const url = env.UPSTASH_REDIS_REST_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN;
  if (
    url !== undefined &&
    url !== "" &&
    token !== undefined &&
    token !== ""
  ) {
    return new UpstashCache({
      baseUrl: url,
      token,
      ...(fetchImpl !== undefined ? { fetchImpl } : {}),
    });
  }
  return new MemoryBookCache();
}

/**
 * Read-through cache access.
 *
 * Hits return the cached value; misses call `loader`, store its result,
 * and return it. Any cache failure (either direction) is swallowed — the
 * loader is the source of truth, the cache is only an accelerator.
 */
export async function withCache<T>(
  store: CacheStore,
  key: string,
  ttlMs: number,
  loader: () => Promise<T>,
): Promise<T> {
  try {
    const cached = await store.get<T>(key);
    if (cached !== undefined) {
      return cached;
    }
  } catch {
    // Fail open: fall through to the loader.
  }

  const value = await loader();

  try {
    await store.set(key, value, ttlMs);
  } catch {
    // Best-effort write; the caller still gets the fresh value.
  }
  return value;
}

/* ------------------------------------------------------------------ */
/* Cache keys                                                          */
/* ------------------------------------------------------------------ */

/** 5 minutes — fresh enough for catalog data, kind to upstream quotas. */
export const BOOK_TTL_MS = 5 * 60 * 1000;
/** Search results churn faster; 60 seconds absorbs keystroke bursts. */
export const SEARCH_TTL_MS = 60 * 1000;

export function bookDetailKey(workId: string): string {
  return `book:work:${workId}`;
}

export function editionsKey(
  workId: string,
  limit: number,
  offset: number,
): string {
  return `book:editions:${workId}:${limit}:${offset}`;
}

export function bookSearchKey(
  query: string,
  limit: number,
  offset: number,
): string {
  const normalized = query.trim().toLowerCase().replace(/\s+/g, " ");
  return `book:search:${normalized}:${limit}:${offset}`;
}

/** Shared store for server routes, selected from the environment. */
export const bookCache: CacheStore = createBookCache();
