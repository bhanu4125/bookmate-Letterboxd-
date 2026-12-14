import type { NextAuthConfig } from "next-auth";

import { applyTokenToSession, enrichTokenFromUser } from "./session";

/**
 * Base NextAuth v5 configuration.
 *
 * Deliberately edge-safe: it imports no Mongoose models, bcrypt, or Node-only
 * APIs so `src/middleware.ts` can reuse it at the edge. Providers that need
 * Node runtime APIs are composed in `./index.ts` instead.
 */
export const authConfig: NextAuthConfig = {
  /** JWT sessions — no database adapter required, enriched per request. */
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 24 * 30, // 30 days
    updateAge: 60 * 60 * 24, // refresh claims once a day
  },

  /** Custom auth pages, styled by the (auth) route group. */
  pages: {
    signIn: "/login",
    error: "/login",
    newUser: "/onboarding",
  },

  /** Secret comes from AUTH_SECRET / NEXTAUTH_SECRET in the environment. */
  secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,

  /** Trust the Host header behind proxies (Vercel, nginx). */
  trustHost: true,

  providers: [],

  callbacks: {
    /**
     * Runs on sign-in (when `user` is present) and on every subsequent
     * request. Copies identity onto the token once, then keeps it warm.
     */
    jwt({ token, user }) {
      return user ? enrichTokenFromUser(token, user) : token;
    },

    /** Projects token identity onto the session handed to the client. */
    session({ session, token }) {
      return applyTokenToSession(session, token);
    },

    /**
     * Authorizes protected routes at the middleware layer.
     * Unauthenticated users are redirected to the sign-in page with a
     * callback URL so they land where they intended.
     */
    authorized({ auth, request }) {
      const isLoggedIn = auth?.user != null;
      const { pathname } = request.nextUrl;

      const isProtected =
        pathname.startsWith("/settings") ||
        pathname.startsWith("/import") ||
        pathname.startsWith("/challenges") ||
        pathname.startsWith("/onboarding");

      const isAuthPage =
        pathname === "/login" || pathname === "/register";

      if (isAuthPage) {
        return isLoggedIn
          ? Response.redirect(new URL("/", request.nextUrl))
          : true;
      }

      if (isProtected && !isLoggedIn) {
        return false;
      }

      return true;
    },
  },
};
