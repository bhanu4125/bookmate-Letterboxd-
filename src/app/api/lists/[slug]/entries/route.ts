import { ApiError, handleApi, ok, parseOrThrow } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/guards";
import {
  assertWithinLimit,
  logsRateLimiter,
  rateLimitKey,
} from "@/lib/rate-limit";
import { addEntry } from "@/lib/services/listService";
import { addEntrySchema } from "@/lib/validators/lists";

/**
 * `POST /api/lists/[slug]/entries` — append a book to a list the
 * caller owns. Duplicate works answer 409.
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
  await assertWithinLimit(logsRateLimiter, rateLimitKey("lists:write", user.id));
  const input = parseOrThrow(addEntrySchema, await parseJsonBody(request));
  const list = await addEntry(user.id, params.slug, input.entry);
  return ok(list);
});
