import { isValidRating, roundToHalfStar } from "@/lib/utils/rating";
import { normalizeHistogram } from "@/lib/utils/ratingHistogram";

/** One friend's rating of a book, as the detail page consumes it. */
export interface FriendRating {
  username: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  /** Half-star rating 0.5–5.0. Invalid values are ignored by summaries. */
  rating: number;
  reviewSnippet?: string | null;
  ratedAtLabel?: string | null;
}

export interface FriendRatingsSummary {
  count: number;
  /** Mean of valid ratings, or `null` when nobody rated it. */
  average: number | null;
  /** Ten-bucket histogram (0.5★ … 5.0★) over valid ratings. */
  histogram: number[];
}

/** Builds the ten-bucket histogram for a set of half-star ratings. */
export function histogramFromRatings(
  ratings: readonly number[],
): number[] {
  const histogram = Array.from({ length: 10 }, () => 0);
  for (const rating of ratings) {
    if (!isValidRating(rating)) continue;
    const rounded = roundToHalfStar(rating);
    const index = Math.min(9, Math.max(0, Math.round(rounded * 2) - 1));
    histogram[index] = (histogram[index] ?? 0) + 1;
  }
  return normalizeHistogram(histogram);
}

/** Aggregates valid friend ratings into count / average / histogram. */
export function computeFriendSummary(
  ratings: readonly FriendRating[],
): FriendRatingsSummary {
  const values = ratings
    .map((entry) => entry.rating)
    .filter((rating): rating is number => isValidRating(rating));

  if (values.length === 0) {
    return { count: 0, average: null, histogram: histogramFromRatings(values) };
  }

  const average =
    values.reduce((sum, value) => sum + value, 0) / values.length;

  return {
    count: values.length,
    average,
    histogram: histogramFromRatings(values),
  };
}
