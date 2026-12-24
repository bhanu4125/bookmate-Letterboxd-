"use client";

import { MotionConfig } from "framer-motion";
import { SessionProvider } from "next-auth/react";
import type { ReactNode } from "react";

import { bmTransition } from "@/lib/ui/motion";

/**
 * Client-side providers mounted once around the app.
 *
 * `SessionProvider` is what makes `useSession`/`useSessionUser` work in any
 * client component. `MotionConfig` enforces `prefers-reduced-motion` and
 * Bookmate's 150ms default transition curve across Framer Motion primitives.
 */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <MotionConfig reducedMotion="user" transition={bmTransition}>
        {children}
      </MotionConfig>
    </SessionProvider>
  );
}
