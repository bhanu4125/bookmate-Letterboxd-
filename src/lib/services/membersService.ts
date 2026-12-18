import { connectDatabase } from "@/lib/db/connection";
import { isDatabaseConfigured } from "@/lib/db/config";
import { Follow } from "@/lib/db/models/follow";
import { Review } from "@/lib/db/models/review";
import { User } from "@/lib/db/models/user";

/**
 * Members service — the leaderboard behind `/members`.
 *
 * Ranks members by review likes received (featured reviewers),
 * reviews written, followers, or books read. The store seam
 * returns denormalised member summaries; ranking is pure. The
 * Mongo implementation joins User + Review aggregates + Follow
 * counts in three bounded queries. No database → empty page.
 */

/** One leaderboard row. */
export interface MemberSummary {
  id: string;
  username: string;
  name: string;
  image: string | null;
  favoriteGenres: string[];
  reviewsWritten: number;
  likesReceived: number;
  followers: number;
  following: number;
  booksRead: number;
}

/** Ranking metrics for the leaderboard tabs. */
export type MemberMetric = "likesReceived" | "reviewsWritten" | "followers" | "booksRead";

export const MEMBER_METRICS: readonly MemberMetric[] = [
  "likesReceived",
  "reviewsWritten",
  "followers",
  "booksRead",
];

/** Parses the `?metric=` param (default: likes received). */
export function parseMemberMetric(raw: string | string[] | undefined): MemberMetric {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return MEMBER_METRICS.includes(value as MemberMetric)
    ? (value as MemberMetric)
    : "likesReceived";
}

/** Ranks members by a metric (desc; username asc tie-break). */
export function rankMembers(
  members: readonly MemberSummary[],
  metric: MemberMetric,
  limit = 25,
): MemberSummary[] {
  return [...members]
    .sort((a, b) => b[metric] - a[metric] || a.username.localeCompare(b.username))
    .slice(0, Math.max(1, limit));
}

/** Featured reviewers: most-liked review authors with real output. */
export function featuredReviewers(
  members: readonly MemberSummary[],
  limit = 6,
): MemberSummary[] {
  return rankMembers(
    members.filter((m) => m.reviewsWritten > 0),
    "likesReceived",
    limit,
  );
}

/** Metric tab helpers for the page header. */
export function memberMetricLinks(
  active: MemberMetric,
): { metric: MemberMetric; label: string; href: string; active: boolean }[] {
  const labels: Record<MemberMetric, string> = {
    likesReceived: "Most liked",
    reviewsWritten: "Most reviews",
    followers: "Most followers",
    booksRead: "Most read",
  };
  return MEMBER_METRICS.map((metric) => ({
    metric,
    label: labels[metric],
    href: metric === "likesReceived" ? "/members" : `/members?metric=${metric}`,
    active: metric === active,
  }));
}

/** Persistence seam for member summaries. */
export interface MemberStore {
  listMembers(limit: number): Promise<MemberSummary[]>;
}

/** Loads ranked members (empty without a database). */
export async function getRankedMembers(
  metric: MemberMetric = "likesReceived",
  limit = 25,
  store: MemberStore = mongoMemberStore,
): Promise<MemberSummary[]> {
  if (store === mongoMemberStore && !isDatabaseConfigured) return [];
  const members = await store.listMembers(500);
  return rankMembers(members, metric, limit);
}

/** Featured reviewers for the top rail. */
export async function getFeaturedReviewers(
  limit = 6,
  store: MemberStore = mongoMemberStore,
): Promise<MemberSummary[]> {
  if (store === mongoMemberStore && !isDatabaseConfigured) return [];
  const members = await store.listMembers(500);
  return featuredReviewers(members, limit);
}

/** Deterministic in-memory store for tests. */
export function createInMemoryMemberStore(seed: MemberSummary[] = []): MemberStore {
  return {
    async listMembers() {
      return seed.map((m) => ({ ...m, favoriteGenres: [...m.favoriteGenres] }));
    },
  };
}

/** Mongoose-backed store: users + review aggregates + follow counts. */
export const mongoMemberStore: MemberStore = {
  async listMembers(limit) {
    await connectDatabase();
    const [users, reviewAgg, followerCounts, followingCounts] = await Promise.all([
      User.find({}).select("username name image favoriteGenres stats").limit(limit).lean(),
      Review.aggregate([
        { $group: { _id: "$userId", reviews: { $sum: 1 }, likes: { $sum: "$likesCount" } } },
      ]),
      Follow.aggregate([{ $group: { _id: "$followingId", count: { $sum: 1 } } }]),
      Follow.aggregate([{ $group: { _id: "$followerId", count: { $sum: 1 } } }]),
    ]);

    const reviewsById = new Map(reviewAgg.map((r) => [String(r._id), r]));
    const followersById = new Map(followerCounts.map((r) => [String(r._id), r.count as number]));
    const followingById = new Map(followingCounts.map((r) => [String(r._id), r.count as number]));

    return users.map((user) => {
      const id = String(user._id);
      const agg = reviewsById.get(id);
      return {
        id,
        username: user.username,
        name: user.name ?? "",
        image: user.image ?? null,
        favoriteGenres: [...(user.favoriteGenres ?? [])],
        reviewsWritten: agg?.reviews ?? 0,
        likesReceived: agg?.likes ?? 0,
        followers: followersById.get(id) ?? 0,
        following: followingById.get(id) ?? 0,
        booksRead: user.stats?.booksRead ?? 0,
      } satisfies MemberSummary;
    });
  },
};
