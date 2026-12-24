import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  createInMemoryReportStore,
  listContentReports,
  submitContentReport,
  updateContentReportStatus,
} from "@/lib/services/reportService";
import { ReportContentModal } from "@/components/social/ReportContentModal";

const mockStore = createInMemoryReportStore();

vi.mock("@/lib/auth/guards", () => ({
  requireApiUser: vi.fn(async () => ({ id: "user-1", username: "reader1" })),
}));

vi.mock("@/lib/services/reportService", async () => {
  const actual = await vi.importActual<typeof import("@/lib/services/reportService")>(
    "@/lib/services/reportService"
  );
  return {
    ...actual,
    submitContentReport: (
      reporterId: string,
      input: Parameters<typeof actual.submitContentReport>[1],
      customStore = mockStore
    ) => actual.submitContentReport(reporterId, input, customStore),
  };
});

import { POST } from "@/app/api/reports/route";

describe("Moderation reports", () => {
  it("creates, deduplicates, lists, and updates report status", async () => {
    const store = createInMemoryReportStore();
    const created = await submitContentReport(
      "u1",
      {
        targetType: "review",
        targetId: "rev-1",
        reason: "spoilers",
        details: "Ends with major reveal",
      },
      store
    );
    expect(created.status).toBe("open");

    await expect(
      submitContentReport(
        "u1",
        {
          targetType: "review",
          targetId: "rev-1",
          reason: "spam",
          details: "",
        },
        store
      )
    ).rejects.toThrow("already reported");

    const openList = await listContentReports({ status: "open" }, store);
    expect(openList).toHaveLength(1);

    const resolved = await updateContentReportStatus(
      created.id,
      { status: "resolved", moderatorNote: "Added spoiler tag" },
      store
    );
    expect(resolved.status).toBe("resolved");
    expect(resolved.moderatorNote).toBe("Added spoiler tag");
  });

  it("handles POST /api/reports with validation and duplicate protection", async () => {
    const req = new Request("http://localhost/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetType: "comment",
        targetId: "c-42",
        reason: "harassment",
        details: "Abusive reply",
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.data.report.targetId).toBe("c-42");

    const dupRes = await POST(
      new Request("http://localhost/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType: "comment",
          targetId: "c-42",
          reason: "spam",
        }),
      })
    );
    expect(dupRes.status).toBe(409);
  });

  it("renders ReportContentModal with accessible fields and reasons", () => {
    const html = renderToStaticMarkup(
      <ReportContentModal targetType="review" targetId="rev-99" targetLabel="review" />
    );
    expect(html).toContain('role="dialog"');
    expect(html).toContain("Report review");
    expect(html).toContain("Unmarked plot spoilers");
    expect(html).toContain("Submit report");
  });
});
