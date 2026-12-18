import { ApiError, created, handleApi, ok, parseOrThrow } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/guards";
import {
  assertWithinLimit,
  logsRateLimiter,
  rateLimitHeaders,
  rateLimitKey,
} from "@/lib/rate-limit";
import {
  addToWatchlist,
  filterWatchlistItems,
  mongoWatchlistStore,
  removeFromWatchlist,
  sortWatchlistItems,
} from "@/lib/services/watchlistService";
import {
  watchlistAddSchema,
  watchlistQuerySchema,
  watchlistRemoveSchema,
} from "@/lib/validators/watchlist";

/**
 * Watchlist endpoints (`/api/watchlist`).
 *
 * `GET` — the signed-in member's Want-to-Read shelf (sortable + searchable).
 * `POST` — add or update a book on the Want-to-Read shelf (idempotent upsert).
 * `DELETE` — remove a book by `?workId=` or JSON `{ workId }`.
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

export const GET = handleApi(async (request: Request) => {
  const user = await requireApiUser();
  const decision = await assertWithinLimit(
    logsRateLimiter,
    rateLimitKey("watchlist:read", user.id),
  );
  const query = parseOrThrow(
    watchlistQuerySchema,
    Object.fromEntries(new URL(request.url).searchParams),
  );
  const all = await mongoWatchlistStore.listByUser(user.id, query.limit);
  const filtered = filterWatchlistItems(all, query.q ?? "");
  const items = sortWatchlistItems(filtered, query.sort);
  return ok(
    { items, totalCount: all.length },
    { headers: rateLimitHeaders(decision) },
  );
});

export const POST = handleApi(async (request: Request) => {
  const user = await requireApiUser();
  const decision = await assertWithinLimit(
    logsRateLimiter,
    rateLimitKey("watchlist:write", user.id),
  );
  const input = parseOrThrow(watchlistAddSchema, await parseJsonBody(request));
  const item = await addToWatchlist(user, input);
  return created(item, { headers: rateLimitHeaders(decision) });
});

export const DELETE = handleApi(async (request: Request) => {
  const user = await requireApiUser();
  const decision = await assertWithinLimit(
    logsRateLimiter,
    rateLimitKey("watchlist:write", user.id),
  );
  const urlWorkId = new URL(request.url).searchParams.get("workId");
  const payload =
    urlWorkId !== null ? { workId: urlWorkId } : await parseJsonBody(request);
  const { workId } = parseOrThrow(watchlistRemoveSchema, payload);
  const removed = await removeFromWatchlist(user.id, workId);
  return ok({ workId, removed }, { headers: rateLimitHeaders(decision) });
});
