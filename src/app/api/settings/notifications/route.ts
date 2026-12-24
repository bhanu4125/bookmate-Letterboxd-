import { handleApi, ok, parseOrThrow } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/guards";
import {
  assertWithinLimit,
  booksApiRateLimiter,
  clientKey,
  logsRateLimiter,
  rateLimitHeaders,
  rateLimitKey,
} from "@/lib/rate-limit";
import {
  getNotificationPreferences,
  updateNotificationPreferences,
  updateNotificationPrefsSchema,
} from "@/lib/services/notificationPrefsService";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handleApi(async (request: Request) => {
  const user = await requireApiUser();
  const limit = await assertWithinLimit(
    booksApiRateLimiter,
    rateLimitKey("settings:notifications:read", `${user.id}:${clientKey(request)}`)
  );
  const preferences = await getNotificationPreferences(user.id);
  return ok({ preferences }, { headers: rateLimitHeaders(limit) });
});

export const PATCH = handleApi(async (request: Request) => {
  const user = await requireApiUser();
  const limit = await assertWithinLimit(
    logsRateLimiter,
    rateLimitKey("settings:notifications:write", `${user.id}:${clientKey(request)}`)
  );
  const body = await request.json();
  const parsed = parseOrThrow(updateNotificationPrefsSchema, body);
  const preferences = await updateNotificationPreferences(user.id, parsed);
  return ok({ preferences }, { headers: rateLimitHeaders(limit) });
});
