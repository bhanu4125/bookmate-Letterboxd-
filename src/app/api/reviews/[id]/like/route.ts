import { handleApi, ok } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/guards";
import {
  assertWithinLimit,
  logsRateLimiter,
  rateLimitHeaders,
  rateLimitKey,
} from "@/lib/rate-limit";
import { toggleReviewLike } from "@/lib/services/likeService";
import { mongoNotificationStore } from "@/lib/services/notificationService";
import { getReview, mongoReviewStore } from "@/lib/services/reviewService";

/**
 * `POST /api/reviews/[id]/like` — toggle the signed-in member's
 * heart on a review. Returns the new state and count so clients can
 * update optimistically without a refetch.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: { id: string };
}

export const POST = handleApi(async (_request: Request, { params }: RouteContext) => {
  const user = await requireApiUser();
  const decision = await assertWithinLimit(
    logsRateLimiter,
    rateLimitKey("likes:write", user.id),
  );
  const review = await getReview(params.id, mongoReviewStore);
  const result = await toggleReviewLike(
    user,
    review,
    undefined,
    mongoReviewStore,
    undefined,
    mongoNotificationStore,
  );
  return ok(
    { liked: result.liked, likesCount: result.likeCount },
    { headers: rateLimitHeaders(decision) },
  );
});
