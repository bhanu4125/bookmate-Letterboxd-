import { ApiError, created, handleApi, ok, parseOrThrow } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/guards";
import {
  assertWithinLimit,
  logsRateLimiter,
  rateLimitHeaders,
  rateLimitKey,
} from "@/lib/rate-limit";
import { mongoActivityStore } from "@/lib/services/activityService";
import {
  createReadingLog,
  listLogsForUser,
} from "@/lib/services/readingLogService";
import {
  createLogSchema,
  logListQuerySchema,
} from "@/lib/validators/logs";

/**
 * Diary endpoints.
 *
 * `POST /api/logs` — create a reading-log entry for the signed-in
 * member. Duplicate same-day logs answer 409 with the existing entry
 * id so clients can deep-link instead of retrying blindly.
 * `GET /api/logs` — the member's own diary, filterable by
 * year/month/workId with cursor pagination.
 *
 * Node runtime: Mongoose is not edge-compatible.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Parses a JSON body, mapping malformed JSON to a clean 400. */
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
    rateLimitKey("logs:write", user.id),
  );
  const input = parseOrThrow(createLogSchema, await parseJsonBody(request));
  const log = await createReadingLog(user, input, undefined, mongoActivityStore);
  return created(log, { headers: rateLimitHeaders(decision) });
});

export const GET = handleApi(async (request: Request) => {
  const user = await requireApiUser();
  const decision = await assertWithinLimit(
    logsRateLimiter,
    rateLimitKey("logs:read", user.id),
  );
  const query = parseOrThrow(
    logListQuerySchema,
    Object.fromEntries(new URL(request.url).searchParams),
  );
  const logs = await listLogsForUser(user.id, {
    ...(query.year !== undefined ? { year: query.year } : {}),
    ...(query.month !== undefined ? { month: query.month } : {}),
    ...(query.workId !== undefined ? { workId: query.workId } : {}),
    limit: query.limit,
    ...(query.cursor !== undefined ? { cursor: query.cursor } : {}),
  });
  const nextCursor =
    logs.length === query.limit ? logs[logs.length - 1]?.readDate ?? null : null;
  return ok(
    { logs, nextCursor },
    { headers: rateLimitHeaders(decision) },
  );
});
