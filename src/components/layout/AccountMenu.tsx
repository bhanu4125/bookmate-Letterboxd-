"use client";

import Link from "next/link";
import { signOut } from "next-auth/react";
import { useEffect, useRef, useState } from "react";

import { useSessionUser } from "@/lib/auth/useSessionUser";

/**
 * Navbar identity slot: a sign-in link while anonymous, and the member's
 * handle behind a small menu (profile, settings, sign out) once the session
 * resolves. Renders a stable placeholder during the session fetch so the
 * navbar never jumps.
 */
export function AccountMenu() {
  const { user, isLoading, isAuthenticated } = useSessionUser();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close the menu on outside click or Escape.
  useEffect(() => {
    if (!open) {
      return;
    }

    function handlePointerDown(event: MouseEvent): void {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  if (isLoading) {
    return (
      <span
        aria-hidden="true"
        className="h-8 w-16 animate-pulse rounded border border-hairline bg-canvas"
      />
    );
  }

  if (!isAuthenticated || user === null) {
    return (
      <Link
        href="/login"
        className="micro-label text-ink-muted transition-colors duration-fast ease-bm hover:text-ink"
      >
        Sign in
      </Link>
    );
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((current) => !current)}
        className="flex h-8 items-center gap-2 rounded border border-hairline bg-canvas px-3 text-ink transition-colors duration-fast ease-bm hover:border-surface-hover"
      >
        <span aria-hidden="true" className="text-accent-green">
          ●
        </span>
        <span className="micro-label max-w-[8rem] truncate">
          {user.username}
        </span>
      </button>

      {open ? (
        <div
          role="menu"
          aria-label="Account"
          className="absolute right-0 top-full z-50 mt-2 w-48 overflow-hidden rounded border border-hairline bg-surface shadow-lg"
        >
          <div className="border-b border-hairline px-3 py-2">
            <p className="truncate font-sans text-sm font-semibold text-ink">
              {user.name ?? user.username}
            </p>
            <p className="truncate font-sans text-xs text-ink-muted">
              @{user.username}
            </p>
          </div>

          <Link
            href={`/@${user.username}`}
            role="menuitem"
            onClick={() => setOpen(false)}
            className="block px-3 py-2 font-sans text-sm text-ink-body transition-colors duration-fast ease-bm hover:bg-surface-hover hover:text-ink"
          >
            Your profile
          </Link>
          <Link
            href="/settings"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="block px-3 py-2 font-sans text-sm text-ink-body transition-colors duration-fast ease-bm hover:bg-surface-hover hover:text-ink"
          >
            Settings
          </Link>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              void signOut({ callbackUrl: "/" });
            }}
            className="block w-full px-3 py-2 text-left font-sans text-sm text-accent-orange transition-colors duration-fast ease-bm hover:bg-surface-hover"
          >
            Sign out
          </button>
        </div>
      ) : null}
    </div>
  );
}
