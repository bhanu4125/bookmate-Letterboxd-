import type { Session, User } from "next-auth";
import type { JWT } from "next-auth/jwt";

/**
 * Pure JWT ⇄ session enrichment helpers.
 *
 * Kept free of NextAuth runtime imports so they can be unit-tested directly.
 * The `jwt` callback copies identity fields off the freshly-authenticated
 * `User` onto the token; the `session` callback projects them back down onto
 * the browser-visible session.
 */

/** Identity fields carried on the token between requests. */
export interface TokenIdentity {
  id: string;
  username: string;
  name: string | null;
  email: string | null;
  image: string | null;
}

/**
 * Copies identity off the sign-in `User` onto the JWT.
 * Only runs on the request where the user first authenticates; later
 * requests receive the already-enriched token.
 */
export function enrichTokenFromUser(token: JWT, user: User): JWT {
  token.id = user.id;
  token.username = user.username;
  token.name = user.name ?? null;
  token.email = user.email ?? null;
  token.picture = user.image ?? null;
  return token;
}

/** Reads the identity back off a JWT, tolerating partially-filled tokens. */
export function identityFromToken(token: JWT): TokenIdentity {
  return {
    id: token.id ?? token.sub ?? "",
    username: token.username ?? "",
    name: token.name ?? null,
    email: token.email ?? null,
    image: token.picture ?? null,
  };
}

/**
 * Projects token identity onto the session object returned to the client.
 * Runs on every request so the session always reflects the token.
 */
export function applyTokenToSession(session: Session, token: JWT): Session {
  const identity = identityFromToken(token);
  session.user.id = identity.id;
  session.user.username = identity.username;
  session.user.name = identity.name;
  session.user.email = identity.email;
  session.user.image = identity.image;
  return session;
}
