"use client";

import Link from "next/link";

import { Button } from "@/components/ui/Button";

export interface RouteErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/**
 * Root App Router error boundary. Never renders stack traces or internal errors.
 */
export default function AppError({ error, reset }: RouteErrorProps) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-4 py-16 text-center">
      <p className="micro-label text-accent-orange">Unexpected error</p>
      <h1 className="mt-2 font-display text-3xl font-semibold text-ink">
        Something went wrong
      </h1>
      <p className="mt-2 text-sm text-ink-muted">
        We couldn&rsquo;t load this page right now. Try refreshing or head back
        to the catalog.
      </p>
      {error.digest ? (
        <p className="micro-label mt-3 tabular-nums text-ink-faint">
          Reference: {error.digest}
        </p>
      ) : null}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button type="button" onClick={reset}>
          Try again
        </Button>
        <Link
          href="/"
          className="micro-label rounded border border-hairline px-4 py-2 text-ink-muted hover:text-ink"
        >
          Go home
        </Link>
      </div>
    </main>
  );
}
