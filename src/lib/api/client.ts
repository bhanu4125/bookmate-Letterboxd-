import type { ApiErrorCode } from "./codes";

/**
 * Browser-side caller for Bookmate's JSON API.
 *
 * Understands the standard envelope (`{ data }` / `{ error }`) and turns
 * failures into an `ApiRequestError` carrying the machine-readable code, so
 * forms can map field errors without re-parsing responses.
 *
 * Deliberately free of `next/server` imports — this module runs in the
 * browser.
 */

export interface ApiSuccessBody<T> {
  data: T;
}

export interface ApiFailureBody {
  error: {
    code: ApiErrorCode;
    message: string;
    details?: unknown;
  };
}

export type ApiEnvelope<T> = ApiSuccessBody<T> | ApiFailureBody;

/** Raised when a request fails or the server reports an error envelope. */
export class ApiRequestError extends Error {
  readonly code: ApiErrorCode;
  readonly details?: unknown;

  constructor(code: ApiErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = "ApiRequestError";
    this.code = code;
    this.details = details;
  }
}

/** Type guard distinguishing the failure envelope from the success one. */
export function isFailureBody(
  body: ApiEnvelope<unknown> | null,
): body is ApiFailureBody {
  return body !== null && "error" in body;
}

/**
 * GETs a JSON envelope and unwraps the `data` payload.
 * Throws `ApiRequestError` for every non-success outcome.
 */
export async function getJson<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetch(path, init);

  const payload = (await response.json().catch(() => null)) as
    | ApiEnvelope<T>
    | null;

  if (isFailureBody(payload)) {
    throw new ApiRequestError(
      payload.error.code,
      payload.error.message,
      payload.error.details,
    );
  }

  if (payload === null || !response.ok) {
    throw new ApiRequestError(
      "INTERNAL",
      response.ok
        ? "The server returned an unreadable response"
        : "Something went wrong. Try again.",
    );
  }

  return payload.data;
}

/**
 * POSTs a JSON body and unwraps the `data` payload.
 * Throws `ApiRequestError` for every non-success outcome.
 */
export async function postJson<T>(
  path: string,
  body: unknown,
  init: RequestInit = {},
): Promise<T> {
  return sendJson<T>(path, "POST", body, init);
}

/** PATCHs a JSON body; see `postJson`. */
export async function patchJson<T>(
  path: string,
  body: unknown,
  init: RequestInit = {},
): Promise<T> {
  return sendJson<T>(path, "PATCH", body, init);
}

/** PUTs a JSON body; see `postJson`. */
export async function putJson<T>(
  path: string,
  body: unknown,
  init: RequestInit = {},
): Promise<T> {
  return sendJson<T>(path, "PUT", body, init);
}

/** Sends a body-less request of the given method (e.g. DELETE). */
export async function deleteJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  return sendJson<T>(path, "DELETE", undefined, init);
}

async function sendJson<T>(
  path: string,
  method: string,
  body: unknown,
  init: RequestInit = {},
): Promise<T> {
  const { headers, ...rest } = init;

  const response = await fetch(path, {
    method,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    ...rest,
    headers: { "Content-Type": "application/json", ...headers },
  });

  const payload = (await response.json().catch(() => null)) as
    | ApiEnvelope<T>
    | null;

  if (isFailureBody(payload)) {
    throw new ApiRequestError(
      payload.error.code,
      payload.error.message,
      payload.error.details,
    );
  }

  if (payload === null || !response.ok) {
    throw new ApiRequestError(
      "INTERNAL",
      response.ok
        ? "The server returned an unreadable response"
        : "Something went wrong. Try again.",
    );
  }

  return payload.data;
}
