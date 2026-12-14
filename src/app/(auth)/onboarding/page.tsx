import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { hasCompletedOnboarding } from "@/lib/services/onboardingService";
import { OnboardingWizard } from "@/components/onboarding/OnboardingWizard";

export const metadata: Metadata = {
  title: "Set up your profile",
  description: "Claim your handle, pick your genres, and pin your favorites.",
};

/** Reads the session and the stored profile — never statically prerendered. */
export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const session = await auth();
  if (session?.user?.id === undefined) {
    redirect("/login?callbackUrl=/onboarding");
  }

  if (await hasCompletedOnboarding(session.user.id)) {
    redirect("/");
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-10">
      <OnboardingWizard
        initialUsername={session.user.username ?? ""}
        initialName={session.user.name ?? ""}
      />
    </div>
  );
}
