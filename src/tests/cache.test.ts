import { describe, expect, it, vi } from "vitest";

import {
  CacheError,
  MemoryBookCache,
  UpstashCache,
  bookDetailKey,
  bookSearchKey,
  createBookCache,
  editionsKey,
  withCache,
  type CacheStore,
} from "@/lib/cache";

describe("MemoryBookCache", () => {
  it("round-trips values and clones them defensively", async () => {
    const cache = new MemoryBookCache();
    const value = { title: "Dune", tags: ["sf"] };

    await cache.set("k", value);
    value.tags.push("mutated");

    const read = await cache.get<{ title: string; tags: string[] }>("k");
    expect(read).toEqual({ title: "Dune", tags: ["sf"] });

    read?.tags.push("again");
    const reread = await cache.get<{ tags: string[] }>("k");
    expect(reread?.tags).toEqual(["sf"]);
  });

  it("expires entries after their TTL", async () => {
    let now = 1_000;
    const cache = new MemoryBookCache({ now: () => now });

    await cache.set("k", "v", 500);
    expect(await cache.get("k")).toBe("v");

    now += 501;
    expect(await cache.get("k")).toBeUndefined();
  });

  it("treats a zero TTL as already expired", async () => {
    const cache = new MemoryBookCache();

    await cache.set("k", "v", 0);

    expect(await cache.get("k")).toBeUndefined();
  });

  it("evicts least-recently-used entries past the bound", async () => {
    const cache = new MemoryBookCache({ maxEntries: 2 });

    await cache.set("a", 1);
    await cache.set("b", 2);
    await cache.get("a"); // refresh "a" — "b" is now least recent
    await cache.set("c", 3);

    expect(await cache.get("a")).toBe(1);
    expect(await cache.get("b")).toBeUndefined();
    expect(await cache.get("c")).toBe(3);
    expect(cache.stats().evictions).toBe(1);
  });

  it("tracks hits, misses, and deletions", async () => {
    const cache = new MemoryBookCache();

    await cache.set("a", 1);
    await cache.get("a");
    await cache.get("missing");
    await cache.delete("a");

    expect(cache.stats()).toMatchObject({ hits: 1, misses: 1, size: 0 });
    expect(await cache.get("a")).toBeUndefined();
  });
});

describe("withCache", () => {
  it("loads once and serves subsequent reads from cache", async () => {
    const cache = new MemoryBookCache();
    const loader = vi.fn(async () => ({ title: "Dune" }));

    const first = await withCache(cache, "k", 60_000, loader);
    const second = await withCache(cache, "k", 60_000, loader);

    expect(first).toEqual({ title: "Dune" });
    expect(second).toEqual({ title: "Dune" });
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it("fails open when the cache throws on read or write", async () => {
    const broken: CacheStore = {
      async get() {
        throw new CacheError("read down");
      },
      async set() {
        throw new CacheError("write down");
      },
      async delete() {},
    };
    const loader = vi.fn(async () => "fresh");

    await expect(withCache(broken, "k", 1000, loader)).resolves.toBe("fresh");
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it("propagates loader failures untouched", async () => {
    const cache = new MemoryBookCache();

    await expect(
      withCache(cache, "k", 1000, async () => {
        throw new Error("upstream down");
      }),
    ).rejects.toThrow("upstream down");
  });
});

describe("cache keys", () => {
  it("builds stable, collision-free keys", () => {
    expect(bookDetailKey("OL27482W")).toBe("book:work:OL27482W");
    expect(editionsKey("OL27482W", 20, 40)).toBe(
      "book:editions:OL27482W:20:40",
    );
    expect(bookSearchKey("  The   Hobbit ", 20, 0)).toBe(
      "book:search:the hobbit:20:0",
    );
    expect(bookSearchKey("dune", 20, 0)).not.toBe(
      bookSearchKey("dune", 10, 0),
    );
  });
});

describe("createBookCache", () => {
  it("uses memory without Upstash env vars", () => {
    expect(createBookCache({})).toBeInstanceOf(MemoryBookCache);
    expect(
      createBookCache({ UPSTASH_REDIS_REST_URL: "https://x" }),
    ).toBeInstanceOf(MemoryBookCache);
  });

  it("uses Upstash when both env vars are present", () => {
    const cache = createBookCache({
      UPSTASH_REDIS_REST_URL: "https://eu1.example.upstash.io",
      UPSTASH_REDIS_REST_TOKEN: "secret",
    });

    expect(cache).toBeInstanceOf(UpstashCache);
  });
});

describe("UpstashCache", () => {
  function stubRedis(
    handler: (command: string[]) => unknown,
  ): { fetchImpl: typeof fetch; commands: string[][] } {
    const commands: string[][] = [];
    const fetchImpl = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      const command = JSON.parse(String(init?.body)) as string[];
      commands.push(command);
      const result = handler(command);
      return new Response(JSON.stringify({ result }), { status: 200 });
    }) as typeof fetch;
    return { fetchImpl, commands };
  }

  it("serializes values and parses results", async () => {
    const store = new Map<string, string>();
    const { fetchImpl, commands } = stubRedis((command) => {
      if (command[0] === "SET") {
        store.set(command[1] ?? "", command[2] ?? "");
        return "OK";
      }
      return store.get(command[1] ?? "") ?? null;
    });
    const cache = new UpstashCache({
      baseUrl: "https://eu1.example.upstash.io/",
      token: "secret",
      fetchImpl,
    });

    await cache.set("book:work:OL1W", { title: "Dune" }, 90_000);
    const read = await cache.get<{ title: string }>("book:work:OL1W");

    expect(read).toEqual({ title: "Dune" });
    expect(commands[0]).toEqual([
      "SET",
      "book:work:OL1W",
      JSON.stringify({ title: "Dune" }),
      "EX",
      "90",
    ]);
    expect(commands[1]).toEqual(["GET", "book:work:OL1W"]);
  });

  it("treats a missing key and non-JSON value as a miss", async () => {
    const { fetchImpl } = stubRedis((command) =>
      command[1] === "raw" ? "not-json" : null,
    );
    const cache = new UpstashCache({
      baseUrl: "https://x.example.io",
      token: "t",
      fetchImpl,
    });

    expect(await cache.get("missing")).toBeUndefined();
    expect(await cache.get("raw")).toBeUndefined();
  });

  it("surfaces HTTP failures as CacheError", async () => {
    const cache = new UpstashCache({
      baseUrl: "https://x.example.io",
      token: "t",
      fetchImpl: (async () => new Response("no", { status: 401 })) as typeof fetch,
    });

    await expect(cache.get("k")).rejects.toBeInstanceOf(CacheError);
  });
});
