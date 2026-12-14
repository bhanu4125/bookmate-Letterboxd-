import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AuthCard } from "@/components/auth/AuthCard";
import { LoginForm } from "@/components/auth/LoginForm";
import { enabledProviderIds } from "@/lib/auth/providers";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to Bookmate to log your reading and see your feed.",
};

/** Layout-shape placeholder while the search params suspend. */
function FormFallback() {
  return <div aria-hidden="true" className="h-64 animate-pulse rounded bg-surface-hover" />;
}

export default function LoginPage() {
  const oauthProviders = enabledProviderIds().filter(
    (id) => id !== "credentials",
  );

  return (
    <div className="w-full max-w-md">
      <AuthCard
        title="Sign in"
        subtitle="Welcome back — your shelf missed you."
        footer={
          <>
            Not a member yet?{" "}
            <Link href="/register" className="font-semibold text-accent-blue">
              Create an account
            </Link>
          </>
        }
      >
        <Suspense fallback={<FormFallback />}>
          <LoginForm oauthProviders={oauthProviders} />
        </Suspense>
      </AuthCard>
    </div>
  );
}
