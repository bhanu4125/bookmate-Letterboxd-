"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { Logo } from "./Logo";
import { OPEN_SEARCH_EVENT } from "./SearchShortcut";
import { Button } from "@/components/ui/Button";

interface NavItem {
  href: string;
  label: string;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/books", label: "Books" },
  { href: "/lists", label: "Lists" },
  { href: "/members", label: "Members" },
];

/** Event name the navbar dispatches so any surface can open the log modal. */
export const OPEN_LOG_EVENT = "bookmate:open-log";

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Sticky dark navbar: logo, primary nav, search placeholder, and the
 * signature green `+ LOG` trigger.
 */
export function Navbar() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  const openLog = () => {
    window.dispatchEvent(new CustomEvent(OPEN_LOG_EVENT));
  };

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-surface/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4">
        <Logo />

        <nav aria-label="Primary" className="hidden items-center gap-5 md:flex">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(pathname, item.href) ? "page" : undefined}
              className={`micro-label transition-colors duration-fast ease-bm hover:text-ink ${
                isActive(pathname, item.href) ? "text-accent-blue" : "text-ink-muted"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          <button
            type="button"
            aria-label="Open search command palette"
            onClick={() => window.dispatchEvent(new CustomEvent(OPEN_SEARCH_EVENT))}
            className="hidden h-8 items-center gap-2 rounded border border-hairline bg-canvas px-3 text-ink-muted transition-colors duration-fast ease-bm hover:border-surface-hover hover:text-ink sm:flex"
          >
            <span aria-hidden="true">⌕</span>
            <span className="micro-label">Search</span>
            <kbd className="micro-label rounded-sm border border-hairline px-1 py-0.5 text-[9px]">
              ⌘K
            </kbd>
          </button>
          <Button variant="primary" size="sm" onClick={openLog}>
            + Log
          </Button>
          <Link
            href="/login"
            className="micro-label text-ink-muted transition-colors duration-fast ease-bm hover:text-ink"
          >
            Sign in
          </Link>
          <button
            type="button"
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
            className="flex h-8 w-8 items-center justify-center rounded text-ink-body transition-colors duration-fast ease-bm hover:bg-surface-hover hover:text-ink md:hidden"
          >
            <span aria-hidden="true">☰</span>
          </button>
        </div>
      </div>

      {menuOpen ? (
        <nav
          aria-label="Mobile"
          className="flex flex-col gap-1 border-t border-hairline px-4 py-3 md:hidden"
        >
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMenuOpen(false)}
              className={`micro-label rounded px-2 py-2 transition-colors duration-fast ease-bm hover:bg-surface-hover hover:text-ink ${
                isActive(pathname, item.href) ? "text-accent-blue" : "text-ink-muted"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      ) : null}
    </header>
  );
}
