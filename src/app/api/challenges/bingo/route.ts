import { ApiError, handleApi, ok, parseOrThrow } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/guards";
import {
  assertWithinLimit,
  logsRateLimiter,
  rateLimitHeaders,
  rateLimitKey,
} from "@/lib/rate-limit";
import {
  getBingoBoard,
  updateBingoSquare,
} from "@/lib/services/bingoService";
import { parseStatsYear } from "@/lib/services/statsService";
import { updateBingoSquareSchema } from "@/lib/validators/challenges";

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
    rateLimitKey("bingo:read", user.id),
  );
  const rawYear = new URL(request.url).searchParams.get("year") ?? undefined;
  const year = parseStatsYear(rawYear) ?? new Date().getUTCFullYear();
  const data = await getBingoBoard(user.id, year);
  return ok(data, { headers: rateLimitHeaders(decision) });
});

export const PATCH = handleApi(async (request: Request) => {
  const user = await requireApiUser();
  const decision = await assertWithinLimit(
    logsRateLimiter,
    rateLimitKey("bingo:write", user.id),
  );
  const input = parseOrThrow(
    updateBingoSquareSchema,
    await parseJsonBody(request),
  );
  const data = await updateBingoSquare(user.id, input);
  return ok(data, { headers: rateLimitHeaders(decision) });
});
