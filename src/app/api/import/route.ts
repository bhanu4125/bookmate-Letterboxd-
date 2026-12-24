import { ApiError, handleApi, ok, parseOrThrow } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/guards";
import {
  assertWithinLimit,
  logsRateLimiter,
  rateLimitHeaders,
  rateLimitKey,
} from "@/lib/rate-limit";
import { runLibraryImport } from "@/lib/services/importRunner";
import { importRequestSchema } from "@/lib/validators/import";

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
    rateLimitKey("import:run", user.id),
  );
  const input = parseOrThrow(
    importRequestSchema,
    await parseJsonBody(request),
  );
  const summary = await runLibraryImport(user, input);
  return ok(summary, { headers: rateLimitHeaders(decision) });
});
