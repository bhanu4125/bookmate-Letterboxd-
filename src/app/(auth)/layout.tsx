import type { ReactNode } from "react";

import { Logo } from "@/components/layout/Logo";

/**
 * Centred shell shared by `/login`, `/register`, and `/onboarding`:
 * wordmark above a single column no wider than a phone-sized form.
 */
export default function AuthLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 px-4 py-12">
      <div className="flex justify-center">
        <Logo />
      </div>
      {children}
    </main>
  );
}
