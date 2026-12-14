"use client";

import { useSession } from "next-auth/react";
import { useMemo } from "react";

import { toSessionUser, type SessionUser } from "./sessionUser";

export type SessionStatus = "loading" | "authenticated" | "unauthenticated";

export interface SessionUserState {
  /** The signed-in member, or `null` while loading or signed out. */
  user: SessionUser | null;
  status: SessionStatus;
  isAuthenticated: boolean;
  isLoading: boolean;
  /** Re-fetches the session after a mutation that changed it. */
  refresh: () => Promise<unknown>;
}

/**
 * Typed view of the session for client components.
 *
 * Requires the `SessionProvider` mounted in the root layout; `user` stays
 * `null` while the session is loading so callers can gate on `isLoading`
 * instead of guessing.
 */
export function useSessionUser(): SessionUserState {
  const { data, status, update } = useSession();

  const user = useMemo(() => toSessionUser(data), [data]);

  return {
    user,
    status,
    isAuthenticated: status === "authenticated",
    isLoading: status === "loading",
    refresh: update,
  };
}
