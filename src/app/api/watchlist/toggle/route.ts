import { ApiError, handleApi, ok, parseOrThrow } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/guards";
import {
  assertWithinLimit,
  logsRateLimiter,
  rateLimitHeaders,
  rateLimitKey,
} from "@/lib/rate-limit";
import { toggleWatchlistItem } from "@/lib/services/watchlistService";
import { watchlistToggleSchema } from "@/lib/validators/watchlist";

/**
 * `POST /api/watchlist/toggle` — idempotently add or remove a work on the
 * signed-in member's Want-to-Read shelf.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function parseJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError("BAD_REQUEST", "Request body must be valid JSON");
  }
}

export const POST = handleApi(async (request: Request) => {
  const user = await requireApiUser();
  const decision = await assertWithinLimit(
    logsRateLimiter,
    rateLimitKey("watchlist:toggle", user.id),
  );
  const { book } = parseOrThrow(
    watchlistToggleSchema,
    await parseJsonBody(request),
  );
  const result = await toggleWatchlistItem(user, book);
  return ok(result, { headers: rateLimitHeaders(decision) });
});
