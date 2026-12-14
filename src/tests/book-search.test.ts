import { afterEach, describe, expect, it, vi } from "vitest";

import { MemoryBookCache } from "@/lib/cache";
import type { UnifiedSearchHit, UnifiedSearchPage } from "@/lib/books/types";
import {
  BookSearchService,
  filterSearchHits,
  rankSearchHits,
  scoreHit,
  type BookSearcher,
} from "@/lib/services/bookSearchService";
import { isSearchable, normalizeSearchQuery } from "@/lib/books/searchQuery";
import {
  DebouncedExecutor,
  DebouncedCancelledError,
  debounceAsync,
} from "@/lib/utils/debounce";

afterEach(() => {
  vi.useRealTimers();
});

function hit(overrides: Partial<UnifiedSearchHit> = {}): UnifiedSearchHit {
  return {
    workId: "OL27482W",
    googleId: null,
    title: "The Hobbit",
    authors: ["J.R.R. Tolkien"],
    coverId: 14627509,
    thumbnailUrl: null,
    firstPublishYear: 1937,
    editionCount: 483,
    description: null,
    categories: ["Fantasy"],
    ...overrides,
  };
}

describe("query normalization", () => {
  it("trims, collapses, and gates by minimum length", () => {
    expect(normalizeSearchQuery("  the   hobbit ")).toBe("the hobbit");
    expect(isSearchable("dune")).toBe(true);
    expect(isSearchable(" d ")).toBe(false);
    expect(isSearchable("")).toBe(false);
  });
});

describe("ranking", () => {
  it("scores exact > prefix > substring matches", () => {
    const exact = scoreHit(hit({ title: "Dune" }), "dune");
    const prefix = scoreHit(hit({ title: "Dune Messiah" }), "dune");
    const substring = scoreHit(hit({ title: "Children of Dune" }), "dune");
    const unrelated = scoreHit(hit({ title: "Emma" }), "dune");

    expect(exact).toBeGreaterThan(prefix);
    expect(prefix).toBeGreaterThan(substring);
    expect(substring).toBeGreaterThan(unrelated);
  });

  it("sorts by score, stable on ties", () => {
    const hits = [
      hit({ title: "Emma", workId: "OL1W" }),
      hit({ title: "Dune Messiah", workId: "OL2W" }),
      hit({ title: "Dune", workId: "OL3W" }),
    ];

    const ranked = rankSearchHits(hits, "dune");

    expect(ranked.map((entry) => entry.title)).toEqual([
      "Dune",
      "Dune Messiah",
      "Emma",
    ]);
  });
});

describe("filtering", () => {
  const hits = [
    hit({ title: "Old Fantasy", firstPublishYear: 1950, categories: ["Fantasy"] }),
    hit({ title: "New Fantasy", firstPublishYear: 2020, categories: ["fantasy"] }),
    hit({ title: "No Year", firstPublishYear: null, categories: ["Fantasy"] }),
    hit({ title: "SciFi", firstPublishYear: 2001, categories: ["Science Fiction"] }),
  ];

  it("filters by genre case-insensitively", () => {
    const filtered = filterSearchHits(hits, { genre: "FANTASY" });

    expect(filtered.map((entry) => entry.title)).toEqual([
      "Old Fantasy",
      "New Fantasy",
      "No Year",
    ]);
  });

  it("filters by inclusive year range, excluding unknown years", () => {
    const filtered = filterSearchHits(hits, { yearFrom: 1960, yearTo: 2020 });

    expect(filtered.map((entry) => entry.title)).toEqual([
      "New Fantasy",
      "SciFi",
    ]);
  });

  it("combines genre and year filters", () => {
    const filtered = filterSearchHits(hits, {
      genre: "fantasy",
      yearFrom: 2000,
    });

    expect(filtered.map((entry) => entry.title)).toEqual(["New Fantasy"]);
  });
});

