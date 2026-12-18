import { ApiError, created, handleApi, parseOrThrow } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/guards";
import {
  assertWithinLimit,
  logsRateLimiter,
  rateLimitHeaders,
  rateLimitKey,
} from "@/lib/rate-limit";
import { cloneList } from "@/lib/services/listService";
import { cloneListSchema } from "@/lib/validators/lists";

/**
 * `POST /api/lists/[slug]/clone` — fork a public list (or your own
 * private list) into the caller's library. Returns the new list.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: { slug: string };
}

async function parseJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError("BAD_REQUEST", "Request body must be valid JSON");
  }
}

export const POST = handleApi(async (request: Request, { params }: RouteContext) => {
  const user = await requireApiUser();
  const decision = await assertWithinLimit(
    logsRateLimiter,
    rateLimitKey("lists:clone", user.id),
  );
  const input = parseOrThrow(cloneListSchema, await parseJsonBody(request));
  const clone = await cloneList(user, params.slug, input);
  return created(clone, { headers: rateLimitHeaders(decision) });
});
