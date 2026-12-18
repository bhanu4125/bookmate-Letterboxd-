import { NextResponse } from "next/server";

import { handleApi } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/guards";
import {
  assertWithinLimit,
  logsRateLimiter,
  rateLimitHeaders,
  rateLimitKey,
} from "@/lib/rate-limit";
import { buildReadingLogsCsv } from "@/lib/services/csvExport";
import { listLogsForUser } from "@/lib/services/readingLogService";
import { mongoReviewStore } from "@/lib/services/reviewService";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handleApi(async () => {
  const user = await requireApiUser();
  const decision = await assertWithinLimit(
    logsRateLimiter,
    rateLimitKey("export:csv", user.id),
  );

  const [logs, reviews] = await Promise.all([
    listLogsForUser(user.id, { limit: 2000 }),
    mongoReviewStore.listByUser(user.id, 2000),
  ]);

  const csv = buildReadingLogsCsv(logs, reviews);
  const safeUsername = user.username.replace(/[^a-z0-9_-]/gi, "");

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="bookmate-${safeUsername || "diary"}.csv"`,
      "Cache-Control": "private, no-store",
      ...rateLimitHeaders(decision),
    },
  });
});
