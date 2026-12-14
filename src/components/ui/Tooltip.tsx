"use client";

import { useState } from "react";

export interface TooltipProps {
  /** Tooltip content shown on hover/focus. */
  content: string;
  children: React.ReactNode;
  /** Placement relative to the trigger. */
  side?: "top" | "bottom";
}

/**
 * Lightweight hover/focus tooltip with Escape dismissal.
 * Wraps its child in a focusable container so keyboard users see it too.
 */
export function Tooltip({ content, children, side = "top" }: TooltipProps) {
  const [visible, setVisible] = useState(false);

  const position =
    side === "top"
      ? "bottom-full left-1/2 mb-2 -translate-x-1/2"
      : "top-full left-1/2 mt-2 -translate-x-1/2";

  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocusCapture={() => setVisible(true)}
      onBlurCapture={() => setVisible(false)}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          setVisible(false);
        }
      }}
    >
      {children}
      {visible ? (
        <span
          role="tooltip"
          className={`pointer-events-none absolute z-40 whitespace-nowrap rounded-sm border border-hairline bg-surface-raised px-2 py-1 text-[11px] font-medium text-ink shadow-card ${position}`}
        >
          {content}
        </span>
      ) : null}
    </span>
  );
}
