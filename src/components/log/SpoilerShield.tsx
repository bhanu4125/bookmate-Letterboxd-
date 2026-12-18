"use client";

import { useId, useState } from "react";
import type { ReactNode } from "react";

export interface SpoilerShieldProps {
  /** When false, children render directly (no shield). */
  containsSpoiler: boolean;
  children: ReactNode;
  /** Start revealed (e.g. on the review's own page for its author). */
  defaultRevealed?: boolean;
  /** Short teaser shown above the blur (safe, spoiler-free excerpt). */
  teaser?: string | null;
  className?: string;
}

/**
 * Spoiler shield — Letterboxd's most beloved micro-interaction.
 *
 * Spoiler-flagged prose sits blurred behind an orange warning with a
 * Reveal button; screen readers get `aria-hidden` on the hidden text
 * plus an explicit status line, so the shield is honest for assistive
 * tech too (no spoiler content reaches SR users pre-reveal except via
 * the button). Once revealed it stays revealed for the session.
 */
export function SpoilerShield({
  containsSpoiler,
  children,
  defaultRevealed = false,
  teaser = null,
  className = "",
}: SpoilerShieldProps) {
  const [revealed, setRevealed] = useState(defaultRevealed);
  const labelId = useId();

  if (!containsSpoiler || revealed) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div className={className}>
      {teaser ? <p className="mb-2 text-sm text-ink-body">{teaser}</p> : null}
      <div className="relative overflow-hidden rounded border border-accent-orange/40 bg-surface">
        <div
          aria-hidden="true"
          aria-labelledby={labelId}
          className="pointer-events-none select-none p-3 blur-sm"
        >
          {children}
        </div>
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-canvas/40 px-4 py-6 text-center">
          <p id={labelId} className="micro-label text-accent-orange">
            ⚠ Contains spoilers
          </p>
          <button
            type="button"
            onClick={() => setRevealed(true)}
            aria-expanded={revealed}
            className="rounded border border-accent-orange px-3 py-1.5 text-xs font-semibold uppercase tracking-widest text-accent-orange transition-colors duration-fast hover:bg-accent-orange hover:text-canvas focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-blue"
          >
            Reveal review
          </button>
        </div>
      </div>
    </div>
  );
}
