import { afterEach, describe, expect, it, vi } from "vitest";
import type { Provider } from "next-auth/providers/index";

import { buildProviders, enabledProviderIds } from "@/lib/auth/providers";

const ORIGINAL_ENV = { ...process.env };

/** Reads a provider's `id`, tolerating callable providers in the union. */
function providerId(provider: Provider): string {
  return (provider as { id: string }).id;
}

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
  vi.resetModules();
});

describe("buildProviders", () => {
  it("always includes the credentials provider", async () => {
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    delete process.env.GITHUB_CLIENT_ID;
    delete process.env.GITHUB_CLIENT_SECRET;

    const providers = buildProviders();

    expect(providers).toHaveLength(1);
    expect(providerId(providers[0] as Provider)).toBe("credentials");
  });

  it("registers Google only when fully configured", async () => {
    process.env.GOOGLE_CLIENT_ID = "id";
    delete process.env.GOOGLE_CLIENT_SECRET;
    delete process.env.GITHUB_CLIENT_ID;
    delete process.env.GITHUB_CLIENT_SECRET;

    expect(buildProviders().map(providerId)).toEqual(["credentials"]);

    process.env.GOOGLE_CLIENT_SECRET = "secret";
    expect(buildProviders().map(providerId)).toEqual(["credentials", "google"]);
  });

  it("registers GitHub only when fully configured", async () => {
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    process.env.GITHUB_CLIENT_ID = "id";
    process.env.GITHUB_CLIENT_SECRET = "secret";

    expect(buildProviders().map(providerId)).toEqual(["credentials", "github"]);
  });

  it("registers all three when every credential is present", () => {
    process.env.GOOGLE_CLIENT_ID = "id";
    process.env.GOOGLE_CLIENT_SECRET = "secret";
    process.env.GITHUB_CLIENT_ID = "id";
    process.env.GITHUB_CLIENT_SECRET = "secret";

    expect(buildProviders().map(providerId)).toEqual([
      "credentials",
      "google",
      "github",
    ]);
  });
});

describe("enabledProviderIds", () => {
  it("always offers credentials", () => {
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    delete process.env.GITHUB_CLIENT_ID;
    delete process.env.GITHUB_CLIENT_SECRET;

    expect(enabledProviderIds()).toEqual(["credentials"]);
  });

  it("advertises only fully configured OAuth providers", () => {
    process.env.GOOGLE_CLIENT_ID = "id";
    delete process.env.GOOGLE_CLIENT_SECRET;
    process.env.GITHUB_CLIENT_ID = "id";
    process.env.GITHUB_CLIENT_SECRET = "secret";

    expect(enabledProviderIds()).toEqual(["credentials", "github"]);
  });

  it("stays in step with the registered provider list", () => {
    process.env.GOOGLE_CLIENT_ID = "id";
    process.env.GOOGLE_CLIENT_SECRET = "secret";
    process.env.GITHUB_CLIENT_ID = "id";
    process.env.GITHUB_CLIENT_SECRET = "secret";

    expect(enabledProviderIds()).toEqual(buildProviders().map(providerId));
  });
});
