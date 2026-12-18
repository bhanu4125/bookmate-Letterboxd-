import { Types } from "mongoose";
import { describe, expect, it } from "vitest";

import { ReadingLog, toPublicReadingLog } from "@/lib/db/models/readingLog";
import {
  createInMemoryReadingLogStore,
  createReadingLog,
  deleteReadingLog,
  groupLogsByMonth,
  isDuplicateOf,
  listUserLogs,
  normalizeTags,
  parseReadDate,
  toIsoDay,
  updateReadingLog,
} from "@/lib/services/readingLogService";
import { createLogSchema } from "@/lib/validators/logs";

const USER = { id: new Types.ObjectId().toString(), username: "bhanu4125" };
const OTHER = { id: new Types.ObjectId().toString(), username: "someoneelse" };

function payload(overrides: Record<string, unknown> = {}) {
  const parsed = createLogSchema.parse({
    book: {
      workId: "OL27482W",
      title: "The Hobbit",
      authors: ["J.R.R. Tolkien"],
      coverId: 14627509,
      coverImageUrl: "https://covers.openlibrary.org/b/id/14627509-L.jpg",
      firstPublishYear: 1937,
    },
    readDate: "2026-01-15",
    rating: 4.5,
    liked: true,
    tags: ["Comfort Read", "comfort-read"],
    ...overrides,
  });
  return parsed;
}

function makeLog(overrides: Record<string, unknown> = {}) {
  return new ReadingLog({
    userId: USER.id,
    username: "Bhanu4125",
    workId: "OL27482W",
    title: " The Hobbit ",
    authors: ["J.R.R. Tolkien", "j.r.r. tolkien"],
    readDate: parseReadDate("2026-01-15"),
    rating: 4.5,
    tags: ["Fantasy", "fantasy", " Cozy "],
    ...overrides,
  }) as typeof ReadingLog extends never ? never : InstanceType<typeof ReadingLog> & {
    validate(): Promise<void>;
  };
}

describe("reading log schema", () => {
  it("is strict, timestamped, and normalises on validate", async () => {
    const log = makeLog();
    expect(ReadingLog.schema.get("strict")).toBe(true);
    expect(ReadingLog.schema.get("timestamps")).toBe(true);
    await log.validate();
    expect(log.title).toBe("The Hobbit");
    expect(log.username).toBe("bhanu4125");
    expect([...log.authors]).toEqual(["J.R.R. Tolkien"]);
    expect([...log.tags]).toEqual(["fantasy", "cozy"]);
  });

  it("requires a valid work id, title, reader and sane rating/date", async () => {
    await expect(makeLog({ workId: "nope" }).validate()).rejects.toThrow(/work id/i);
    await expect(makeLog({ rating: 4.3 }).validate()).rejects.toThrow(/half-star/i);
    await expect(makeLog({ rating: 6 }).validate()).rejects.toThrow(/half-star/i);
    await expect(
      makeLog({ readDate: new Date(Date.now() + 7 * 86400000) }).validate(),
    ).rejects.toThrow(/future/i);
    await makeLog({ rating: null }).validate();
  });

  it("registers diary indexes", () => {
    const keys = ReadingLog.schema.indexes().map(([fields]) => Object.keys(fields));
    expect(keys).toEqual(
      expect.arrayContaining([
        ["userId", "readDate"],
        ["userId", "workId", "readDate"],
        ["workId", "readDate"],
        ["tags", "readDate"],
      ]),
    );
  });

  it("exposes diary/book/profile virtuals and a public projection", async () => {
    const log = makeLog();
    await log.validate();
    const pub = toPublicReadingLog(log);
    expect(pub.bookUrl).toBe("/book/OL27482W");
    expect(pub.profileUrl).toBe("/bhanu4125");
    expect(pub.diaryUrl).toBe(`/review/${log._id.toString()}`);
    expect(pub.hasReview).toBe(false);
    expect(pub).not.toHaveProperty("_id");
  });
});

