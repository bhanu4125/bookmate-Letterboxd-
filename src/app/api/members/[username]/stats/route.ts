import { ApiError, handleApi, ok } from "@/lib/api";
import { getSessionOrNull } from "@/lib/auth/guards";
import { toSessionUser } from "@/lib/auth/sessionUser";
import { bookCache, withCache } from "@/lib/cache";
import { isDatabaseConfigured } from "@/lib/db/config";
import {
  assertWithinLimit,
  booksApiRateLimiter,
  clientKey,
  rateLimitHeaders,
  rateLimitKey,
} from "@/lib/rate-limit";
import { isValidDiaryUsername } from "@/lib/services/diaryService";
import {
  getMemberReadingStats,
  parseStatsYear,
  type MemberStatsResult,
} from "@/lib/services/statsService";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STATS_TTL_MS = 5 * 60 * 1000;

export function memberStatsCacheKey(username: string, year: number | null): string {
  return `member-stats:${username.toLowerCase()}:${year ?? "all"}`;
}

export const GET = handleApi(
  async (
    request: Request,
    context: { params: { username: string } },
  ) => {
    const username = context.params.username;
    if (!isValidDiaryUsername(username)) {
      throw new ApiError("BAD_REQUEST", "Invalid username format");
    }

    const viewer = toSessionUser(await getSessionOrNull());
    const caller = viewer?.id ?? clientKey(request);
    const decision = await assertWithinLimit(
      booksApiRateLimiter,
      rateLimitKey("stats:read", caller),
    );

    const rawYear = new URL(request.url).searchParams.get("year") ?? undefined;
    const year = parseStatsYear(rawYear);
    if (rawYear !== undefined && rawYear !== "" && year === null) {
      throw new ApiError("BAD_REQUEST", "Invalid year parameter");
    }

    const cacheKey = memberStatsCacheKey(username, year);
    const isSelfCandidate =
      viewer !== null && viewer.username.toLowerCase() === username.toLowerCase();

    const result: MemberStatsResult = isSelfCandidate
      ? await getMemberReadingStats(username, viewer, { year })
      : await withCache(bookCache, cacheKey, STATS_TTL_MS, () =>
          getMemberReadingStats(username, viewer, { year }),
        );

    if (!result.userFound && isDatabaseConfigured) {
      throw new ApiError("NOT_FOUND", `Member "${username}" not found`);
    }
    if (result.isPrivate) {
      throw new ApiError("FORBIDDEN", "This member's reading stats are private");
    }

    return ok(
      {
        username: username.toLowerCase(),
        year,
        stats: result.stats,
      },
      {
        headers: {
          "Cache-Control": isSelfCandidate
            ? "private, no-store"
            : "public, max-age=300",
          ...rateLimitHeaders(decision),
        },
      },
    );
  },
);