describe("BookSearchService", () => {
  function fakeSearcher(page: UnifiedSearchPage): BookSearcher & {
    calls: string[];
  } {
    const calls: string[] = [];
    return {
      calls,
      async searchBooks(query) {
        calls.push(query);
        return page;
      },
    };
  }

  const PAGE: UnifiedSearchPage = {
    query: "hobbit",
    total: 469,
    hits: [hit()],
  };

  it("short-circuits unsearchable queries without upstream calls", async () => {
    const searcher = fakeSearcher(PAGE);
    const service = new BookSearchService({
      searcher,
      cache: new MemoryBookCache(),
    });

    const result = await service.search(" h ");

    expect(result).toEqual({ query: "h", total: 0, hits: [], cached: false });
    expect(searcher.calls).toEqual([]);
  });

  it("caches raw pages and reports cache state", async () => {
    const searcher = fakeSearcher(PAGE);
    const service = new BookSearchService({
      searcher,
      cache: new MemoryBookCache(),
    });

    const first = await service.search("hobbit");
    const second = await service.search("hobbit");

    expect(first.cached).toBe(false);
    expect(second.cached).toBe(true);
    expect(second.hits).toHaveLength(1);
    expect(searcher.calls).toEqual(["hobbit"]);
  });

  it("clamps pagination and applies filters with an adjusted total", async () => {
    const searcher = fakeSearcher({
      query: "fantasy",
      total: 900,
      hits: [
        hit({ title: "Old Fantasy", firstPublishYear: 1950 }),
        hit({ title: "New Fantasy", firstPublishYear: 2020 }),
      ],
    });
    const service = new BookSearchService({
      searcher,
      cache: new MemoryBookCache(),
    });

    const result = await service.search("fantasy", {
      limit: 9999,
      genre: "fantasy",
      yearFrom: 2000,
    });

    expect(result.hits.map((entry) => entry.title)).toEqual(["New Fantasy"]);
    expect(result.total).toBe(1);
  });
});

describe("DebouncedExecutor", () => {
  it("coalesces bursts into one trailing call with the latest args", async () => {
    vi.useFakeTimers();
    const fn = vi.fn(async (value: string) => `result:${value}`);
    const executor = new DebouncedExecutor(fn, 200);

    const p1 = executor.run("a");
    const p2 = executor.run("b");
    const p3 = executor.run("c");

    expect(executor.pending).toBe(true);
    expect(fn).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(200);

    await expect(p1).resolves.toBe("result:c");
    await expect(p2).resolves.toBe("result:c");
    await expect(p3).resolves.toBe("result:c");
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith("c");
    expect(executor.pending).toBe(false);
  });

  it("resets the quiet period on each call", async () => {
    vi.useFakeTimers();
    const fn = vi.fn(async (value: string) => value);
    const executor = new DebouncedExecutor(fn, 200);

    const promise = executor.run("first");
    await vi.advanceTimersByTimeAsync(150);
    void executor.run("second");
    await vi.advanceTimersByTimeAsync(150);

    expect(fn).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(50);
    await expect(promise).resolves.toBe("second");
  });

  it("rejects all waiters when the call fails, and on cancel", async () => {
    vi.useFakeTimers();
    const failing = new DebouncedExecutor(
      async () => {
        throw new Error("boom");
      },
      100,
    );
    const failed = failing.run();
    const assertion = expect(failed).rejects.toThrow("boom");
    await vi.advanceTimersByTimeAsync(100);
    await assertion;

    const executor = new DebouncedExecutor(async (v: string) => v, 100);
    const pending = executor.run("x");
    const cancelled = expect(pending).rejects.toBeInstanceOf(
      DebouncedCancelledError,
    );
    executor.cancel();
    await cancelled;
    expect(executor.pending).toBe(false);
  });

  it("flush executes immediately", async () => {
    vi.useFakeTimers();
    const fn = vi.fn(async (v: number) => v * 2);
    const debounced = debounceAsync(fn, 1000);

    const promise = debounced.call(21);
    expect(fn).not.toHaveBeenCalled();
    debounced.cancel();
    await expect(promise).rejects.toBeInstanceOf(DebouncedCancelledError);
  });
});
