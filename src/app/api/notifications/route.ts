import { ApiError, handleApi, ok, parseOrThrow } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/guards";
import {
  assertWithinLimit,
  logsRateLimiter,
  rateLimitHeaders,
  rateLimitKey,
} from "@/lib/rate-limit";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/services/notificationService";
import { z } from "zod";

/**
 * Notification inbox endpoints.
 *
 * `GET /api/notifications` — the signed-in member's inbox plus the
 * unread badge count. `POST /api/notifications/read` with
 * `{ id }` marks one read; with `{}` marks everything read.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const markReadSchema = z.object({
  id: z.string().min(1).max(64).optional(),
});

async function parseJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError("BAD_REQUEST", "Request body must be valid JSON");
  }
}

export const GET = handleApi(async (_request: Request) => {
  void _request;
  const user = await requireApiUser();
  const decision = await assertWithinLimit(
    logsRateLimiter,
    rateLimitKey("notifications:read", user.id),
  );
  const inbox = await listNotifications(user.id, 50);
  return ok(inbox, { headers: rateLimitHeaders(decision) });
});

export const POST = handleApi(async (request: Request) => {
  const user = await requireApiUser();
  const decision = await assertWithinLimit(
    logsRateLimiter,
    rateLimitKey("notifications:write", user.id),
  );
  const input = parseOrThrow(markReadSchema, await parseJsonBody(request));
  if (input.id !== undefined) {
    const notification = await markNotificationRead(user.id, input.id);
    return ok({ notification }, { headers: rateLimitHeaders(decision) });
  }
  const marked = await markAllNotificationsRead(user.id);
  return ok({ marked }, { headers: rateLimitHeaders(decision) });
});
