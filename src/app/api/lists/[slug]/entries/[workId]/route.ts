import { ApiError, handleApi, ok, parseOrThrow } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/guards";
import {
  assertWithinLimit,
  logsRateLimiter,
  rateLimitKey,
} from "@/lib/rate-limit";
import { removeEntry, updateEntryNote } from "@/lib/services/listService";
import { updateEntrySchema } from "@/lib/validators/lists";

/**
 * Entry endpoints at `/api/lists/[slug]/entries/[workId]`:
 * `PATCH` edits the editorial note, `DELETE` removes the book.
 * Owner only (enforced in the list service).
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: { slug: string; workId: string };
}

async function parseJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError("BAD_REQUEST", "Request body must be valid JSON");
  }
}

export const PATCH = handleApi(async (request: Request, { params }: RouteContext) => {
  const user = await requireApiUser();
  await assertWithinLimit(logsRateLimiter, rateLimitKey("lists:write", user.id));
  const input = parseOrThrow(updateEntrySchema, await parseJsonBody(request));
  const list = await updateEntryNote(user.id, params.slug, params.workId, input.note);
  return ok(list);
});

export const DELETE = handleApi(async (_request: Request, { params }: RouteContext) => {
  const user = await requireApiUser();
  await assertWithinLimit(logsRateLimiter, rateLimitKey("lists:write", user.id));
  const list = await removeEntry(user.id, params.slug, params.workId);
  return ok(list);
});
