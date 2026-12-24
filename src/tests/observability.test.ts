import { describe, expect, it } from "vitest";
import { formatStructuredLog, redactLogMeta } from "@/lib/logger";
import { GET } from "@/app/api/health/route";

describe("Observability and health check", () => {
  it("redacts sensitive fields in structured JSON logs", () => {
    const redacted = redactLogMeta({
      userId: "u1",
      passwordHash: "secret-123",
      nested: { authorization: "Bearer abc", ok: true },
    }) as Record<string, unknown>;

    expect(redacted.userId).toBe("u1");
    expect(redacted.passwordHash).toBe("[REDACTED]");
    expect((redacted.nested as Record<string, unknown>).authorization).toBe("[REDACTED]");
    expect((redacted.nested as Record<string, unknown>).ok).toBe(true);

    const line = formatStructuredLog("info", "User signed in", { token: "xyz" });
    const parsed = JSON.parse(line) as { level: string; message: string; meta: { token: string } };
    expect(parsed.level).toBe("info");
    expect(parsed.message).toBe("User signed in");
    expect(parsed.meta.token).toBe("[REDACTED]");
  });

  it("returns 200 OK from GET /api/health with no-store caching", async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const json = await res.json();
    expect(json.data.status).toBe("ok");
    expect(typeof json.data.uptimeSeconds).toBe("number");
  });
});
