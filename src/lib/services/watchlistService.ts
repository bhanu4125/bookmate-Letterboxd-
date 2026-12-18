import { connectDatabase } from "@/lib/db/connection";
import { isDatabaseConfigured } from "@/lib/db/config";
import {
  WatchlistItem,
  toPublicWatchlistItem,
  type PublicWatchlistItem,
} from "@/lib/db/models/watchlistItem";
import {
  mongoProfileUserLookup,
  type ProfileUserLookup,
} from "@/lib/services/profileService";
import type { WatchlistAddInput } from "@/lib/validators/watchlist";

/**
 * Watchlist (Want-to-Read) service.
 *
 * Pure sort/filter helpers power both the API and the `/[username]/watchlist`
 * server page; persistence sits behind `WatchlistStore` so tests run
 * against an in-memory store without a live Mongo instance.
 */

export type WatchlistSort = "added" | "title" | "year-desc" | "priority";

export const WATCHLIST_SORTS: readonly WatchlistSort[] = [
  "added",
  "priority",
  "title",
  "year-desc",
];

/** Input handed to the store on insert/upsert. */
export interface NewWatchlistItem {
  userId: string;
  username: string;
  workId: string;
  title: string;
  authors: string[];
  coverId: number | null;
  coverImageUrl: string | null;
  firstPublishYear: number | null;
  priority: "high" | "normal";
  note: string;
  addedAt: Date;
}

/** Persistence seam for watchlist items. */
export interface WatchlistStore {
  listByUser(userId: string, limit?: number): Promise<PublicWatchlistItem[]>;
  findByUserAndWork(
    userId: string,
    workId: string,
  ): Promise<PublicWatchlistItem | null>;
  upsert(record: NewWatchlistItem): Promise<PublicWatchlistItem>;
  remove(userId: string, workId: string): Promise<boolean>;
  countByUser(userId: string): Promise<number>;
}

/** Parses `?sort=` with fallback to recently added. */
export function parseWatchlistSort(
  raw: string | string[] | undefined,
): WatchlistSort {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return WATCHLIST_SORTS.includes(value as WatchlistSort)
    ? (value as WatchlistSort)
    : "added";
}

/** Sorts watchlist entries deterministically. */
export function sortWatchlistItems(
  items: readonly PublicWatchlistItem[],
  sort: WatchlistSort,
): PublicWatchlistItem[] {
  const copy = [...items];
  switch (sort) {
    case "title":
      return copy.sort((a, b) => a.title.localeCompare(b.title));
    case "year-desc":
      return copy.sort(
        (a, b) =>
          (b.firstPublishYear ?? -Infinity) - (a.firstPublishYear ?? -Infinity) ||
          Date.parse(b.addedAt) - Date.parse(a.addedAt),
      );
    case "priority":
      return copy.sort((a, b) => {
        const pa = a.priority === "high" ? 0 : 1;
        const pb = b.priority === "high" ? 0 : 1;
        return pa - pb || Date.parse(b.addedAt) - Date.parse(a.addedAt);
      });
    case "added":
    default:
      return copy.sort((a, b) => Date.parse(b.addedAt) - Date.parse(a.addedAt));
  }
}

/** Filters watchlist entries by title or author query. */
export function filterWatchlistItems(
  items: readonly PublicWatchlistItem[],
  query: string,
): PublicWatchlistItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...items];
  return items.filter(
    (item) =>
      item.title.toLowerCase().includes(q) ||
      item.authors.some((author) => author.toLowerCase().includes(q)),
  );
}

/** Builds sort links for `/[username]/watchlist`. */
export function watchlistSortLinks(
  username: string,
  activeSort: WatchlistSort,
): { sort: WatchlistSort; label: string; href: string; active: boolean }[] {
  const labels: Record<WatchlistSort, string> = {
    added: "Recently added",
    priority: "Priority",
    title: "Title",
    "year-desc": "Newest books",
  };
  return WATCHLIST_SORTS.map((sort) => ({
    sort,
    label: labels[sort],
    href: `/${username}/watchlist?sort=${sort}`,
    active: sort === activeSort,
  }));
}

/** In-memory store for deterministic unit & API tests. */
export function createInMemoryWatchlistStore(
  initial: readonly PublicWatchlistItem[] = [],
): WatchlistStore {
  const items = new Map<string, PublicWatchlistItem>();
  let seq = 1;
  for (const item of initial) {
    items.set(`${item.userId}:${item.workId}`, {
      ...item,
      authors: [...item.authors],
    });
  }

  return {
    async listByUser(userId, limit = 200) {
      return [...items.values()]
        .filter((entry) => entry.userId === userId)
        .sort((a, b) => Date.parse(b.addedAt) - Date.parse(a.addedAt))
        .slice(0, limit);
    },
    async findByUserAndWork(userId, workId) {
      return items.get(`${userId}:${workId}`) ?? null;
    },
    async upsert(record) {
      const key = `${record.userId}:${record.workId}`;
      const existing = items.get(key);
      const next: PublicWatchlistItem = {
        id: existing?.id ?? `wl_${seq++}`,
        userId: record.userId,
        username: record.username.toLowerCase(),
        workId: record.workId,
        title: record.title,
        authors: [...record.authors],
        coverId: record.coverId,
        coverImageUrl: record.coverImageUrl,
        firstPublishYear: record.firstPublishYear,
        priority: record.priority,
        note: record.note,
        addedAt: (existing ? new Date(existing.addedAt) : record.addedAt).toISOString(),
      };
      items.set(key, next);
      return next;
    },
    async remove(userId, workId) {
      return items.delete(`${userId}:${workId}`);
    },
    async countByUser(userId) {
      let count = 0;
      for (const entry of items.values()) {
        if (entry.userId === userId) count += 1;
      }
      return count;
    },
  };
}

