import { isDatabaseConfigured } from "@/lib/db/config";
import type { PublicReadingList } from "@/lib/db/models/readingList";
import {
  getListBySlug,
  listCompletion,
  type ReadingListStore,
} from "@/lib/services/listService";
import type { ReadingLogStore } from "@/lib/services/readingLogService";

/**
 * List-detail data — `/list/[slug]` grid view.
 *
 * Resolves the list (private lists 404 for non-owners via the list
 * service) and, for a signed-in viewer, their read-work set so the
 * page can show completion ("You've read 7 of 12"). Pure helpers
 * for rank badges and completion copy live here for the page/tests.
 */

/** Rank badge label for a positional entry, or `null` when unranked. */
export function rankLabel(index: number, ranked: boolean): string | null {
  if (!ranked) return null;
  return `#${index + 1}`;
}

/** Completion callout copy, e.g. `You've read 7 of 12 books (58.3%)`. */
export function completionCopy(
  completion: { read: number; total: number; percent: number },
): string {
  if (completion.total === 0) return "This list is empty";
  if (completion.read === 0) return `You haven't read any of these yet`;
  return `You've read ${completion.read} of ${completion.total} books (${completion.percent}%)`;
}

/** Page data for one list + optional viewer completion. */
export interface ListDetailData {
  list: PublicReadingList;
  completion: { read: number; total: number; percent: number } | null;
  isOwner: boolean;
}

/**
 * Loads detail data. Without a database the detail lookup cannot
 * resolve a slug; callers (the page) treat the thrown 404 honestly.
 * `readWorkIds` is injected by the page from the viewer's logs.
 */
export async function getListDetailData(
  slug: string,
  viewer: { id: string } | null,
  options: {
    store?: ReadingListStore;
    readWorkIds?: ReadonlySet<string> | readonly string[];
    logStore?: ReadingLogStore;
  } = {},
): Promise<ListDetailData> {
  const list = await getListBySlug(slug, viewer?.id ?? null, options.store);

  let completion: ListDetailData["completion"] = null;
  if (viewer !== null) {
    let readIds = options.readWorkIds;
    if (readIds === undefined && options.logStore !== undefined) {
      const logs = await options.logStore.listByUser(viewer.id, 1000);
      readIds = logs.map((l) => l.workId);
    }
    if (readIds !== undefined) {
      completion = listCompletion(list, readIds);
    }
  }

  return { list, completion, isOwner: viewer !== null && viewer.id === list.ownerId };
}

/** Whether detail lookups can succeed in this environment. */
export function isListDetailAvailable(): boolean {
  return isDatabaseConfigured;
}
