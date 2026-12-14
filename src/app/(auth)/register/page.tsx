import type { Metadata } from "next";
import Link from "next/link";

import { AuthCard } from "@/components/auth/AuthCard";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { enabledProviderIds } from "@/lib/auth/providers";

export const metadata: Metadata = {
  title: "Create account",
  description:
    "Join Bookmate to catalog what you read, keep a diary, and discover your next favorite book.",
};

export default function RegisterPage() {
  const oauthProviders = enabledProviderIds().filter(
    (id) => id !== "credentials",
  );

  return (
    <div className="w-full max-w-md">
      <AuthCard
        title="Join Bookmate"
        subtitle="Free forever. Your reading life, beautifully organized."
        footer={
          <>
            Already a member?{" "}
            <Link href="/login" className="font-semibold text-accent-blue">
              Sign in
            </Link>
          </>
        }
      >
        <RegisterForm oauthProviders={oauthProviders} />
      </AuthCard>
    </div>
  );
}
