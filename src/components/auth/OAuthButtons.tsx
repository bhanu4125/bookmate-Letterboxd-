"use client";

import { signIn } from "next-auth/react";
import { useState } from "react";

import { ProviderIcon } from "./ProviderIcon";
import { Button } from "@/components/ui/Button";

/** Display copy per provider, keyed by NextAuth provider id. */
const PROVIDER_LABELS: Record<string, string> = {
  google: "Continue with Google",
  github: "Continue with GitHub",
};

export interface OAuthButtonsProps {
  /** Ids returned by `enabledProviderIds()`. */
  providers: string[];
  /** Sanitised destination to return to after a successful sign-in. */
  callbackUrl: string;
}

/**
 * One full-width button per configured OAuth provider. Unconfigured
 * providers are never rendered, so the UI always matches what the API
 * actually offers.
 */
export function OAuthButtons({ providers, callbackUrl }: OAuthButtonsProps) {
  const [pending, setPending] = useState<string | null>(null);

  if (providers.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-2">
      {providers.map((provider) => (
        <Button
          key={provider}
          variant="secondary"
          className="w-full justify-start gap-3"
          loading={pending === provider}
          disabled={pending !== null}
          onClick={() => {
            setPending(provider);
            void signIn(provider, { callbackUrl });
          }}
        >
          <ProviderIcon provider={provider} />
          {PROVIDER_LABELS[provider] ?? `Continue with ${provider}`}
        </Button>
      ))}
    </div>
  );
}
