"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

interface Command {
  id: string;
  label: string;
  hint: string;
  href?: string;
  run?: () => void;
}

/**
 * Static command set for the Phase 1 shell. Search providers (books,
 * members, lists) plug in later by appending to this list.
 */
function useCommands(): Command[] {
  const router = useRouter();

  return useMemo(
    () => [
      { id: "browse", label: "Browse books", hint: "Go to /books", href: "/books" },
      { id: "lists", label: "Popular lists", hint: "Go to /lists", href: "/lists" },
      { id: "members", label: "Find members", hint: "Go to /members", href: "/members" },
      { id: "login", label: "Sign in", hint: "Go to /login", href: "/login" },
      {
        id: "settings",
        label: "Settings",
        hint: "Go to /settings",
        href: "/settings",
      },
      {
        id: "log",
        label: "Log a book",
        hint: "Open the log modal",
        run: () => window.dispatchEvent(new CustomEvent("bookmate:open-log")),
      },
      {
        id: "diary",
        label: "Reading diary",
        hint: "Open your diary",
        run: () => router.push("/"),
      },
    ],
    [router],
  );
}

export interface SearchCommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Letterboxd-style Cmd+K command palette: dark modal, fuzzy label matching,
 * arrow-key navigation, and enter-to-activate.
 */
export function SearchCommandPalette({ open, onClose }: SearchCommandPaletteProps) {
  const commands = useCommands();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (needle === "") {
      return commands;
    }
    return commands.filter(
      (command) =>
        command.label.toLowerCase().includes(needle) ||
        command.hint.toLowerCase().includes(needle),
    );
  }, [commands, query]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      const timer = window.setTimeout(() => inputRef.current?.focus(), 50);
      return () => window.clearTimeout(timer);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const active = listRef.current?.querySelector<HTMLElement>("[data-active]");
    active?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open]);

  const activate = (command: Command | undefined) => {
    if (!command) {
      return;
    }
    onClose();
    if (command.run) {
      command.run();
    } else if (command.href) {
      window.location.assign(command.href);
    }
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % Math.max(filtered.length, 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex(
        (index) => (index - 1 + filtered.length) % Math.max(filtered.length, 1),
      );
    } else if (event.key === "Enter") {
      event.preventDefault();
      activate(filtered[activeIndex]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[12vh]">
          <motion.div
            className="fixed inset-0 bg-black/70"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            className="relative w-full max-w-xl overflow-hidden rounded border border-hairline bg-surface shadow-modal"
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={{ duration: 0.15, ease: [0.2, 0, 0.13, 1] }}
          >
            <div className="flex items-center gap-3 border-b border-hairline px-4">
              <span aria-hidden="true" className="text-ink-muted">
                ⌘K
              </span>
              <input
                ref={inputRef}
                type="text"
                role="combobox"
                aria-expanded="true"
                aria-controls="command-palette-list"
                aria-activedescendant={
                  filtered[activeIndex] ? `command-${filtered[activeIndex].id}` : undefined
                }
                placeholder="Search books, members, lists…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={onKeyDown}
                className="h-12 w-full bg-transparent font-sans text-sm text-ink placeholder:text-ink-muted focus:outline-none"
              />
            </div>

            <ul
              id="command-palette-list"
              ref={listRef}
              role="listbox"
              aria-label="Commands"
              className="max-h-72 overflow-y-auto py-2"
            >
              {filtered.length === 0 ? (
                <li className="px-4 py-6 text-center text-sm text-ink-muted">
                  No commands match “{query}”
                </li>
              ) : (
                filtered.map((command, index) => {
                  const active = index === activeIndex;
                  return (
                    <li
                      key={command.id}
                      id={`command-${command.id}`}
                      role="option"
                      aria-selected={active}
                      data-active={active || undefined}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => activate(command)}
                      className={`mx-2 flex cursor-pointer items-center justify-between gap-3 rounded px-3 py-2 text-sm transition-colors duration-fast ease-bm ${
                        active ? "bg-surface-hover text-ink" : "text-ink-body"
                      }`}
                    >
                      <span className="font-medium">{command.label}</span>
                      <span className="micro-label text-ink-muted">{command.hint}</span>
                    </li>
                  );
                })
              )}
            </ul>

            <div className="flex items-center justify-between border-t border-hairline px-4 py-2">
              <span className="micro-label">↑↓ to navigate · ↵ to open</span>
              <Link
                href="/books"
                onClick={onClose}
                className="micro-label text-accent-blue hover:text-ink"
              >
                Browse all
              </Link>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
