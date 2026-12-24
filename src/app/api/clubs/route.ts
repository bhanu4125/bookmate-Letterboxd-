import { ApiError, created, handleApi, ok, parseOrThrow } from "@/lib/api";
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
  createBookClub,
  createClubSchema,
  mongoClubStore,
} from "@/lib/services/clubService";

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
  const decision = await assertWithinLimit(
    booksApiRateLimiter,
    rateLimitKey("clubs:read", clientKey(request)),
  );
  const clubs = await mongoClubStore.list(50);
  return ok({ clubs }, { headers: rateLimitHeaders(decision) });
});

export const POST = handleApi(async (request: Request) => {
  const user = await requireApiUser();
  const decision = await assertWithinLimit(
    logsRateLimiter,
    rateLimitKey("clubs:write", user.id),
  );
  const input = parseOrThrow(createClubSchema, await parseJsonBody(request));
  const club = await createBookClub(user, input);
  return created(club, { headers: rateLimitHeaders(decision) });
});
