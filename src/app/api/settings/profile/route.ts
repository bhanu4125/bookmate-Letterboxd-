import { ApiError, handleApi, ok, parseOrThrow } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/guards";
import {
  assertWithinLimit,
  logsRateLimiter,
  rateLimitHeaders,
  rateLimitKey,
} from "@/lib/rate-limit";
import {
  getSettingsForUser,
  updateProfileSettings,
} from "@/lib/services/settingsService";
import { updateProfileSettingsSchema } from "@/lib/validators/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function parseJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError("BAD_REQUEST", "Request body must be valid JSON");
  }
}

export const GET = handleApi(async () => {
  const user = await requireApiUser();
  const decision = await assertWithinLimit(
    logsRateLimiter,
    rateLimitKey("settings:read", user.id),
  );
  const snapshot = await getSettingsForUser(user.id);
  if (!snapshot) {
    throw new ApiError("NOT_FOUND", "Member profile not found");
  }
  return ok(snapshot, { headers: rateLimitHeaders(decision) });
});

export const PATCH = handleApi(async (request: Request) => {
  const user = await requireApiUser();
  const decision = await assertWithinLimit(
    logsRateLimiter,
    rateLimitKey("settings:write", user.id),
  );
  const input = parseOrThrow(
    updateProfileSettingsSchema,
    await parseJsonBody(request),
  );
  const updated = await updateProfileSettings(user.id, input);
  return ok(updated, { headers: rateLimitHeaders(decision) });
});
