import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ApiRequestError,
  getJson,
  isFailureBody,
  postJson,
} from "@/lib/api/client";

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubFetch(
  respond: () => Response,
): ReturnType<typeof vi.fn> {
  const mock = vi.fn(async () => respond());
  vi.stubGlobal("fetch", mock);
  return mock;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("postJson", () => {
  it("sends a JSON POST with the standard content type", async () => {
    const mock = stubFetch(() => jsonResponse({ data: { ok: true } }, 201));

    await postJson("/api/things", { title: "Dune" });

    expect(mock).toHaveBeenCalledTimes(1);
    const [path, init] = mock.mock.calls[0] as [string, RequestInit];
    expect(path).toBe("/api/things");
    expect(init.method).toBe("POST");
    expect(init.body).toBe(JSON.stringify({ title: "Dune" }));
    expect((init.headers as Record<string, string>)["Content-Type"]).toBe(
      "application/json",
    );
  });

  it("unwraps the data payload", async () => {
    stubFetch(() => jsonResponse({ data: { id: "abc" } }, 201));

    await expect(postJson<{ id: string }>("/api/things", {})).resolves.toEqual({
      id: "abc",
    });
  });

  it("surfaces an error envelope as a coded ApiRequestError", async () => {
    stubFetch(() =>
      jsonResponse(
        {
          error: {
            code: "CONFLICT",
            message: "That username is taken",
            details: { field: "username" },
          },
        },
        409,
      ),
    );

    const error = await postJson("/api/auth/register", {}).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ApiRequestError);
    const apiError = error as ApiRequestError;
    expect(apiError.code).toBe("CONFLICT");
    expect(apiError.message).toBe("That username is taken");
    expect(apiError.details).toEqual({ field: "username" });
  });

  it("maps a validation envelope onto field details", async () => {
    stubFetch(() =>
      jsonResponse(
        {
          error: {
            code: "BAD_REQUEST",
            message: "Validation failed",
            details: { email: ["Enter a valid email address"] },
          },
        },
        400,
      ),
    );

    const error = (await postJson("/api/auth/register", {}).catch(
      (caught: unknown) => caught,
    )) as ApiRequestError;

    expect(error.details).toEqual({ email: ["Enter a valid email address"] });
  });

  it("throws INTERNAL when the body is not readable", async () => {
    stubFetch(() => new Response("<html>boom</html>", { status: 200 }));

    const error = (await postJson("/api/things", {}).catch(
      (caught: unknown) => caught,
    )) as ApiRequestError;

    expect(error).toBeInstanceOf(ApiRequestError);
    expect(error.code).toBe("INTERNAL");
  });

  it("throws INTERNAL for a non-2xx response without an error envelope", async () => {
    stubFetch(() => new Response("", { status: 502 }));

    const error = (await postJson("/api/things", {}).catch(
      (caught: unknown) => caught,
    )) as ApiRequestError;

    expect(error.code).toBe("INTERNAL");
    expect(error.message).toBe("Something went wrong. Try again.");
  });

  it("propagates network failures untouched", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("offline");
      }),
    );

    await expect(postJson("/api/things", {})).rejects.toThrow("offline");
  });
});

describe("getJson", () => {
  it("unwraps the data payload and forwards the init", async () => {
    const mock = stubFetch(() =>
      jsonResponse({ data: { hits: [], total: 0 } }),
    );

    const result = await getJson<{ hits: unknown[]; total: number }>(
      "/api/books/search?q=dune",
      { headers: { Accept: "application/json" } },
    );

    expect(result).toEqual({ hits: [], total: 0 });
    const [, init] = mock.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>)["Accept"]).toBe(
      "application/json",
    );
  });

  it("surfaces error envelopes as coded ApiRequestErrors", async () => {
    stubFetch(() =>
      jsonResponse(
        { error: { code: "RATE_LIMITED", message: "Slow down" } },
        429,
      ),
    );

    const error = (await getJson("/api/books/search").catch(
      (caught: unknown) => caught,
    )) as ApiRequestError;

    expect(error).toBeInstanceOf(ApiRequestError);
    expect(error.code).toBe("RATE_LIMITED");
  });
});

describe("isFailureBody", () => {
  it("recognises the error envelope", () => {
    expect(
      isFailureBody({ error: { code: "NOT_FOUND", message: "Nope" } }),
    ).toBe(true);
  });

  it("rejects the success envelope and null", () => {
    expect(isFailureBody({ data: { id: "1" } })).toBe(false);
    expect(isFailureBody(null)).toBe(false);
  });
});
