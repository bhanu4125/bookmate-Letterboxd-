import { describe, expect, it } from "vitest";

import { computeChallengeProgress } from "@/lib/services/challengeService";
import { parseCsv } from "@/lib/services/csvParser";
import { runLibraryImport } from "@/lib/services/importRunner";
import { mapGoodreadsRows } from "@/lib/services/importers/goodreads";
import { createInMemoryReadingLogStore } from "@/lib/services/readingLogService";
import { computeRecommendations } from "@/lib/services/recommendationEngine";
import { createInMemoryReviewStore } from "@/lib/services/reviewService";
import { computeReadingStats } from "@/lib/services/statsService";
import { computeTasteMatch } from "@/lib/services/tasteMatchService";
import { createInMemoryWatchlistStore } from "@/lib/services/watchlistService";

const GOODREADS_FIXTURE = [
  "Title,Author,My Rating,Date Read,Exclusive Shelf,Bookshelves,My Review",
  'Dune,Frank Herbert,5,2026/01/12,read,"sci-fi, classic",Desert masterpiece.',
  "1984,George Orwell,4,2026/02/03,read,classics,Chilling.",
  "The Hobbit,J.R.R. Tolkien,4.5,2026/03/15,read,fantasy,Cozy adventure.",
  "Piranesi,Susanna Clarke,0,2026/04/01,to-read,fantasy,",
].join("\n");

describe("cross-service integration flows", () => {
  it("flows CSV import -> logs/watchlist -> stats -> challenges -> recommendations", async () => {
    const logStore = createInMemoryReadingLogStore();
    const reviewStore = createInMemoryReviewStore();
    const watchlistStore = createInMemoryWatchlistStore();

    const parsed = parseCsv(GOODREADS_FIXTURE);
    const mapped = mapGoodreadsRows(parsed.rows);

    const user = { id: "u_alice", username: "alice" };
    const importSummary = await runLibraryImport(
      user,
      { mode: "commit", rows: mapped },
      { logStore, reviewStore, watchlistStore },
    );
    expect(importSummary.importedLogs).toBe(3);
    expect(importSummary.importedWatchlist).toBe(0); // Piranesi not in starter shelf -> error
    expect(importSummary.errors).toHaveLength(1);

    const logs = await logStore.listByUser("u_alice", 100);
    const stats = computeReadingStats(logs, { year: 2026 });
    expect(stats.totalLogs).toBe(3);
    expect(stats.reviewedCount).toBe(3);
    expect(stats.averageRating).toBe(4.5);

    const progress = computeChallengeProgress(
      6,
      stats.totalLogs,
      2026,
      new Date("2026-07-02T12:00:00Z"),
    );
    expect(progress.percent).toBe(50);

    const recs = computeRecommendations({
      userLogs: logs,
      favoriteGenres: ["science-fiction"],
      limit: 5,
    });
    expect(recs).toHaveLength(5);
    expect(recs.some((r) => r.title === "Dune")).toBe(false);
  });

  it("computes TasteMatch compatibility across two imported readers", async () => {
    const logStore = createInMemoryReadingLogStore();
    const reviewStore = createInMemoryReviewStore();
    const watchlistStore = createInMemoryWatchlistStore();

    const rowsA = mapGoodreadsRows(parseCsv(GOODREADS_FIXTURE).rows);
    const rowsB = mapGoodreadsRows(parseCsv(GOODREADS_FIXTURE).rows);

    await runLibraryImport(
      { id: "u_a", username: "reader_a" },
      { mode: "commit", rows: rowsA },
      { logStore, reviewStore, watchlistStore },
    );
    await runLibraryImport(
      { id: "u_b", username: "reader_b" },
      { mode: "commit", rows: rowsB },
      { logStore, reviewStore, watchlistStore },
    );

    const match = await computeTasteMatch("u_a", "u_b", logStore);
    expect(match.commonBooks).toBe(3);
    expect(match.score).toBe(100);
    expect(match.tier).toBe("Kindred spirits");
  });
});
