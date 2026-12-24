import { describe, expect, it, vi } from "vitest";
import {
  buildExportBundle,
  formatExportBundleAsMarkdown,
  type BundleDataSource,
} from "@/lib/services/bundleExport";

const mockSource: BundleDataSource = {
  async getLogs() {
    return [
      {
        id: "log-1",
        bookTitle: "Dune",
        bookAuthors: ["Frank Herbert"],
        rating: 5,
        status: "finished",
      },
    ];
  },
  async getReviews() {
    return [
      {
        id: "rev-1",
        bookTitle: "Dune",
        rating: 5,
        body: "Masterpiece of ecological sci-fi.",
      },
    ];
  },
};

vi.mock("@/lib/auth/guards", () => ({
  requireApiUser: vi.fn(async () => ({
    id: "u1",
    username: "reader1",
    displayName: "Reader One",
  })),
}));

vi.mock("@/lib/services/bundleExport", async () => {
  const actual = await vi.importActual<typeof import("@/lib/services/bundleExport")>(
    "@/lib/services/bundleExport"
  );
  return {
    ...actual,
    exportUserArchiveBundle: (
      profile: Parameters<typeof actual.exportUserArchiveBundle>[0],
      customSource = mockSource
    ) => actual.exportUserArchiveBundle(profile, customSource),
  };
});

import { GET } from "@/app/api/export/bundle/route";

describe("Full archive bundle export", () => {
  it("strips secret fields and formats JSON and Markdown archives", () => {
    const bundle = buildExportBundle({
      profile: {
        id: "u1",
        username: "alice",
        displayName: "Alice",
        bio: "Sci-fi reader",
        passwordHash: "secret-hash-never-export",
        resetToken: "token-123",
      },
      logs: [
        { id: "l1", bookTitle: "The Left Hand of Darkness", rating: 4.5, status: "finished" },
      ],
      reviews: [
        { id: "r1", bookTitle: "The Left Hand of Darkness", body: "Unforgettable worldbuilding." },
      ],
      exportedAt: "2026-12-24T00:00:00.000Z",
    });

    const raw = JSON.stringify(bundle);
    expect(raw).not.toContain("secret-hash-never-export");
    expect(raw).not.toContain("token-123");
    expect(bundle.stats).toEqual({ logCount: 1, reviewCount: 1 });

    const md = formatExportBundleAsMarkdown(bundle);
    expect(md).toContain("# Bookmate Archive — @alice");
    expect(md).toContain("**The Left Hand of Darkness** (4.5★)");
    expect(md).toContain("Unforgettable worldbuilding.");
  });

  it("serves JSON and Markdown downloads from GET /api/export/bundle", async () => {
    const jsonRes = await GET(new Request("http://localhost/api/export/bundle"));
    expect(jsonRes.status).toBe(200);
    expect(jsonRes.headers.get("content-type")).toContain("application/json");
    const jsonBody = await jsonRes.json();
    expect(jsonBody.profile.username).toBe("reader1");
    expect(jsonBody.logs).toHaveLength(1);

    const mdRes = await GET(
      new Request("http://localhost/api/export/bundle?format=markdown")
    );
    expect(mdRes.status).toBe(200);
    expect(mdRes.headers.get("content-type")).toContain("text/markdown");
    const mdText = await mdRes.text();
    expect(mdText).toContain("# Bookmate Archive — @reader1");
  });
});
