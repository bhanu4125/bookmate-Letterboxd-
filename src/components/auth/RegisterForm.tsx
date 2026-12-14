"use client";

import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { OAuthButtons } from "./OAuthButtons";
import { ApiRequestError, postJson } from "@/lib/api/client";
import { formatZodError, registerSchema } from "@/lib/validators";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

/** Where a freshly created member finishes onboarding. */
const ONBOARDING_PATH = "/onboarding";

interface RegisterSuccess {
  id: string;
  username: string;
  email: string;
  name: string | null;
}

/** True when `details` is the field → messages map Zod failures carry. */
function isFieldErrors(value: unknown): value is Record<string, string[]> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  return Object.values(value).every(
    (entry) =>
      Array.isArray(entry) && entry.every((item) => typeof item === "string"),
  );
}

export interface RegisterFormProps {
  /** OAuth provider ids this deployment offers (credentials is implicit). */
  oauthProviders: string[];
}

/**
 * Creates an account through `POST /api/auth/register`, then signs the new
 * member in and hands them to the onboarding wizard.
 *
 * Client validation reuses `registerSchema`, so the rules a member sees are
 * exactly the ones the API enforces.
 */
export function RegisterForm({ oauthProviders }: RegisterFormProps) {
  const router = useRouter();

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setFormError(null);

    const parsed = registerSchema.safeParse({ username, email, password });
    if (!parsed.success) {
      setFieldErrors(formatZodError(parsed.error));
      return;
    }
    setFieldErrors({});

    setSubmitting(true);
    try {
      await postJson<RegisterSuccess>("/api/auth/register", parsed.data);
    } catch (error) {
      if (error instanceof ApiRequestError) {
        if (error.code === "BAD_REQUEST" && isFieldErrors(error.details)) {
          setFieldErrors(error.details);
          return;
        }

        const field = (error.details as { field?: unknown } | undefined)?.field;
        if (error.code === "CONFLICT" && (field === "email" || field === "username")) {
          setFieldErrors({ [field]: [error.message] });
          return;
        }

        setFormError(error.message);
        return;
      }

      setFormError("Something went wrong. Try again.");
      return;
    }

    // Account created — sign in so the session exists before onboarding.
    const result = await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      redirect: false,
    });

    if (result?.error !== undefined && result.error !== null) {
      setFormError(
        "Your account was created, but automatic sign-in failed. Sign in to continue.",
      );
      return;
    }

    router.push(ONBOARDING_PATH);
    router.refresh();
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
        label="Username"
        name="username"
        autoComplete="username"
        placeholder="bhanu4125"
        hint="3–24 characters: lowercase letters, numbers, underscores."
        value={username}
        onChange={(event) => setUsername(event.target.value)}
        error={fieldErrors.username?.[0]}
        required
      />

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
        autoComplete="new-password"
        placeholder="At least 8 characters"
        hint="At least 8 characters."
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        error={fieldErrors.password?.[0]}
        required
      />

      <Button
        type="submit"
        variant="primary"
        loading={submitting}
        className="w-full"
      >
        Create account
      </Button>

      <div className="flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-hairline" />
        <span className="micro-label">or</span>
        <span className="h-px flex-1 bg-hairline" />
      </div>

      <OAuthButtons providers={oauthProviders} callbackUrl={ONBOARDING_PATH} />
    </form>
  );
}
