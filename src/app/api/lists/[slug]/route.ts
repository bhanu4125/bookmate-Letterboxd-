import { ApiError, handleApi, noContent, ok, parseOrThrow } from "@/lib/api";
import { getSessionOrNull, requireApiUser } from "@/lib/auth/guards";
import { toSessionUser } from "@/lib/auth/sessionUser";
import {
  assertWithinLimit,
  logsRateLimiter,
  rateLimitKey,
} from "@/lib/rate-limit";
import {
  deleteList,
  getListBySlug,
  updateList,
} from "@/lib/services/listService";
import { updateListSchema } from "@/lib/validators/lists";

/**
 * Single-list endpoints at `/api/lists/[slug]`:
 * `GET` (public, private lists 404 for non-owners),
 * `PATCH` / `DELETE` (owner only).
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

export const GET = handleApi(async (_request: Request, { params }: RouteContext) => {
  const viewer = toSessionUser(await getSessionOrNull());
  const list = await getListBySlug(params.slug, viewer?.id ?? null);
  return ok(list);
});

export const PATCH = handleApi(async (request: Request, { params }: RouteContext) => {
  const user = await requireApiUser();
  await assertWithinLimit(logsRateLimiter, rateLimitKey("lists:write", user.id));
  const input = parseOrThrow(updateListSchema, await parseJsonBody(request));
  const list = await updateList(user.id, params.slug, input);
  return ok(list);
});

export const DELETE = handleApi(async (_request: Request, { params }: RouteContext) => {
  const user = await requireApiUser();
  await assertWithinLimit(logsRateLimiter, rateLimitKey("lists:write", user.id));
  await deleteList(user.id, params.slug);
  return noContent();
});
