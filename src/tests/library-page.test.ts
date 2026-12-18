import { Types } from "mongoose";
import { describe, expect, it } from "vitest";

import type { PublicReadingLog } from "@/lib/db/models/readingLog";
import {
  collapseToLibrary,
  createLibraryLookup,
  filterLibrary,
  getLibraryPageData,
  librarySortLinks,
  parseLibrarySort,
  parseMinRating,
  sortLibrary,
} from "@/lib/services/libraryService";
import {
  createInMemoryReadingLogStore,
  createReadingLog,
} from "@/lib/services/readingLogService";
import { createLogSchema } from "@/lib/validators/logs";

const USER = { id: new Types.ObjectId().toString(), username: "bhanu4125" };

function log(partial: Partial<PublicReadingLog>): PublicReadingLog {
  return {
    id: "log-x",
    userId: USER.id,
    username: "bhanu4125",
    workId: "OL1W",
    title: "Book",
    authors: ["An Author"],
    coverId: null,
    coverImageUrl: null,
    firstPublishYear: 2000,
    readDate: "2026-01-15T12:00:00.000Z",
    isRewatch: false,
    rating: 4,
    liked: false,
    tags: [],
    reviewId: null,
    hasReview: false,
    source: "manual",
    diaryUrl: "/review/log-x",
    bookUrl: "/book/OL1W",
    profileUrl: "/bhanu4125",
    createdAt: "2026-01-15T12:00:00.000Z",
    updatedAt: "2026-01-15T12:00:00.000Z",
    ...partial,
  };
}

describe("collapseToLibrary", () => {
  it("keeps the latest log per work with read counts and best rating", () => {
    const entries = collapseToLibrary([
      log({ id: "1", rating: 3, readDate: "2025-01-01T12:00:00.000Z" }),
      log({ id: "2", rating: 5, readDate: "2026-06-01T12:00:00.000Z", isRewatch: true }),
      log({ id: "3", workId: "OL2W", title: "Other", rating: null, readDate: "2026-03-01T12:00:00.000Z" }),
    ]);
    expect(entries).toHaveLength(2);
    const hobbit = entries.find((e) => e.workId === "OL1W");
    expect(hobbit).toMatchObject({ rating: 5, bestRating: 5, readCount: 2, lastLogId: "2" });
    const other = entries.find((e) => e.workId === "OL2W");
    expect(other?.rating).toBeNull();
    expect(other?.bestRating).toBeNull();
  });

  it("latest unrated log clears rating but keeps best", () => {
    const entries = collapseToLibrary([
      log({ id: "1", rating: 4, readDate: "2025-01-01T12:00:00.000Z" }),
      log({ id: "2", rating: null, readDate: "2026-01-01T12:00:00.000Z" }),
    ]);
    expect(entries[0]).toMatchObject({ rating: null, bestRating: 4, readCount: 2 });
  });
});

describe("library sort/filter/parsers", () => {
  const entries = collapseToLibrary([
    log({ id: "1", workId: "OL1W", title: "Zebra Tales", rating: 5, firstPublishYear: 1990, readDate: "2025-01-01T12:00:00.000Z" }),
    log({ id: "2", workId: "OL2W", title: "Alpha Storm", rating: 2, firstPublishYear: 2020, readDate: "2026-05-01T12:00:00.000Z" }),
    log({ id: "3", workId: "OL3W", title: "Middle Sea", rating: null, firstPublishYear: 2010, readDate: "2026-01-01T12:00:00.000Z" }),
  ]);

  it("sorts by recency, title, rating, year", () => {
    expect(sortLibrary(entries, "recent").map((e) => e.workId)).toEqual(["OL2W", "OL3W", "OL1W"]);
    expect(sortLibrary(entries, "title").map((e) => e.title)).toEqual(["Alpha Storm", "Middle Sea", "Zebra Tales"]);
    expect(sortLibrary(entries, "rating-desc").map((e) => e.workId)).toEqual(["OL1W", "OL2W", "OL3W"]);
    expect(sortLibrary(entries, "year-desc").map((e) => e.workId)).toEqual(["OL2W", "OL3W", "OL1W"]);
  });

  it("filters by query and minimum rating", () => {
    expect(filterLibrary(entries, { query: "alpha" }).map((e) => e.workId)).toEqual(["OL2W"]);
    expect(filterLibrary(entries, { query: "AN AUTHOR" })).toHaveLength(3);
    expect(filterLibrary(entries, { minRating: 4 }).map((e) => e.workId)).toEqual(["OL1W"]);
    expect(filterLibrary(entries, {})).toHaveLength(3);
  });

  it("parses params defensively", () => {
    expect(parseLibrarySort(undefined)).toBe("recent");
    expect(parseLibrarySort("title")).toBe("title");
    expect(parseLibrarySort(["bogus"])).toBe("recent");
    expect(parseMinRating(undefined)).toBe(0);
    expect(parseMinRating("4")).toBe(4);
    expect(parseMinRating("4.3")).toBe(4.5);
    expect(parseMinRating("99")).toBe(0);
    expect(parseMinRating("abc")).toBe(0);
  });

  it("builds sort links preserving the rating filter", () => {
    const links = librarySortLinks("bhanu4125", "title", 4);
    expect(links.find((l) => l.sort === "title")).toMatchObject({
      active: true,
      href: "/bhanu4125/books?sort=title&minRating=4",
    });
    const plain = librarySortLinks("bhanu4125", "recent");
    expect(plain.find((l) => l.sort === "recent")?.href).toBe("/bhanu4125/books");
  });
});

describe("getLibraryPageData", () => {
  function logInput(workId: string, title: string, rating: number | null, date: string) {
    return createLogSchema.parse({
      book: { workId, title, authors: ["A"], coverId: null, coverImageUrl: null, firstPublishYear: 2000 },
      readDate: date,
      rating,
      liked: false,
      tags: [],
      review: "",
      containsSpoiler: false,
      isRewatch: false,
    });
  }

  it("returns collapsed, filtered, sorted entries with totals", async () => {
    const store = createInMemoryReadingLogStore();
    await createReadingLog(USER, logInput("OL1W", "First", 5, "2026-01-01"), store);
    await createReadingLog(USER, logInput("OL1W", "First", 4, "2026-02-01"), store);
    await createReadingLog(USER, logInput("OL2W", "Second", 2, "2026-03-01"), store);
    const lookup = createLibraryLookup({ bhanu4125: USER.id });

    const all = await getLibraryPageData("bhanu4125", null, { logStore: store, userLookup: lookup });
    expect(all.userFound).toBe(true);
    expect(all.totalWorks).toBe(2);
    expect(all.totalReads).toBe(3);
    expect(all.entries[0]?.workId).toBe("OL2W");
    expect(all.entries.find((e) => e.workId === "OL1W")).toMatchObject({ readCount: 2, rating: 4, bestRating: 5 });

    const filtered = await getLibraryPageData("bhanu4125", null, {
      logStore: store,
      userLookup: lookup,
      minRating: 4,
      sort: "title",
    });
    expect(filtered.entries.map((e) => e.workId)).toEqual(["OL1W"]);
    expect(filtered.totalWorks).toBe(2);
  });

  it("returns userFound=false for unknown handles", async () => {
    const data = await getLibraryPageData("ghostuser", null, {
      logStore: createInMemoryReadingLogStore(),
      userLookup: createLibraryLookup({ bhanu4125: USER.id }),
    });
    expect(data.userFound).toBe(false);
    expect(data.entries).toEqual([]);
  });
});
