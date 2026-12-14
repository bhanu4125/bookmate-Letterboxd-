import NextAuth from "next-auth";

import { authConfig } from "@/lib/auth/config";

/**
 * Edge middleware guarding Bookmate's member-only surfaces.
 *
 * A dedicated `NextAuth(authConfig)` instance is built here so the edge
 * bundle only ever sees the JWT config — never the Node-side provider stack
 * (bcrypt, Mongoose) composed in `src/lib/auth/index.ts`.
 *
 * Returns `false` for anonymous visitors on protected paths, which NextAuth
 * turns into a redirect to `/login?callbackUrl=…`.
 */
const { auth } = NextAuth(authConfig);

export default auth;

/**
 * Scoped to auth-relevant routes so the public catalog never pays for a JWT
 * decode. Next.js only recognises a literal here — keep it in step with
 * `authMatcherPatterns()` in `src/lib/auth/routes.ts` — Next.js cannot
 * resolve an imported identifier here, so the list is duplicated and
 * asserted against that function by `src/tests/auth-routes.test.ts`.
 */
export const config = {
  matcher: [
    "/login",
    "/register",
    "/settings/:path*",
    "/import/:path*",
    "/challenges/:path*",
    "/onboarding/:path*",
  ],
};
