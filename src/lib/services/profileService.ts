import { connectDatabase } from "@/lib/db/connection";
import { isDatabaseConfigured } from "@/lib/db/config";
import { User, toPublicUser } from "@/lib/db/models/user";
import type { PublicUser } from "@/lib/db/models/user";
import type { PublicActivityEvent } from "@/lib/db/models/activityEvent";
import type { PublicReadingLog } from "@/lib/db/models/readingLog";
import {
  mongoActivityStore,
  type ActivityStore,
} from "@/lib/services/activityService";
import {
  createInMemoryFollowStore,
  mongoFollowStore,
  type FollowStore,
} from "@/lib/services/followService";
import {
  mongoReadingListStore,
  type ReadingListStore,
} from "@/lib/services/listService";
import {
  mongoReadingLogStore,
  type ReadingLogStore,
} from "@/lib/services/readingLogService";
import {
  mongoReviewStore,
  type ReviewStore,
} from "@/lib/services/reviewService";

/**
 * Profile-page data — `/[username]`.
 *
 * Aggregates the member's public profile (from the User document)
 * with live counters computed from their logs, reviews, follows,
 * and lists (never the denormalised stats counters, which can
 * drift). Recent logs and activity feed the backdrop + recents
 * rails. Taste match vs the viewer folds in when signed in.
 */

export { createInMemoryFollowStore };

/** Stats-bar counters (all derived live). */
export interface ProfileStats {
  booksRead: number;
  ratingsGiven: number;
  reviewsWritten: number;
  listsCreated: number;
  followers: number;
  following: number;
  /** Mean rating the member hands out (null when unrated). */
  averageGiven: number | null;
}

/** Pure stats computation from logs + external counts. */
export function computeProfileStats(
  logs: readonly PublicReadingLog[],
  counts: { reviewsWritten: number; listsCreated: number; followers: number; following: number },
): ProfileStats {
  const rated = logs.filter((l) => l.rating !== null);
  return {
    booksRead: new Set(logs.map((l) => l.workId)).size,
    ratingsGiven: rated.length,
    reviewsWritten: counts.reviewsWritten,
    listsCreated: counts.listsCreated,
    followers: counts.followers,
    following: counts.following,
    averageGiven:
      rated.length === 0
        ? null
        : Math.round(
            (rated.reduce((s, l) => s + (l.rating as number), 0) / rated.length) * 10,
          ) / 10,
  };
}

/** Backdrop image for the profile hero (favorite cover first). */
export function profileBackdropUrl(
  user: Pick<PublicUser, "favoriteBooks">,
  recentLogs: readonly PublicReadingLog[],
): string | null {
  const fav = user.favoriteBooks.find((b) => b.coverId !== null);
  if (fav?.coverId) {
    return `https://covers.openlibrary.org/b/id/${fav.coverId}-L.jpg`;
  }
  const logged = recentLogs.find((l) => l.coverImageUrl !== null);
  return logged?.coverImageUrl ?? null;
}

/** Username → public user lookup seam. */
export interface ProfileUserLookup {
  findByUsername(username: string): Promise<PublicUser | null>;
}

/** Page data for one profile. */
export interface ProfilePageData {
  userFound: boolean;
  user: PublicUser | null;
  stats: ProfileStats | null;
  recentLogs: PublicReadingLog[];
  recentActivity: PublicActivityEvent[];
  isSelf: boolean;
  /** Viewer follows this profile? (null when anon/self). */
  viewerFollows: boolean | null;
}

export async function getProfilePageData(
  username: string,
  viewer: { id: string; username?: string } | null,
  options: {
    logStore?: ReadingLogStore;
    reviewStore?: ReviewStore;
    followStore?: FollowStore;
    listStore?: ReadingListStore;
    activityStore?: ActivityStore;
    userLookup?: ProfileUserLookup;
  } = {},
): Promise<ProfilePageData> {
  const userLookup = options.userLookup ?? mongoProfileUserLookup;
  const empty: ProfilePageData = {
    userFound: false,
    user: null,
    stats: null,
    recentLogs: [],
    recentActivity: [],
    isSelf: false,
    viewerFollows: null,
  };

  if (userLookup === mongoProfileUserLookup && !isDatabaseConfigured) {
    return empty;
  }

  const user = await userLookup.findByUsername(username);
  if (user === null) return empty;

  const logStore = options.logStore ?? mongoReadingLogStore;
  const reviewStore = options.reviewStore ?? mongoReviewStore;
  const followStore = options.followStore ?? mongoFollowStore;
  const listStore = options.listStore ?? mongoReadingListStore;
  const activityStore = options.activityStore ?? mongoActivityStore;

  const [logs, reviews, followers, following, lists, activity] = await Promise.all([
    logStore.listByUser(user.id, 1000),
    reviewStore.listByUser(user.id, 1000),
    followStore.listFollowers(user.id, 1000),
    followStore.listFollowing(user.id, 1000),
    listStore.listByOwner(user.id, 1000),
    activityStore.listByActor(user.id, 10),
  ]);

  const isSelf = viewer !== null && viewer.id === user.id;
  const viewerFollows =
    viewer !== null && !isSelf
      ? followers.some((e) => e.followerId === viewer.id)
      : null;

  const sortedLogs = [...logs].sort(
    (a, b) => Date.parse(b.readDate) - Date.parse(a.readDate),
  );

  return {
    userFound: true,
    user,
    stats: computeProfileStats(logs, {
      reviewsWritten: reviews.length,
      listsCreated: lists.length,
      followers: followers.length,
      following: following.length,
    }),
    recentLogs: sortedLogs.slice(0, 5),
    recentActivity: activity,
    isSelf,
    viewerFollows,
  };
}

/** Mongoose-backed profile lookup. */
export const mongoProfileUserLookup: ProfileUserLookup = {
  async findByUsername(username) {
    await connectDatabase();
    const doc = await User.findOne({ username });
    return doc ? toPublicUser(doc) : null;
  },
};

/** In-memory lookup for tests. */
export function createInMemoryProfileLookup(
  users: readonly PublicUser[],
): ProfileUserLookup {
  const map = new Map(users.map((u) => [u.username, u]));
  return {
    async findByUsername(username) {
      return map.get(username) ?? null;
    },
  };
}
