import { redirect } from "next/navigation";
import type { Session } from "next-auth";

import { ApiError } from "@/lib/api";
import { auth } from "./index";
import { toSessionUser, type SessionUser } from "./sessionUser";

/**
 * Server-side session guards.
 *
 * Pages use the `require*` helpers (they redirect); API routes use
 * `requireApiUser` (it throws an `ApiError`, which `handleApi` turns into the
 * standard 401 envelope).
 */

/** Reads the current session, or `null` when nobody is signed in. */
export async function getSessionOrNull(): Promise<Session | null> {
  return (await auth()) ?? null;
}

/**
 * Requires a signed-in member for a page, redirecting to the sign-in page.
 * Pass the path you came from so the member returns there after signing in.
 */
export async function requireSession(callbackUrl = "/"): Promise<Session> {
  const session = await auth();
  if (session?.user?.id === undefined) {
    const query =
      callbackUrl === "/" ? "" : `?callbackUrl=${encodeURIComponent(callbackUrl)}`;
    redirect(`/login${query}`);
  }
  return session;
}

/** Requires a signed-in member and returns their identity. */
export async function requireUser(callbackUrl = "/"): Promise<SessionUser> {
  const user = toSessionUser(await requireSession(callbackUrl));
  if (user === null) {
    redirect("/login");
  }
  return user;
}

/**
 * Requires a signed-in member inside an API route.
 * Throws `ApiError("UNAUTHORIZED")` so `handleApi` renders a 401 envelope.
 */
export async function requireApiUser(): Promise<SessionUser> {
  const session = await auth();
  const user = toSessionUser(session);
  if (user === null) {
    throw new ApiError("UNAUTHORIZED", "Sign in to continue");
  }
  return user;
}
