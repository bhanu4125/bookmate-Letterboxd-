import NextAuth from "next-auth";

import { authConfig } from "./config";
import { buildProviders } from "./providers";

/**
 * The composed NextAuth instance.
 *
 * `config.ts` stays edge-safe for middleware; this module is the Node-side
 * entry point that layers runtime-dependent providers on top and exports the
 * helpers used across the app.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: buildProviders(),
});

/** Convenience re-exports so consumers need only import from `@/lib/auth`. */
export { authConfig } from "./config";
export { buildProviders } from "./providers";
export { applyTokenToSession, enrichTokenFromUser, identityFromToken } from "./session";
export type { TokenIdentity } from "./session";
