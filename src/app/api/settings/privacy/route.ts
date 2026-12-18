import { ApiError, handleApi, ok, parseOrThrow } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/guards";
import {
  assertWithinLimit,
  logsRateLimiter,
  rateLimitHeaders,
  rateLimitKey,
} from "@/lib/rate-limit";
import { updatePrivacySettings } from "@/lib/services/settingsService";
import { updatePrivacySettingsSchema } from "@/lib/validators/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function parseJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError("BAD_REQUEST", "Request body must be valid JSON");
  }
}

export const PATCH = handleApi(async (request: Request) => {
  const user = await requireApiUser();
  const decision = await assertWithinLimit(
    logsRateLimiter,
    rateLimitKey("settings:privacy", user.id),
  );
  const input = parseOrThrow(
    updatePrivacySettingsSchema,
    await parseJsonBody(request),
  );
  const updated = await updatePrivacySettings(user.id, input);
  return ok(updated.privacy, { headers: rateLimitHeaders(decision) });
});
