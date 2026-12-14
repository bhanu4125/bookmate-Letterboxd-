import type { Provider } from "next-auth/providers/index";

import { credentialsProvider } from "./credentials";
import { githubProvider } from "./github";
import { googleProvider } from "./google";

/**
 * Builds the active provider list from the environment.
 *
 * Credentials is always available; an OAuth provider is only registered when
 * *both* of its credentials are present, so a half-configured deployment
 * hides the button instead of failing at sign-in time.
 */
export function buildProviders(): Provider[] {
  const providers: Provider[] = [credentialsProvider];

  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    providers.push(googleProvider);
  }

  if (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) {
    providers.push(githubProvider);
  }

  return providers;
}

export { credentialsProvider } from "./credentials";
export { githubProvider } from "./github";
export { googleProvider } from "./google";
