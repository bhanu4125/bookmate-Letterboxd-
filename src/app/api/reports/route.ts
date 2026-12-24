import { created, handleApi, parseOrThrow } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/guards";
import {
  assertWithinLimit,
  clientKey,
  logsRateLimiter,
  rateLimitHeaders,
  rateLimitKey,
} from "@/lib/rate-limit";
import { createReportSchema, submitContentReport } from "@/lib/services/reportService";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = handleApi(async (request: Request) => {
  const user = await requireApiUser();
  const limit = await assertWithinLimit(
    logsRateLimiter,
    rateLimitKey("reports:create", `${user.id}:${clientKey(request)}`)
  );
  const body = await request.json();
  const parsed = parseOrThrow(createReportSchema, body);
  const report = await submitContentReport(user.id, parsed);
  return created({ report }, { headers: rateLimitHeaders(limit) });
});
