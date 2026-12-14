import { NextResponse } from "next/server";
import type { ZodSchema } from "zod";

import { statusByCode } from "./codes";
import type { ApiErrorCode } from "./codes";
import { formatZodError } from "@/lib/validators/format";

export { formatZodError };
export type { ApiErrorCode } from "./codes";
export { statusByCode } from "./codes";

/**
 * Standardized JSON response helpers so every API route speaks the same
 * envelope: `{ data }` on success, `{ error: { code, message, details? } }`
 * on failure.
 */

/** Application error carrying a stable machine-readable code. */
export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly details?: unknown;
  /** Extra response headers (e.g. `Retry-After` on 429s). */
  readonly headers?: Record<string, string>;

  constructor(
    code: ApiErrorCode,
    message: string,
    details?: unknown,
    headers?: Record<string, string>,
  ) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = statusByCode[code];
    this.details = details;
    this.headers = headers;
  }
}

/** Successful 200 response with a `data` payload. */
export function ok<T>(data: T, init?: ResponseInit): NextResponse {
  return NextResponse.json({ data }, init);
}

/** Created 201 response with a `data` payload. */
export function created<T>(data: T, init?: ResponseInit): NextResponse {
  return NextResponse.json({ data }, { status: 201, ...init });
}

/** No-content 204 response. */
export function noContent(): NextResponse {
  return new NextResponse(null, { status: 204 });
}

/** Error response in the standard envelope. */
export function fail(
  code: ApiErrorCode,
  message: string,
  details?: unknown,
  headers?: Record<string, string>,
): NextResponse {
  return NextResponse.json(
    { error: { code, message, ...(details === undefined ? {} : { details }) } },
    { status: statusByCode[code], ...(headers !== undefined ? { headers } : {}) },
  );
}

/** Returns validated data or throws an `ApiError` describing every issue. */
export function parseOrThrow<T>(schema: ZodSchema<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new ApiError("BAD_REQUEST", "Validation failed", formatZodError(result.error));
  }
  return result.data;
}

/**
 * Next.js signals redirects, not-found, and "this must be dynamic" through
 * thrown errors carrying a `digest`. Those are control flow, not failures —
 * rethrowing keeps the router's behaviour intact.
 */
function isNextInternalError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  const digest = (error as { digest?: unknown }).digest;
  if (typeof digest !== "string") {
    return false;
  }
  return (
    digest === "DYNAMIC_SERVER_USAGE" ||
    digest.startsWith("NEXT_REDIRECT;") ||
    digest.startsWith("NEXT_NOT_FOUND;") ||
    digest.startsWith("NEXT_TOO_MANY_REDIRECTS;")
  );
}

/**
 * Wraps a route handler so thrown `ApiError`s and unexpected exceptions
 * become standard error envelopes instead of stack traces.
 */
export function handleApi<T extends unknown[]>(
  handler: (...args: T) => Promise<NextResponse>,
): (...args: T) => Promise<NextResponse> {
  return async (...args: T) => {
    try {
      return await handler(...args);
    } catch (error) {
      if (error instanceof ApiError) {
        return fail(error.code, error.message, error.details, error.headers);
      }
      if (isNextInternalError(error)) {
        throw error;
      }
      console.error("[api] Unhandled error:", error);
      return fail("INTERNAL", "An unexpected error occurred");
    }
  };
}