describe("reading log service", () => {
  it("creates a log through the in-memory store", async () => {
    const store = createInMemoryReadingLogStore();
    const log = await createReadingLog(USER, payload(), store);
    expect(log.title).toBe("The Hobbit");
    expect(log.rating).toBe(4.5);
    expect(log.liked).toBe(true);
    expect(log.tags).toEqual(["comfort-read"]);
    expect(log.readDate.slice(0, 10)).toBe("2026-01-15");
    expect(log.bookUrl).toBe("/book/OL27482W");
  });

  it("rejects an exact duplicate with CONFLICT but allows a re-read", async () => {
    const store = createInMemoryReadingLogStore();
    await createReadingLog(USER, payload(), store);
    await expect(createReadingLog(USER, payload(), store)).rejects.toMatchObject({
      code: "CONFLICT",
    });
    const reread = await createReadingLog(
      USER,
      payload({ isRewatch: true }),
      store,
    );
    expect(reread.isRewatch).toBe(true);
    // Another member logging the same day is not a duplicate.
    await createReadingLog(OTHER, payload(), store);
  });

  it("detects duplicates by diary day, not timestamp", () => {
    const candidate = {
      userId: USER.id,
      workId: "OL27482W",
      readDate: parseReadDate("2026-01-15"),
      isRewatch: false,
    };
    expect(
      isDuplicateOf(candidate, {
        userId: USER.id,
        workId: "OL27482W",
        readDate: "2026-01-15T23:30:00.000Z",
        isRewatch: false,
      }),
    ).toBe(true);
    expect(
      isDuplicateOf(candidate, {
        userId: USER.id,
        workId: "OL27482W",
        readDate: "2026-01-16T12:00:00.000Z",
        isRewatch: false,
      }),
    ).toBe(false);
  });

  it("updates and deletes only the owner's logs", async () => {
    const store = createInMemoryReadingLogStore();
    const log = await createReadingLog(USER, payload(), store);

    await expect(
      updateReadingLog(OTHER.id, log.id, { rating: 1 }, store),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    const updated = await updateReadingLog(
      USER.id,
      log.id,
      { rating: 5, tags: ["All Time"] },
      store,
    );
    expect(updated.rating).toBe(5);
    expect(updated.tags).toEqual(["all-time"]);

    await expect(
      deleteReadingLog(OTHER.id, log.id, store),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await deleteReadingLog(USER.id, log.id, store);
    await expect(deleteReadingLog(USER.id, log.id, store)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("lists newest-first and groups by year and month", async () => {
    const store = createInMemoryReadingLogStore();
    await createReadingLog(USER, payload({ readDate: "2025-12-01" }), store);
    await createReadingLog(
      USER,
      payload({ readDate: "2026-01-15", book: { ...payload().book, workId: "OL45804W", title: "1984" } }),
      store,
    );
    await createReadingLog(USER, payload({ readDate: "2026-01-20" }), store);

    const logs = await listUserLogs(USER.id, 50, store);
    expect(logs.map((l) => l.readDate.slice(0, 10))).toEqual([
      "2026-01-20",
      "2026-01-15",
      "2025-12-01",
    ]);

    const groups = groupLogsByMonth(logs);
    expect(groups.map((g) => g.year)).toEqual([2026, 2025]);
    expect(groups[0]?.months[0]?.month).toBe(1);
    expect(groups[0]?.months[0]?.logs).toHaveLength(2);
  });
});

describe("reading log helpers and validators", () => {
  it("parses and formats diary days at UTC noon", () => {
    expect(toIsoDay(parseReadDate("2026-02-03"))).toBe("2026-02-03");
    expect(parseReadDate("2026-02-03").getUTCHours()).toBe(12);
  });

  it("normalizes tags (trim, lowercase, hyphenate, dedupe, cap)", () => {
    expect(normalizeTags(["  Cozy  Reads ", "cozy-reads", "", "FANTASY"])).toEqual([
      "cozy-reads",
      "fantasy",
    ]);
    expect(normalizeTags(Array.from({ length: 20 }, (_, i) => `t${i}`))).toHaveLength(12);
  });

  it("validates create payloads", () => {
    expect(() => createLogSchema.parse({ book: { workId: "bad", title: "X" }, readDate: "2026-01-01" })).toThrow();
    expect(() => createLogSchema.parse({ book: { workId: "OL1W", title: "X" }, readDate: "15/01/2026" })).toThrow();
    const ok = createLogSchema.parse({
      book: { workId: "OL1W", title: "X" },
      readDate: "2026-01-01",
      rating: 3.5,
    });
    expect(ok.isRewatch).toBe(false);
    expect(ok.tags).toEqual([]);
  });
});
