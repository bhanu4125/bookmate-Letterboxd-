import { isDatabaseConfigured } from "@/lib/db/config";
import type { PublicReadingList } from "@/lib/db/models/readingList";
import {
  mongoReadingListStore,
  type ReadingListStore,
} from "@/lib/services/listService";
import {
  mongoLikeStore,
  type LikeStore,
} from "@/lib/services/likeService";
import {
  createInMemoryDiaryUserLookup,
  mongoDiaryUserLookup,
  type DiaryUserLookup,
} from "@/lib/services/diaryService";

/**
 * User-lists data — `/[username]/lists`.
 *
 * "Created" shows the member's own lists (private ones only to
 * themselves); "Liked" resolves the lists they hearted through the
 * polymorphic Like store, keeping only lists visible to the viewer.
 * Without a database both tabs render honest empty states.
 */

export type UserListsTab = "created" | "liked";

/** Parses the `?tab=` param. */
export function parseUserListsTab(raw: string | string[] | undefined): UserListsTab {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return value === "liked" ? "liked" : "created";
}

/** Page data for one member's lists. */
export interface UserListsPageData {
  username: string;
  userFound: boolean;
  tab: UserListsTab;
  created: PublicReadingList[];
  liked: PublicReadingList[];
  /** Whether the viewer is looking at their own lists page. */
  isSelf: boolean;
}

export async function getUserListsPageData(
  username: string,
  viewer: { id: string } | null,
  options: {
    tab?: UserListsTab;
    listStore?: ReadingListStore;
    likeStore?: LikeStore;
    userLookup?: DiaryUserLookup;
  } = {},
): Promise<UserListsPageData> {
  const tab = options.tab ?? "created";
  const listStore = options.listStore ?? mongoReadingListStore;
  const likeStore = options.likeStore ?? mongoLikeStore;
  const userLookup = options.userLookup ?? mongoDiaryUserLookup;

  const usingDefaultStores =
    listStore === mongoReadingListStore && options.userLookup === undefined;
  if (usingDefaultStores && !isDatabaseConfigured) {
    return {
      username,
      userFound: false,
      tab,
      created: [],
      liked: [],
      isSelf: false,
    };
  }

  const userId = await userLookup.findUserIdByUsername(username);
  if (userId === null) {
    return { username, userFound: false, tab, created: [], liked: [], isSelf: false };
  }

  const isSelf = viewer !== null && viewer.id === userId;
  const mine = await listStore.listByOwner(userId, 100);
  const created = isSelf
    ? mine
    : mine.filter((l) => l.visibility === "public");

  const likedIds = (
    await likeStore.listByUser(userId, "list", 100)
  ).map((like) => like.targetId);
  const liked: PublicReadingList[] = [];
  for (const id of likedIds) {
    const list = await listStore.findById(id);
    if (list === null) continue;
    if (list.visibility === "private" && list.ownerId !== viewer?.id) {
      continue;
    }
    liked.push(list);
  }

  return { username, userFound: true, tab, created, liked, isSelf };
}

/** In-memory lookup factory re-exported for tests/callers. */
export function createUserListsLookup(
  usernames: Record<string, string>,
): DiaryUserLookup {
  return createInMemoryDiaryUserLookup(usernames);
}
