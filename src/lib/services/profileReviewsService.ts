import { isDatabaseConfigured } from "@/lib/db/config";
import type { PublicReview } from "@/lib/db/models/review";
import {
  createInMemoryProfileLookup,
  mongoProfileUserLookup,
  type ProfileUserLookup,
} from "@/lib/services/profileService";
import {
  mongoReviewStore,
  sortByPopularity,
  type ReviewStore,
} from "@/lib/services/reviewService";

/**
 * Profile-reviews data — `/[username]/reviews`.
 *
 * Lists a member's reviews newest-first or most-liked, honoring
 * the `privacy.showReviews` switch: when the owner hides reviews
 * and the viewer isn't the owner, the page data reports
 * `hidden: true` with no reviews (existence-safe empty state).
 */

export type ProfileReviewsSort = "recent" | "popular";

/** Parses `?sort=` (default recent). */
export function parseProfileReviewsSort(
  raw: string | string[] | undefined,
): ProfileReviewsSort {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return value === "popular" ? "popular" : "recent";
}

/** Sorts reviews by recency or popularity (non-mutating). */
export function sortProfileReviews(
  reviews: readonly PublicReview[],
  sort: ProfileReviewsSort,
): PublicReview[] {
  if (sort === "popular") return sortByPopularity(reviews);
  return [...reviews].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

/** Whether this viewer may see the owner's reviews. */
export function canViewReviews(
  privacy: { showReviews: boolean } | undefined,
  isSelf: boolean,
): boolean {
  if (isSelf) return true;
  return privacy?.showReviews ?? true;
}

/** Page data for one member's reviews. */
export interface ProfileReviewsPageData {
  username: string;
  userFound: boolean;
  hidden: boolean;
  reviews: PublicReview[];
  sort: ProfileReviewsSort;
  isSelf: boolean;
}

export async function getProfileReviewsPageData(
  username: string,
  viewer: { id: string } | null,
  options: {
    sort?: ProfileReviewsSort;
    reviewStore?: ReviewStore;
    userLookup?: ProfileUserLookup;
    limit?: number;
  } = {},
): Promise<ProfileReviewsPageData> {
  const sort = options.sort ?? "recent";
  const userLookup = options.userLookup ?? mongoProfileUserLookup;
  const empty: ProfileReviewsPageData = {
    username,
    userFound: false,
    hidden: false,
    reviews: [],
    sort,
    isSelf: false,
  };

  if (userLookup === mongoProfileUserLookup && !isDatabaseConfigured) return empty;

  const user = await userLookup.findByUsername(username);
  if (user === null) return empty;

  const isSelf = viewer !== null && viewer.id === user.id;
  if (!canViewReviews(user.privacy, isSelf)) {
    return { ...empty, userFound: true, hidden: true, isSelf };
  }

  const reviewStore = options.reviewStore ?? mongoReviewStore;
  const reviews = await reviewStore.listByUser(user.id, options.limit ?? 200);
  return {
    username,
    userFound: true,
    hidden: false,
    reviews: sortProfileReviews(reviews, sort),
    sort,
    isSelf,
  };
}

/** In-memory lookup for tests. */
export function createProfileReviewsLookup(
  users: Parameters<typeof createInMemoryProfileLookup>[0],
): ProfileUserLookup {
  return createInMemoryProfileLookup(users);
}
