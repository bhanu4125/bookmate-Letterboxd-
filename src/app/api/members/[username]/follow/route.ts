import { ApiError, handleApi, ok } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/guards";
import {
  assertWithinLimit,
  logsRateLimiter,
  rateLimitHeaders,
  rateLimitKey,
} from "@/lib/rate-limit";
import { mongoDiaryUserLookup } from "@/lib/services/diaryService";
import { toggleFollow } from "@/lib/services/followService";
import { mongoNotificationStore } from "@/lib/services/notificationService";
import { usernameSchema } from "@/lib/validators/common";

/**
 * `POST /api/members/[username]/follow` — toggle a follow edge for
 * the signed-in member. Returns the new state plus both counts so
 * buttons update without refetching.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: { username: string };
}

export const POST = handleApi(async (_request: Request, { params }: RouteContext) => {
  void _request;
  const parsed = usernameSchema.safeParse(params.username);
  if (!parsed.success) {
    throw new ApiError("BAD_REQUEST", "Invalid username");
  }
  const user = await requireApiUser();
  const decision = await assertWithinLimit(
    logsRateLimiter,
    rateLimitKey("follows:write", user.id),
  );

  const targetId = await mongoDiaryUserLookup.findUserIdByUsername(parsed.data);
  if (targetId === null) {
    throw new ApiError("NOT_FOUND", "Member not found");
  }

  const result = await toggleFollow(
    user,
    { id: targetId, username: parsed.data },
    undefined,
    undefined,
    mongoNotificationStore,
  );
  return ok(result, { headers: rateLimitHeaders(decision) });
});