/** Mongoose-backed production watchlist store. */
export const mongoWatchlistStore: WatchlistStore = {
  async listByUser(userId, limit = 200) {
    if (!isDatabaseConfigured) return [];
    await connectDatabase();
    const docs = await WatchlistItem.find({ userId })
      .sort({ addedAt: -1 })
      .limit(limit);
    return docs.map(toPublicWatchlistItem);
  },
  async findByUserAndWork(userId, workId) {
    if (!isDatabaseConfigured) return null;
    await connectDatabase();
    const doc = await WatchlistItem.findOne({ userId, workId });
    return doc ? toPublicWatchlistItem(doc) : null;
  },
  async upsert(record) {
    await connectDatabase();
    const doc = await WatchlistItem.findOneAndUpdate(
      { userId: record.userId, workId: record.workId },
      {
        $set: {
          username: record.username.toLowerCase(),
          title: record.title,
          authors: record.authors,
          coverId: record.coverId,
          coverImageUrl: record.coverImageUrl,
          firstPublishYear: record.firstPublishYear,
          priority: record.priority,
          note: record.note,
        },
        $setOnInsert: {
          addedAt: record.addedAt,
        },
      },
      { upsert: true, new: true, runValidators: true },
    );
    return toPublicWatchlistItem(doc);
  },
  async remove(userId, workId) {
    if (!isDatabaseConfigured) return false;
    await connectDatabase();
    const res = await WatchlistItem.deleteOne({ userId, workId });
    return res.deletedCount > 0;
  },
  async countByUser(userId) {
    if (!isDatabaseConfigured) return 0;
    await connectDatabase();
    return WatchlistItem.countDocuments({ userId });
  },
};

/** Adds or updates a book on the member's Want-to-Read shelf. */
export async function addToWatchlist(
  user: { id: string; username: string },
  input: WatchlistAddInput,
  store: WatchlistStore = mongoWatchlistStore,
): Promise<PublicWatchlistItem> {
  return store.upsert({
    userId: user.id,
    username: user.username,
    workId: input.book.workId,
    title: input.book.title,
    authors: [...input.book.authors],
    coverId: input.book.coverId,
    coverImageUrl: input.book.coverImageUrl,
    firstPublishYear: input.book.firstPublishYear,
    priority: input.priority ?? "normal",
    note: input.note ?? "",
    addedAt: new Date(),
  });
}

/** Removes a work from the member's Want-to-Read shelf. */
export async function removeFromWatchlist(
  userId: string,
  workId: string,
  store: WatchlistStore = mongoWatchlistStore,
): Promise<boolean> {
  return store.remove(userId, workId);
}

/** Toggles a work on the member's Want-to-Read shelf. */
export async function toggleWatchlistItem(
  user: { id: string; username: string },
  book: WatchlistAddInput["book"],
  store: WatchlistStore = mongoWatchlistStore,
): Promise<{
  inWatchlist: boolean;
  item: PublicWatchlistItem | null;
  count: number;
}> {
  const existing = await store.findByUserAndWork(user.id, book.workId);
  if (existing) {
    await store.remove(user.id, book.workId);
    const count = await store.countByUser(user.id);
    return { inWatchlist: false, item: null, count };
  }
  const item = await addToWatchlist(
    user,
    { book, priority: "normal", note: "" },
    store,
  );
  const count = await store.countByUser(user.id);
  return { inWatchlist: true, item, count };
}

/** Page data for `/[username]/watchlist`. */
export interface WatchlistPageData {
  userFound: boolean;
  isSelf: boolean;
  isPrivate: boolean;
  items: PublicWatchlistItem[];
  totalCount: number;
}

export async function getWatchlistPageData(
  username: string,
  viewer: { id: string; username?: string } | null,
  options: {
    sort?: WatchlistSort;
    query?: string;
    store?: WatchlistStore;
    userLookup?: ProfileUserLookup;
  } = {},
): Promise<WatchlistPageData> {
  const userLookup = options.userLookup ?? mongoProfileUserLookup;
  const store = options.store ?? mongoWatchlistStore;
  const user = await userLookup.findByUsername(username);
  if (!user) {
    return {
      userFound: false,
      isSelf: false,
      isPrivate: false,
      items: [],
      totalCount: 0,
    };
  }
  const isSelf = viewer !== null && viewer.id === user.id;
  if (user.privacy.isPrivate && !isSelf) {
    return {
      userFound: true,
      isSelf: false,
      isPrivate: true,
      items: [],
      totalCount: 0,
    };
  }

  const allItems = await store.listByUser(user.id);
  const filtered = filterWatchlistItems(allItems, options.query ?? "");
  const sorted = sortWatchlistItems(filtered, options.sort ?? "added");

  return {
    userFound: true,
    isSelf,
    isPrivate: false,
    items: sorted,
    totalCount: allItems.length,
  };
}
