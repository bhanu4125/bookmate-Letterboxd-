import type { ImportRunSummary } from "@/components/import/ImportProgressTracker";
import { ApiError } from "@/lib/api";
import { STARTER_SHELF } from "@/lib/catalog/starterShelf";
import {
  mongoReadingLogStore,
  parseReadDate,
  type ReadingLogStore,
} from "@/lib/services/readingLogService";
import {
  createLogAndReview,
  mongoReviewStore,
  type ReviewStore,
} from "@/lib/services/reviewService";
import {
  addToWatchlist,
  mongoWatchlistStore,
  type WatchlistStore,
} from "@/lib/services/watchlistService";
import type { BookSnapshotInput } from "@/lib/validators/logs";
import type { ImportRequestInput } from "@/lib/validators/import";

/**
 * Batch library import runner (`dry-run` and `commit`).
 */

export interface ImportBookResolver {
  resolve(row: ImportRequestInput["rows"][number]): Promise<BookSnapshotInput | null>;
}

/** Resolves rows against the curated starter catalog by normalized title (+ author). */
export const starterBookResolver: ImportBookResolver = {
  async resolve(row) {
    const titleLower = row.title.trim().toLowerCase();
    const match = STARTER_SHELF.find(
      (b) => b.title.toLowerCase() === titleLower,
    );
    if (!match) return null;
    return {
      workId: match.workId,
      title: match.title,
      authors: [match.author],
      coverId: match.coverId,
      coverImageUrl: null,
      firstPublishYear: null,
    };
  },
};

export interface ImportRunnerDeps {
  resolver?: ImportBookResolver;
  logStore?: ReadingLogStore;
  reviewStore?: ReviewStore;
  watchlistStore?: WatchlistStore;
}

function defaultIsoToday(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function runLibraryImport(
  user: { id: string; username: string },
  input: ImportRequestInput,
  deps: ImportRunnerDeps = {},
): Promise<ImportRunSummary> {
  const resolver = deps.resolver ?? starterBookResolver;
  const logStore = deps.logStore ?? mongoReadingLogStore;
  const reviewStore = deps.reviewStore ?? mongoReviewStore;
  const watchlistStore = deps.watchlistStore ?? mongoWatchlistStore;

  let matched = 0;
  let importedLogs = 0;
  let importedWatchlist = 0;
  let skipped = 0;
  const errors: ImportRunSummary["errors"] = [];

  for (const row of input.rows) {
    const book = await resolver.resolve(row);
    if (!book) {
      errors.push({
        rowNumber: row.rowNumber,
        title: row.title,
        reason: "Could not match book in catalog",
      });
      continue;
    }

    matched += 1;

    if (row.shelf === "to-read") {
      const existingWatch = await watchlistStore.findByUserAndWork(
        user.id,
        book.workId,
      );
      if (existingWatch) {
        skipped += 1;
        continue;
      }
      if (input.mode === "commit") {
        await addToWatchlist(
          user,
          { book, priority: "normal", note: "" },
          watchlistStore,
        );
      }
      importedWatchlist += 1;
      continue;
    }

    const readDateStr = row.readDate ?? defaultIsoToday();
    const readDate = parseReadDate(readDateStr);
    const existingLog = await logStore.findDuplicate(
      user.id,
      book.workId,
      readDate,
      row.isRewatch,
    );
    if (existingLog) {
      skipped += 1;
      continue;
    }

    if (input.mode === "commit") {
      try {
        await createLogAndReview(
          user,
          {
            book,
            readDate: readDateStr,
            isRewatch: row.isRewatch,
            rating: row.rating,
            liked: row.rating !== null && row.rating >= 4,
            tags: row.tags,
            review: row.review,
            containsSpoiler: row.containsSpoiler,
          },
          logStore,
          reviewStore,
        );
      } catch (err) {
        if (err instanceof ApiError && err.code === "CONFLICT") {
          skipped += 1;
          continue;
        }
        throw err;
      }
    }

    importedLogs += 1;
  }

  return {
    mode: input.mode,
    totalRows: input.rows.length,
    matched,
    importedLogs,
    importedWatchlist,
    skipped,
    errors,
  };
}
