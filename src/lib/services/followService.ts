import { ApiError } from "@/lib/api";
import { connectDatabase } from "@/lib/db/connection";
import { Follow, toPublicFollow } from "@/lib/db/models/follow";
import type { PublicFollow } from "@/lib/db/models/follow";
import {
  mongoActivityStore,
  recordActivity,
  type ActivityStore,
} from "@/lib/services/activityService";
import {
  notifyFromActivityEvent,
  type NotificationStore,
} from "@/lib/services/notificationService";

/**
 * Follow service — the social graph's edges.
 *
 * Toggle semantics (follow ⇄ unfollow in one call) with a friendly
 * self-follow rejection, an activity event on new follows, and
 * follower/following listings drawn from denormalised usernames.
 * Counts are edge counts from the store, so they can never drift
 * from the graph itself.
 */

/** Record handed to the store on insert. */
export interface NewFollow {
  followerId: string;
  followerUsername: string;
  followingId: string;
  followingUsername: string;
}

/** Persistence seam for follow edges. */
export interface FollowStore {
  insert(record: NewFollow): Promise<PublicFollow>;
  find(followerId: string, followingId: string): Promise<PublicFollow | null>;
  remove(followId: string): Promise<boolean>;
  listFollowers(followingId: string, limit: number): Promise<PublicFollow[]>;
  listFollowing(followerId: string, limit: number): Promise<PublicFollow[]>;
  countFollowers(followingId: string): Promise<number>;
  countFollowing(followerId: string): Promise<number>;
}

/** Toggle outcome with fresh counts for optimistic UI. */
export interface FollowToggleResult {
  following: boolean;
  followersCount: number;
  followingCount: number;
}

/**
 * Toggles `follower → target`. Following records a `user-followed`
 * activity event addressed to the target; unfollowing records none.
 */
export async function toggleFollow(
  follower: { id: string; username: string },
  target: { id: string; username: string },
  store: FollowStore = mongoFollowStore,
  activityStore: ActivityStore = mongoActivityStore,
  notificationStore?: NotificationStore,
): Promise<FollowToggleResult> {
  if (follower.id === target.id) {
    throw new ApiError("BAD_REQUEST", "You cannot follow yourself");
  }

  const existing = await store.find(follower.id, target.id);
  let following: boolean;
  if (existing !== null) {
    await store.remove(existing.id);
    following = false;
  } else {
    await store.insert({
      followerId: follower.id,
      followerUsername: follower.username,
      followingId: target.id,
      followingUsername: target.username,
    });
    following = true;
    const event = await recordActivity(
      {
        type: "user-followed",
        actorId: follower.id,
        actorUsername: follower.username,
        subjectId: target.id,
        subjectType: "user",
        subjectTitle: target.username,
        recipientId: target.id,
      },
      activityStore,
    );
    if (notificationStore !== undefined) {
      try {
        await notifyFromActivityEvent(event, notificationStore);
      } catch {
        // Best-effort inbox fan-out.
      }
    }
  }

  return {
    following,
    followersCount: await store.countFollowers(target.id),
    followingCount: await store.countFollowing(follower.id),
  };
}

/** Whether `followerId` currently follows `followingId`. */
export async function isFollowing(
  followerId: string,
  followingId: string,
  store: FollowStore = mongoFollowStore,
): Promise<boolean> {
  return (await store.find(followerId, followingId)) !== null;
}

/** Followers of a member, newest first. */
export async function listFollowers(
  userId: string,
  limit = 100,
  store: FollowStore = mongoFollowStore,
): Promise<PublicFollow[]> {
  const edges = await store.listFollowers(userId, limit);
  return [...edges].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

/** Members a user follows, newest first. */
export async function listFollowing(
  userId: string,
  limit = 100,
  store: FollowStore = mongoFollowStore,
): Promise<PublicFollow[]> {
  const edges = await store.listFollowing(userId, limit);
  return [...edges].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

/** Ids of everyone `userId` follows (feed fan-out input). */
export async function followingIds(
  userId: string,
  store: FollowStore = mongoFollowStore,
  limit = 1000,
): Promise<string[]> {
  const edges = await store.listFollowing(userId, limit);
  return edges.map((e) => e.followingId);
}

// ── Stores ────────────────────────────────────────────────────────

let sequence = 0;

/** Deterministic in-memory store for tests. */
export function createInMemoryFollowStore(seed: PublicFollow[] = []): FollowStore {
  const rows = new Map<string, PublicFollow>(seed.map((f) => [f.id, f]));
  return {
    async insert(record) {
      sequence += 1;
      const follow: PublicFollow = {
        id: `follow-${sequence.toString(36)}`,
        followerId: record.followerId,
        followerUsername: record.followerUsername,
        followingId: record.followingId,
        followingUsername: record.followingUsername,
        // +sequence keeps same-millisecond inserts strictly ordered.
        createdAt: new Date(Date.now() + sequence).toISOString(),
      };
      rows.set(follow.id, follow);
      return follow;
    },
    async find(followerId, followingId) {
      for (const edge of rows.values()) {
        if (edge.followerId === followerId && edge.followingId === followingId) return edge;
      }
      return null;
    },
    async remove(followId) {
      return rows.delete(followId);
    },
    async listFollowers(followingId, limit) {
      return [...rows.values()]
        .filter((e) => e.followingId === followingId)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
        .slice(0, limit);
    },
    async listFollowing(followerId, limit) {
      return [...rows.values()]
        .filter((e) => e.followerId === followerId)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
        .slice(0, limit);
    },
    async countFollowers(followingId) {
      return [...rows.values()].filter((e) => e.followingId === followingId).length;
    },
    async countFollowing(followerId) {
      return [...rows.values()].filter((e) => e.followerId === followerId).length;
    },
  };
}

/** Mongoose-backed store used by API routes and server pages. */
export const mongoFollowStore: FollowStore = {
  async insert(record) {
    await connectDatabase();
    const doc = await Follow.create(record);
    return toPublicFollow(doc);
  },
  async find(followerId, followingId) {
    await connectDatabase();
    const doc = await Follow.findOne({ followerId, followingId });
    return doc ? toPublicFollow(doc) : null;
  },
  async remove(followId) {
    await connectDatabase();
    const result = await Follow.findByIdAndDelete(followId);
    return result !== null;
  },
  async listFollowers(followingId, limit) {
    await connectDatabase();
    const docs = await Follow.find({ followingId }).sort({ createdAt: -1 }).limit(limit);
    return docs.map(toPublicFollow);
  },
  async listFollowing(followerId, limit) {
    await connectDatabase();
    const docs = await Follow.find({ followerId }).sort({ createdAt: -1 }).limit(limit);
    return docs.map(toPublicFollow);
  },
  async countFollowers(followingId) {
    await connectDatabase();
    return Follow.countDocuments({ followingId });
  },
  async countFollowing(followerId) {
    await connectDatabase();
    return Follow.countDocuments({ followerId });
  },
};
