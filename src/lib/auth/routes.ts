/**
 * Route protection rules shared by the middleware, server guards, and tests.
 *
 * Pure by design — no Next.js, NextAuth, or runtime imports — so the same
 * decision runs at the edge, on the server, and under Vitest without drift.
 */

/** Surfaces that require a signed-in member. */
export const PROTECTED_PREFIXES = [
  "/settings",
  "/import",
  "/challenges",
  "/onboarding",
] as const;

/** Pages a signed-in member should never see again. */
export const AUTH_PAGES = ["/login", "/register"] as const;

/**
 * True when `pathname` is inside a protected surface.
 * Boundary-aware, so `/settings` matches but `/settings-api` does not.
 */
export function isProtectedPath(pathname: string): boolean {
  return (PROTECTED_PREFIXES as readonly string[]).some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/** True when `pathname` is a sign-in/sign-up page. */
export function isAuthPage(pathname: string): boolean {
  return (AUTH_PAGES as readonly string[]).includes(pathname);
}

/** What the router should do with a request for `pathname`. */
export type RouteDecision =
  /** Let the request through. */
  | "allow"
  /** Send an anonymous visitor to the sign-in page. */
  | "sign-in"
  /** Send a signed-in member away from an auth page. */
  | "home";

/** Resolves the action for a path given whether a member is signed in. */
export function decideRoute(pathname: string, isLoggedIn: boolean): RouteDecision {
  if (isAuthPage(pathname)) {
    return isLoggedIn ? "home" : "allow";
  }
  if (isProtectedPath(pathname) && !isLoggedIn) {
    return "sign-in";
  }
  return "allow";
}

/**
 * The matcher patterns `src/middleware.ts` must declare.
 *
 * Next.js only recognises a *literal* `config.matcher`, so the middleware
 * spells these out itself; `src/tests/auth-routes.test.ts` reads that file
 * and fails if the two ever drift apart.
 */
export function authMatcherPatterns(): string[] {
  return [
    ...AUTH_PAGES,
    ...PROTECTED_PREFIXES.map((prefix) => `${prefix}/:path*`),
  ];
}
