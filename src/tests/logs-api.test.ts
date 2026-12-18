import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  user: {
    id: "64b7f0d2c2a4a1b8c3d4e5f6",
    username: "bhanu4125",
    name: "Bhanu",
    email: "bhanu@example.com",
    image: null,
  },
  signedIn: true,
}));

vi.mock("@/lib/auth/guards", () => ({
  requireApiUser: async () => {
    if (!mocks.signedIn) {
      const { ApiError } = await import("@/lib/api");
      throw new ApiError("UNAUTHORIZED", "Sign in to continue");
    }
    return mocks.user;
  },
}));

vi.mock("@/lib/services/readingLogService", async (importOriginal) => {
  const actual = await importOriginal<
    typeof import("@/lib/services/readingLogService")
  >();
  const store = actual.createInMemoryReadingLogStore();
  (globalThis as unknown as { __logStore: unknown }).__logStore = store;
  return {
    ...actual,
    createReadingLog: (
      user: { id: string; username: string },
      input: Parameters<typeof actual.createReadingLog>[1],
    ) => actual.createReadingLog(user, input, store),
    listLogsForUser: (
      userId: string,
      filters: Parameters<typeof actual.listLogsForUser>[1],
    ) => actual.listLogsForUser(userId, filters, store),
    updateReadingLog: (
      userId: string,
      logId: string,
      input: Parameters<typeof actual.updateReadingLog>[2],
    ) => actual.updateReadingLog(userId, logId, input, store),
    deleteReadingLog: (userId: string, logId: string) =>
      actual.deleteReadingLog(userId, logId, store),
  };
});

import { GET, POST } from "@/app/api/logs/route";
import { DELETE, PATCH } from "@/app/api/logs/[id]/route";

function jsonRequest(path: string, body: unknown, method = "POST"): Request {
  return new Request(`https://bookmate.example${path}`, {
    method,
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function logBody(overrides: Record<string, unknown> = {}) {
  return {
    book: {
      workId: "OL27482W",
      title: "The Hobbit",
      authors: ["J.R.R. Tolkien"],
      coverId: 14627509,
      coverImageUrl: null,
      firstPublishYear: 1937,
    },
    readDate: "2026-01-15",
    rating: 4.5,
    liked: true,
    tags: ["fantasy"],
    review: "",
    containsSpoiler: false,
    isRewatch: false,
    ...overrides,
  };
}

describe("logs API", () => {
  beforeEach(() => {
    mocks.signedIn = true;
  });

  it("creates a log with 201 and the public projection", async () => {
    const res = await POST(jsonRequest("/api/logs", logBody()));
    expect(res.status).toBe(201);
    const body = (await res.json()) as { data: { title: string; id: string } };
    expect(body.data.title).toBe("The Hobbit");
    expect(body.data.id).toBeTruthy();
    expect(res.headers.get("x-ratelimit-limit")).toBeTruthy();
  });

  it("rejects a duplicate same-day log with 409", async () => {
    const first = await POST(
      jsonRequest("/api/logs", logBody({ readDate: "2026-02-01" })),
    );
    expect(first.status).toBe(201);
    const dup = await POST(
      jsonRequest("/api/logs", logBody({ readDate: "2026-02-01" })),
    );
    expect(dup.status).toBe(409);
    const body = (await dup.json()) as { error: { code: string } };
    expect(body.error.code).toBe("CONFLICT");
  });

  it("maps validation failures and malformed JSON to 400", async () => {
    const bad = await POST(
      jsonRequest("/api/logs", logBody({ book: { workId: "bad", title: "X" } })),
    );
    expect(bad.status).toBe(400);

    const malformed = await POST(jsonRequest("/api/logs", "{nope"));
    expect(malformed.status).toBe(400);
  });

  it("requires sign-in", async () => {
    mocks.signedIn = false;
    const res = await POST(jsonRequest("/api/logs", logBody()));
    expect(res.status).toBe(401);
  });

  it("lists, filters and paginates the caller's diary", async () => {
    await POST(jsonRequest("/api/logs", logBody({ readDate: "2026-03-01" })));
    await POST(jsonRequest("/api/logs", logBody({ readDate: "2026-03-10" })));
    await POST(jsonRequest("/api/logs", logBody({ readDate: "2025-03-10" })));

    const all = await GET(
      new Request("https://bookmate.example/api/logs?year=2026&month=3"),
    );
    expect(all.status).toBe(200);
    const allBody = (await all.json()) as {
      data: { logs: { readDate: string }[]; nextCursor: string | null };
    };
    expect(allBody.data.logs).toHaveLength(2);
    expect(allBody.data.logs[0]?.readDate.slice(0, 10)).toBe("2026-03-10");

    const page = await GET(
      new Request("https://bookmate.example/api/logs?limit=1"),
    );
    const pageBody = (await page.json()) as {
      data: { logs: unknown[]; nextCursor: string | null };
    };
    expect(pageBody.data.logs).toHaveLength(1);
    expect(pageBody.data.nextCursor).toBeTruthy();
  });

  it("patches and deletes an owned log; 404s unknown ids", async () => {
    const createdRes = await POST(
      jsonRequest("/api/logs", logBody({ readDate: "2026-04-01" })),
    );
    const createdBody = (await createdRes.json()) as { data: { id: string } };
    const id = createdBody.data.id;

    const patched = await PATCH(
      jsonRequest(`/api/logs/${id}`, { rating: 5, liked: false }, "PATCH"),
      { params: { id } },
    );
    expect(patched.status).toBe(200);
    const patchedBody = (await patched.json()) as { data: { rating: number } };
    expect(patchedBody.data.rating).toBe(5);

    const missing = await PATCH(
      jsonRequest("/api/logs/nope", { rating: 1 }, "PATCH"),
      { params: { id: "nope" } },
    );
    expect(missing.status).toBe(404);

    const deleted = await DELETE(
      new Request(`https://bookmate.example/api/logs/${id}`, { method: "DELETE" }),
      { params: { id } },
    );
    expect(deleted.status).toBe(204);

    const gone = await DELETE(
      new Request(`https://bookmate.example/api/logs/${id}`, { method: "DELETE" }),
      { params: { id } },
    );
    expect(gone.status).toBe(404);
  });
});
