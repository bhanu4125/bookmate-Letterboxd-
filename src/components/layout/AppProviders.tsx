"use client";

import { SessionProvider } from "next-auth/react";
import type { ReactNode } from "react";

/**
 * Client-side providers mounted once around the app.
 *
 * `SessionProvider` is what makes `useSession`/`useSessionUser` work in any
 * client component. It fetches `/api/auth/session` after mount, so pages stay
 * statically prerenderable.
 */
export function AppProviders({ children }: { children: ReactNode }) {
  return <SessionProvider>{children}</SessionProvider>;
}
