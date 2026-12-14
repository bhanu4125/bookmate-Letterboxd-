import type { NextAuthConfig } from "next-auth";

import { decideRoute } from "./routes";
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
     *
     * The decision itself lives in `./routes` so middleware, server guards,
     * and tests all agree on what is protected.
     */
    authorized({ auth, request }) {
      const decision = decideRoute(
        request.nextUrl.pathname,
        auth?.user != null,
      );

      if (decision === "sign-in") {
        // `false` makes NextAuth bounce to the sign-in page carrying the
        // original URL as `callbackUrl`, so members land where they meant to.
        return false;
      }

      if (decision === "home") {
        return Response.redirect(new URL("/", request.nextUrl));
      }

      return true;
    },
  },
};
