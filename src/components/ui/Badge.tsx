import type { ReactNode } from "react";

export type BadgeTone =
  | "neutral"
  | "green"
  | "orange"
  | "blue";

const toneClasses: Record<BadgeTone, string> = {
  neutral: "border-hairline text-ink-muted",
  green: "border-accent-green/60 text-accent-green",
  orange: "border-accent-orange/60 text-accent-orange",
  blue: "border-accent-blue/60 text-accent-blue",
};

export interface BadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}

/** Small pill badge for statuses, genres, and counts. */
export function Badge({ children, tone = "neutral", className = "" }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 font-sans text-[10px] font-semibold uppercase tracking-wider ${toneClasses[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
