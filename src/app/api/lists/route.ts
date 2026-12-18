import { ApiError, created, handleApi, ok, parseOrThrow } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/guards";
import {
  assertWithinLimit,
  logsRateLimiter,
  rateLimitHeaders,
  rateLimitKey,
} from "@/lib/rate-limit";
import { createList, listPublicLists } from "@/lib/services/listService";
import { createListSchema } from "@/lib/validators/lists";

/**
 * Lists endpoints: `POST /api/lists` (create, signed-in) and
 * `GET /api/lists` (public browse, most-liked first).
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
    rateLimitKey("lists:write", user.id),
  );
  const input = parseOrThrow(createListSchema, await parseJsonBody(request));
  const list = await createList(user, input);
  return created(list, { headers: rateLimitHeaders(decision) });
});

export const GET = handleApi(async (_request: Request) => {
  void _request;
  const lists = await listPublicLists(60);
  return ok({ lists });
});
