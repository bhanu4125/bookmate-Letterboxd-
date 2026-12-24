import Link from "next/link";
import type { ReactNode } from "react";

export interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
  eyebrow?: string;
  icon?: ReactNode;
}

/**
 * Shared Letterboxd-dark empty state card used across lists, shelves, and feeds.
 */
export function EmptyState({
  title,
  description,
  actionLabel,
  actionHref,
  onAction,
  eyebrow,
  icon,
}: EmptyStateProps) {
  return (
    <div className="rounded border border-hairline bg-surface p-10 text-center">
      {eyebrow ? (
        <p className="micro-label text-ink-faint">{eyebrow}</p>
      ) : null}
      {icon ? <div className="mb-3 flex justify-center">{icon}</div> : null}
      <h2 className="mt-1 font-serif text-xl font-semibold text-ink">
        {title}
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
        {description}
      </p>
      {actionLabel && actionHref ? (
        <Link
          href={actionHref}
          className="micro-label mt-5 inline-block rounded border border-hairline px-4 py-2 text-accent-green transition-colors hover:border-accent-green"
        >
          {actionLabel}
        </Link>
      ) : actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="micro-label mt-5 inline-block rounded border border-hairline px-4 py-2 text-accent-green transition-colors hover:border-accent-green"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}
