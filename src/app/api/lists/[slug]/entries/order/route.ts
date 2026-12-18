import { ApiError, handleApi, ok, parseOrThrow } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/guards";
import {
  assertWithinLimit,
  logsRateLimiter,
  rateLimitKey,
} from "@/lib/rate-limit";
import { reorderEntries } from "@/lib/services/listService";
import { reorderEntriesSchema } from "@/lib/validators/lists";

/**
 * `PUT /api/lists/[slug]/entries/order` — rewrite a list's order
 * from a full workId permutation (the ListBuilder contract).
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

export const PUT = handleApi(async (request: Request, { params }: RouteContext) => {
  const user = await requireApiUser();
  await assertWithinLimit(logsRateLimiter, rateLimitKey("lists:write", user.id));
  const input = parseOrThrow(reorderEntriesSchema, await parseJsonBody(request));
  const list = await reorderEntries(user.id, params.slug, input.workIds);
  return ok(list);
});
