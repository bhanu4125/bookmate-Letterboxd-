"use client";

import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";

import { OAuthButtons } from "./OAuthButtons";
import { describeAuthError } from "@/lib/auth/errors";
import { safeCallbackUrl } from "@/lib/utils/url";
import { formatZodError, loginSchema } from "@/lib/validators";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export interface LoginFormProps {
  /** OAuth provider ids this deployment offers (credentials is implicit). */
  oauthProviders: string[];
}

/**
 * Email/password sign-in plus the configured OAuth buttons.
 *
 * Client-side validation reuses the same `loginSchema` the API enforces, so
 * the messages a member sees never disagree with the server's.
 */
export function LoginForm({ oauthProviders }: LoginFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = safeCallbackUrl(searchParams.get("callbackUrl"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setFormError(null);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setFieldErrors(formatZodError(parsed.error));
      return;
    }
    setFieldErrors({});

    setSubmitting(true);
    try {
      const result = await signIn("credentials", {
        email: parsed.data.email,
        password: parsed.data.password,
        callbackUrl,
        redirect: false,
      });

      if (result?.error !== undefined && result.error !== null) {
        setFormError(describeAuthError(result.code ?? result.error));
        return;
      }

      router.push(callbackUrl);
      router.refresh();
    } catch {
      setFormError(describeAuthError(undefined));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      {formError !== null ? (
        <p
          role="alert"
          className="rounded border border-accent-orange/60 bg-accent-orange/10 px-3 py-2 font-sans text-sm text-accent-orange"
        >
          {formError}
        </p>
      ) : null}

      <Input
        label="Email"
        type="email"
        name="email"
        autoComplete="email"
        inputMode="email"
        placeholder="you@example.com"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        error={fieldErrors.email?.[0]}
        required
      />

      <Input
        label="Password"
        type="password"
        name="password"
        autoComplete="current-password"
        placeholder="Your password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        error={fieldErrors.password?.[0]}
        required
      />

      <Button type="submit" variant="primary" loading={submitting} className="w-full">
        Sign in
      </Button>

      <div className="flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-hairline" />
        <span className="micro-label">or</span>
        <span className="h-px flex-1 bg-hairline" />
      </div>

      <OAuthButtons providers={oauthProviders} callbackUrl={callbackUrl} />
    </form>
  );
}
