import { handleApi, ok } from "@/lib/api";
import { getSessionOrNull } from "@/lib/auth/guards";
import { toSessionUser } from "@/lib/auth/sessionUser";
import {
  assertWithinLimit,
  booksApiRateLimiter,
  clientKey,
  rateLimitHeaders,
  rateLimitKey,
} from "@/lib/rate-limit";
import { listLogsForUser } from "@/lib/services/readingLogService";
import {
  buildBecauseYouReadShelves,
  computeRecommendations,
} from "@/lib/services/recommendationEngine";
import { getSettingsForUser } from "@/lib/services/settingsService";
import { mongoWatchlistStore } from "@/lib/services/watchlistService";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handleApi(async (request: Request) => {
  const viewer = toSessionUser(await getSessionOrNull());
  const caller = viewer?.id ?? clientKey(request);
  const decision = await assertWithinLimit(
    booksApiRateLimiter,
    rateLimitKey("recommendations:read", caller),
  );

  if (!viewer) {
    const recommendations = computeRecommendations({ userLogs: [], limit: 8 });
    return ok(
      { recommendations, shelves: [] },
      {
        headers: {
          "Cache-Control": "public, max-age=300",
          ...rateLimitHeaders(decision),
        },
      },
    );
  }

  const [logs, watchlist, settings] = await Promise.all([
    listLogsForUser(viewer.id, { limit: 500 }),
    mongoWatchlistStore.listByUser(viewer.id, 500),
    getSettingsForUser(viewer.id),
  ]);

  const watchlistWorkIds = watchlist.map((w) => w.workId);
  const favoriteGenres = settings?.favoriteGenres ?? [];

  const recommendations = computeRecommendations({
    userLogs: logs,
    favoriteGenres,
    watchlistWorkIds,
    limit: 8,
  });

  const shelves = buildBecauseYouReadShelves({
    userLogs: logs,
    watchlistWorkIds,
    maxShelves: 2,
    perShelf: 6,
  });

  return ok(
    { recommendations, shelves },
    {
      headers: {
        "Cache-Control": "private, no-store",
        ...rateLimitHeaders(decision),
      },
    },
  );
});
