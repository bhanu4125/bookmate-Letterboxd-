import type { Provider } from "next-auth/providers/index";

import { credentialsProvider } from "./credentials";
import { githubProvider } from "./github";
import { googleProvider } from "./google";

/** Providers Bookmate knows how to sign members in with. */
export type AuthProviderId = "credentials" | "google" | "github";

interface ProviderEntry {
  id: AuthProviderId;
  /** True when every credential the provider needs is present. */
  isConfigured: () => boolean;
  create: () => Provider;
}

/**
 * Single source of truth for which providers exist and how each one decides
 * whether it is usable. Both `buildProviders` (runtime) and
 * `enabledProviderIds` (UI) read it, so a hidden button can never drift from
 * the registered provider list.
 */
const REGISTRY: ProviderEntry[] = [
  {
    id: "credentials",
    isConfigured: () => true,
    create: () => credentialsProvider,
  },
  {
    id: "google",
    isConfigured: () =>
      Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    create: () => googleProvider,
  },
  {
    id: "github",
    isConfigured: () =>
      Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
    create: () => githubProvider,
  },
];

/** Builds the active provider list from the environment. */
export function buildProviders(): Provider[] {
  return REGISTRY.filter((entry) => entry.isConfigured()).map((entry) =>
    entry.create(),
  );
}

/**
 * Ids of the providers this deployment can offer, for rendering sign-in
 * buttons. A half-configured deployment simply omits the button.
 */
export function enabledProviderIds(): AuthProviderId[] {
  return REGISTRY.filter((entry) => entry.isConfigured()).map(
    (entry) => entry.id,
  );
}

export { credentialsProvider } from "./credentials";
export { githubProvider } from "./github";
export { googleProvider } from "./google";
