/** Longest accepted callback URL, to bound what the router will navigate to. */
const MAX_CALLBACK_LENGTH = 512;

/** Characters never legitimate in an in-app destination. */
const UNSAFE_CHARS = /[\u0000-\u001F\u007F\\]/;

/**
 * Sanitises a `callbackUrl` query value into a safe in-app destination.
 *
 * Only same-origin, single-slash paths are accepted — `//evil.example` and
 * `https://evil.example` both fall back — so a crafted sign-in link can never
 * bounce a member off-site after authentication.
 */
export function safeCallbackUrl(
  raw: string | null | undefined,
  fallback = "/",
): string {
  if (typeof raw !== "string") {
    return fallback;
  }

  const value = raw.trim();
  if (value === "" || value.length > MAX_CALLBACK_LENGTH) {
    return fallback;
  }

  // Relative paths only, and never protocol-relative (`//host`).
  if (!value.startsWith("/") || value.startsWith("//")) {
    return fallback;
  }

  if (UNSAFE_CHARS.test(value)) {
    return fallback;
  }

  return value;
}
