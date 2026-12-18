import { ApiError, created, handleApi, ok, parseOrThrow } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/guards";
import {
  assertWithinLimit,
  logsRateLimiter,
  rateLimitHeaders,
  rateLimitKey,
} from "@/lib/rate-limit";
import { mongoActivityStore } from "@/lib/services/activityService";
import { mongoNotificationStore } from "@/lib/services/notificationService";
import { createComment, listThread } from "@/lib/services/commentService";
import { getReview, mongoReviewStore } from "@/lib/services/reviewService";
import { createCommentSchema } from "@/lib/validators/reviews";

/**
 * Review comment endpoints: `GET` (threaded list) and `POST`
 * (new comment / one-level reply) at `/api/reviews/[id]/comments`.
 * Posting requires sign-in; reading is public. The review's
 * `commentsCount` moves with the write via the review store.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: { id: string };
}

async function parseJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError("BAD_REQUEST", "Request body must be valid JSON");
  }
}

export const GET = handleApi(async (_request: Request, { params }: RouteContext) => {
  await getReview(params.id, mongoReviewStore);
  const thread = await listThread(params.id);
  return ok({ thread });
});

export const POST = handleApi(async (request: Request, { params }: RouteContext) => {
  const user = await requireApiUser();
  const decision = await assertWithinLimit(
    logsRateLimiter,
    rateLimitKey("comments:write", user.id),
  );
  const input = parseOrThrow(createCommentSchema, await parseJsonBody(request));
  const review = await getReview(params.id, mongoReviewStore);
  const comment = await createComment(
    user,
    review,
    { body: input.body, parentId: input.parentId },
    undefined,
    mongoReviewStore,
    mongoActivityStore,
    mongoNotificationStore,
  );
  return created(comment, { headers: rateLimitHeaders(decision) });
});
