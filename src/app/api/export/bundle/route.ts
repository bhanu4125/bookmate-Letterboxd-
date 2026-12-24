import { NextResponse } from "next/server";
import { handleApi } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/guards";
import {
  assertWithinLimit,
  logsRateLimiter,
  rateLimitHeaders,
  rateLimitKey,
} from "@/lib/rate-limit";
import {
  exportUserArchiveBundle,
  formatExportBundleAsMarkdown,
} from "@/lib/services/bundleExport";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handleApi(async (request: Request) => {
  const user = await requireApiUser();
  const decision = await assertWithinLimit(
    logsRateLimiter,
    rateLimitKey("export:bundle", user.id)
  );

  const url = new URL(request.url);
  const format = url.searchParams.get("format") === "markdown" ? "markdown" : "json";

  const bundle = await exportUserArchiveBundle({
    id: user.id,
    username: user.username,
  });

  const safeUsername = user.username.replace(/[^a-z0-9_-]/gi, "") || "archive";

  if (format === "markdown") {
    const md = formatExportBundleAsMarkdown(bundle);
    return new NextResponse(md, {
      status: 200,
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="bookmate-${safeUsername}.md"`,
        "Cache-Control": "private, no-store",
        ...rateLimitHeaders(decision),
      },
    });
  }

  return new NextResponse(JSON.stringify(bundle, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="bookmate-${safeUsername}.json"`,
      "Cache-Control": "private, no-store",
      ...rateLimitHeaders(decision),
    },
  });
});
