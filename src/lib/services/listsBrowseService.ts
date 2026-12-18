import { isDatabaseConfigured } from "@/lib/db/config";
import type { PublicReadingList } from "@/lib/db/models/readingList";
import {
  listPublicLists,
  mongoReadingListStore,
  type ReadingListStore,
} from "@/lib/services/listService";

/**
 * Lists browse service — the data behind `/lists`.
 *
 * Public lists sorted by likes ("popular"), newest, or title. With
 * no database configured the page renders an honest empty state
 * (the same degradation the diary page uses); sorting is a pure
 * helper so the choice is testable without a store.
 */

export type ListsSort = "popular" | "recent" | "title" | "cloned";

export const LISTS_SORTS: readonly ListsSort[] = [
  "popular",
  "recent",
  "title",
  "cloned",
];

/** Parses the `?sort=` param, defaulting to popularity. */
export function parseListsSort(raw: string | string[] | undefined): ListsSort {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return LISTS_SORTS.includes(value as ListsSort) ? (value as ListsSort) : "popular";
}

/** Sorts public lists by the chosen key (stable, non-mutating). */
export function sortLists(
  lists: readonly PublicReadingList[],
  sort: ListsSort,
): PublicReadingList[] {
  const sorted = [...lists];
  switch (sort) {
    case "recent":
      return sorted.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
    case "title":
      return sorted.sort((a, b) => a.title.localeCompare(b.title));
    case "cloned":
      return sorted.sort(
        (a, b) => b.clonesCount - a.clonesCount || b.likesCount - a.likesCount,
      );
    case "popular":
    default:
      return sorted.sort(
        (a, b) => b.likesCount - a.likesCount || Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
      );
  }
}

/** Sort-tab helpers for the browse header. */
export function listsSortLinks(
  active: ListsSort,
): { sort: ListsSort; label: string; href: string; active: boolean }[] {
  const labels: Record<ListsSort, string> = {
    popular: "Popular",
    recent: "Recent",
    title: "Title A–Z",
    cloned: "Most cloned",
  };
  return LISTS_SORTS.map((sort) => ({
    sort,
    label: labels[sort],
    href: sort === "popular" ? "/lists" : `/lists?sort=${sort}`,
    active: sort === active,
  }));
}

/** Curated picks: highly-liked, well-filled public lists. */
export function curatedLists(lists: readonly PublicReadingList[]): PublicReadingList[] {
  return lists
    .filter((l) => l.likesCount >= 5 && l.entryCount >= 3)
    .sort((a, b) => b.likesCount - a.likesCount)
    .slice(0, 6);
}

/** Page data for `/lists`. */
export interface ListsPageData {
  lists: PublicReadingList[];
  curated: PublicReadingList[];
  sort: ListsSort;
  total: number;
}

export async function getListsPageData(
  sort: ListsSort = "popular",
  store: ReadingListStore = mongoReadingListStore,
  limit = 60,
): Promise<ListsPageData> {
  if (!isDatabaseConfigured && store === mongoReadingListStore) {
    return { lists: [], curated: [], sort, total: 0 };
  }
  const publicLists = await listPublicLists(limit, store);
  return {
    lists: sortLists(publicLists, sort),
    curated: curatedLists(publicLists),
    sort,
    total: publicLists.length,
  };
}
