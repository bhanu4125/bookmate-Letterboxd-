import { ApiError, handleApi, noContent, ok, parseOrThrow } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/guards";
import {
  assertWithinLimit,
  logsRateLimiter,
  rateLimitHeaders,
  rateLimitKey,
} from "@/lib/rate-limit";
import {
  deleteReadingLog,
  updateReadingLog,
} from "@/lib/services/readingLogService";
import { updateLogSchema } from "@/lib/validators/logs";

/**
 * Single diary-entry endpoints: `PATCH` / `DELETE /api/logs/[id]`.
 * Ownership is enforced in the service (403 for someone else's log,
 * 404 for a missing one) so the routes stay declarative.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: { id: string };
}

async function parseJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError("BAD_REQUEST", "Request body must be valid JSON");
  }
}

export const PATCH = handleApi(
  async (request: Request, { params }: RouteContext) => {
    const user = await requireApiUser();
    const decision = await assertWithinLimit(
      logsRateLimiter,
      rateLimitKey("logs:write", user.id),
    );
    const input = parseOrThrow(updateLogSchema, await parseJsonBody(request));
    const log = await updateReadingLog(user.id, params.id, input);
    return ok(log, { headers: rateLimitHeaders(decision) });
  },
);

export const DELETE = handleApi(
  async (_request: Request, { params }: RouteContext) => {
    const user = await requireApiUser();
    const decision = await assertWithinLimit(
      logsRateLimiter,
      rateLimitKey("logs:write", user.id),
    );
    await deleteReadingLog(user.id, params.id);
    const response = noContent();
    for (const [key, value] of Object.entries(rateLimitHeaders(decision))) {
      response.headers.set(key, value);
    }
    return response;
  },
);
