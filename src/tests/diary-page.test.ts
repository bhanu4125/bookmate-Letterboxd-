import { describe, expect, it } from "vitest";

import {
  createInMemoryDiaryUserLookup,
  diaryYearLinks,
  getDiaryPageData,
  isValidDiaryUsername,
  parseDiaryYearParam,
} from "@/lib/services/diaryService";
import { createInMemoryReadingLogStore } from "@/lib/services/readingLogService";
import { createLogSchema } from "@/lib/validators/logs";
import { Types } from "mongoose";

const USER_ID = new Types.ObjectId().toString();
const USER = { id: USER_ID, username: "bhanu4125" };

async function seedStore() {
  const store = createInMemoryReadingLogStore();
  const { createReadingLog } = await import("@/lib/services/readingLogService");
  const mk = (readDate: string, workId = "OL27482W", title = "The Hobbit") =>
    createLogSchema.parse({
      book: { workId, title, authors: ["A U Thor"], coverId: null, coverImageUrl: null, firstPublishYear: 2000 },
      readDate,
      rating: 4,
      liked: false,
      tags: [],
      review: "",
      containsSpoiler: false,
      isRewatch: false,
    });
  await createReadingLog(USER, mk("2026-01-15"), store);
  await createReadingLog(USER, mk("2026-02-01", "OL45804W", "1984"), store);
  await createReadingLog(USER, mk("2025-06-01"), store);
  return store;
}

describe("diary page helpers", () => {
  it("parses year params defensively", () => {
    expect(parseDiaryYearParam(undefined)).toBeNull();
    expect(parseDiaryYearParam("2026")).toBe(2026);
    expect(parseDiaryYearParam(["2025"])).toBe(2025);
    expect(parseDiaryYearParam("abc")).toBeNull();
    expect(parseDiaryYearParam("999")).toBeNull();
    expect(parseDiaryYearParam("12.5")).toBeNull();
    expect(parseDiaryYearParam("")).toBeNull();
  });

  it("validates usernames with the shared schema", () => {
    expect(isValidDiaryUsername("bhanu4125")).toBe(true);
    expect(isValidDiaryUsername("Bad Name")).toBe(false);
    expect(isValidDiaryUsername("ab")).toBe(false);
  });

  it("builds year navigation links with the active year marked", () => {
    const links = diaryYearLinks("bhanu4125", [2026, 2025], 2026);
    expect(links[0]).toEqual({ label: "All years", href: "/bhanu4125/diary", active: false });
    expect(links[1]?.href).toBe("/bhanu4125/diary?year=2026");
    expect(links[1]?.active).toBe(true);
    expect(links[2]?.active).toBe(false);
    const allActive = diaryYearLinks("bhanu4125", [], null);
    expect(allActive[0]?.active).toBe(true);
  });
});

describe("getDiaryPageData", () => {
  it("resolves a member and returns newest-first logs with year navigation", async () => {
    const store = await seedStore();
    const data = await getDiaryPageData("bhanu4125", {
      logStore: store,
      userLookup: createInMemoryDiaryUserLookup({ bhanu4125: USER_ID }),
    });
    expect(data.userFound).toBe(true);
    expect(data.years).toEqual([2026, 2025]);
    expect(data.totalEntries).toBe(3);
    expect(data.logs[0]?.readDate.slice(0, 10)).toBe("2026-02-01");
  });

  it("filters by year while keeping the full year list", async () => {
    const store = await seedStore();
    const data = await getDiaryPageData("bhanu4125", {
      year: 2025,
      logStore: store,
      userLookup: createInMemoryDiaryUserLookup({ bhanu4125: USER_ID }),
    });
    expect(data.logs).toHaveLength(1);
    expect(data.logs[0]?.readDate.slice(0, 10)).toBe("2025-06-01");
    expect(data.years).toEqual([2026, 2025]);
    expect(data.year).toBe(2025);
  });

  it("returns userFound=false for unknown or invalid handles", async () => {
    const store = await seedStore();
    const lookup = createInMemoryDiaryUserLookup({ bhanu4125: USER_ID });
    const unknown = await getDiaryPageData("ghostuser", { logStore: store, userLookup: lookup });
    expect(unknown.userFound).toBe(false);
    expect(unknown.logs).toEqual([]);
    const invalid = await getDiaryPageData("Bad Name!", { logStore: store, userLookup: lookup });
    expect(invalid.userFound).toBe(false);
  });
});
