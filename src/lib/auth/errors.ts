/**
 * Maps NextAuth error codes onto copy a member can act on.
 *
 * Kept free of framework imports so both the client form and unit tests can
 * consume it without pulling in `next/server`.
 */

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  CredentialsSignin: "That email and password don't match an account.",
  SessionRequired: "Sign in to continue.",
  AccessDenied: "You don't have access to this account.",
  Verification: "That sign-in link has expired. Request a new one.",
  OAuthSignin: "Couldn't start the sign-in flow. Try again.",
  OAuthCallback: "The sign-in flow was interrupted. Try again.",
  OAuthAccountNotLinked:
    "That email is already linked to a different sign-in method.",
  OAuthCreateAccount: "Couldn't create your account. Try again.",
  EmailCreateAccount: "Couldn't create your account. Try again.",
  Callback: "The sign-in flow was interrupted. Try again.",
  Configuration: "Sign-in is temporarily unavailable. Try again later.",
  Default: "Something went wrong. Try again.",
};

/** Human-readable message for a NextAuth error code. */
export function describeAuthError(code: string | undefined | null): string {
  if (code === undefined || code === null || code === "") {
    return AUTH_ERROR_MESSAGES.Default ?? "Something went wrong. Try again.";
  }
  return AUTH_ERROR_MESSAGES[code] ?? AUTH_ERROR_MESSAGES.Default ??
    "Something went wrong. Try again.";
}
