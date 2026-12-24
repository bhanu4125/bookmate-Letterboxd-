import { handleApi, ok } from "@/lib/api";
import { isDatabaseConfigured } from "@/lib/db/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handleApi(async () => {
  return ok(
    {
      status: "ok",
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      dbConfigured: Boolean(isDatabaseConfigured),
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
});
