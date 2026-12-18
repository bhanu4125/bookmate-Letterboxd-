import { isDatabaseConfigured } from "@/lib/db/config";
import type { PublicFollow } from "@/lib/db/models/follow";
import {
  createInMemoryDiaryUserLookup,
  mongoDiaryUserLookup,
  type DiaryUserLookup,
} from "@/lib/services/diaryService";
import {
  createInMemoryFollowStore,
  listFollowers,
  listFollowing,
  mongoFollowStore,
  type FollowStore,
} from "@/lib/services/followService";
import {
  mongoReadingLogStore,
  type ReadingLogStore,
} from "@/lib/services/readingLogService";
import {
  TasteMatchCalculator,
  type TasteMatchResult,
} from "@/lib/services/tasteMatchService";

/**
 * Network page data — `/[username]/network`.
 *
 * One member's followers and following lists plus, when a signed-in
 * viewer looks at someone else's network, the viewer's taste match
 * to the profile owner (the "compatibility" number Letterboxd shows
 * on member pages). Privacy: private accounts would hide this —
 * Bookmate profiles are public by default, so lists are world-
 * readable; the taste match is only computed for the viewer.
 */

export type NetworkTab = "followers" | "following";

/** Parses the `?tab=` param. */
export function parseNetworkTab(raw: string | string[] | undefined): NetworkTab {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return value === "following" ? "following" : "followers";
}

/** Page data for one member's network. */
export interface NetworkPageData {
  username: string;
  userFound: boolean;
  userId: string | null;
  tab: NetworkTab;
  followers: PublicFollow[];
  following: PublicFollow[];
  followersCount: number;
  followingCount: number;
  /** Viewer's taste match to this member (null: anon/self/thin). */
  tasteMatch: TasteMatchResult | null;
}

export async function getNetworkPageData(
  username: string,
  viewer: { id: string } | null,
  options: {
    tab?: NetworkTab;
    followStore?: FollowStore;
    logStore?: ReadingLogStore;
    userLookup?: DiaryUserLookup;
  } = {},
): Promise<NetworkPageData> {
  const tab = options.tab ?? "followers";
  const followStore = options.followStore ?? mongoFollowStore;
  const userLookup = options.userLookup ?? mongoDiaryUserLookup;

  const empty: NetworkPageData = {
    username,
    userFound: false,
    userId: null,
    tab,
    followers: [],
    following: [],
    followersCount: 0,
    followingCount: 0,
    tasteMatch: null,
  };

  if (
    followStore === mongoFollowStore &&
    options.userLookup === undefined &&
    !isDatabaseConfigured
  ) {
    return empty;
  }

  const userId = await userLookup.findUserIdByUsername(username);
  if (userId === null) return empty;

  const [followers, following] = await Promise.all([
    listFollowers(userId, 200, followStore),
    listFollowing(userId, 200, followStore),
  ]);

  let tasteMatch: TasteMatchResult | null = null;
  if (viewer !== null && viewer.id !== userId) {
    tasteMatch = await new TasteMatchCalculator(
      options.logStore ?? mongoReadingLogStore,
    ).compare(viewer.id, userId);
  }

  return {
    username,
    userFound: true,
    userId,
    tab,
    followers,
    following,
    followersCount: followers.length,
    followingCount: following.length,
    tasteMatch,
  };
}

/** Test/dev lookup factory. */
export function createNetworkLookup(
  usernames: Record<string, string>,
): DiaryUserLookup {
  return createInMemoryDiaryUserLookup(usernames);
}

export { createInMemoryFollowStore };
