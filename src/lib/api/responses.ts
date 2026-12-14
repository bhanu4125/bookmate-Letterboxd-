import { NextResponse } from "next/server";
import type { ZodError, ZodSchema } from "zod";

/**
 * Standardized JSON response helpers so every API route speaks the same
 * envelope: `{ data }` on success, `{ error: { code, message, details? } }`
 * on failure.
 */

export type ApiErrorCode =
  | "BAD_REQUEST"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "INTERNAL";

const statusByCode: Record<ApiErrorCode, number> = {
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  INTERNAL: 500,
};

/** Application error carrying a stable machine-readable code. */
export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly details?: unknown;

  constructor(code: ApiErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = statusByCode[code];
    this.details = details;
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
): NextResponse {
  return NextResponse.json(
    { error: { code, message, ...(details === undefined ? {} : { details }) } },
    { status: statusByCode[code] },
  );
}

/** Flattens a ZodError into a field → message map for form consumption. */
export function formatZodError(error: ZodError): Record<string, string[]> {
  const fields: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    const list = fields[key] ?? [];
    list.push(issue.message);
    fields[key] = list;
  }
  return fields;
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
        return fail(error.code, error.message, error.details);
      }
      console.error("[api] Unhandled error:", error);
      return fail("INTERNAL", "An unexpected error occurred");
    }
  };
}
