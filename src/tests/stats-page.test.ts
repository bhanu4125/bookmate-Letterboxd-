import { describe, expect, it } from "vitest";

import {
  parseStatsYear,
  statsYearLinks,
} from "@/lib/services/statsService";

describe("stats page helpers", () => {
  it("parses valid year query params and rejects invalid ones", () => {
    expect(parseStatsYear("2026")).toBe(2026);
    expect(parseStatsYear(["2025", "2024"])).toBe(2025);
    expect(parseStatsYear("all")).toBeNull();
    expect(parseStatsYear("1800")).toBeNull();
    expect(parseStatsYear(undefined)).toBeNull();
  });

  it("builds All-Time and per-year navigation links", () => {
    const links = statsYearLinks("bhanu", [2026, 2025], 2026);
    expect(links).toEqual([
      { label: "All-Time", href: "/bhanu/stats", active: false },
      { label: "2026", href: "/bhanu/stats?year=2026", active: true },
      { label: "2025", href: "/bhanu/stats?year=2025", active: false },
    ]);
  });
});
