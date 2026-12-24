import { ApiError, handleApi, ok, parseOrThrow } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/guards";
import {
  assertWithinLimit,
  logsRateLimiter,
  rateLimitHeaders,
  rateLimitKey,
} from "@/lib/rate-limit";
import {
  getChallengeSummary,
  saveReadingChallenge,
} from "@/lib/services/challengeService";
import { parseStatsYear } from "@/lib/services/statsService";
import { upsertChallengeSchema } from "@/lib/validators/challenges";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function parseJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError("BAD_REQUEST", "Request body must be valid JSON");
  }
}

export const GET = handleApi(async (request: Request) => {
  const user = await requireApiUser();
  const decision = await assertWithinLimit(
    logsRateLimiter,
    rateLimitKey("challenges:read", user.id),
  );
  const rawYear = new URL(request.url).searchParams.get("year") ?? undefined;
  const year = parseStatsYear(rawYear) ?? new Date().getUTCFullYear();
  const summary = await getChallengeSummary(user.id, year);
  return ok(summary, { headers: rateLimitHeaders(decision) });
});

export const POST = handleApi(async (request: Request) => {
  const user = await requireApiUser();
  const decision = await assertWithinLimit(
    logsRateLimiter,
    rateLimitKey("challenges:write", user.id),
  );
  const input = parseOrThrow(
    upsertChallengeSchema,
    await parseJsonBody(request),
  );
  const saved = await saveReadingChallenge(user.id, input);
  return ok(saved, { headers: rateLimitHeaders(decision) });
});
