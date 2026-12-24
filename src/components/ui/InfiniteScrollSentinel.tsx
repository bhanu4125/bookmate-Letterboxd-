"use client";

import { useEffect, useRef } from "react";

export interface InfiniteScrollSentinelProps {
  hasMore: boolean;
  loading: boolean;
  error?: string | null;
  onLoadMore: () => void;
  label?: string;
}

/**
 * IntersectionObserver trigger with an accessible manual "Load more" fallback.
 */
export function InfiniteScrollSentinel({
  hasMore,
  loading,
  error = null,
  onLoadMore,
  label = "Load more",
}: InfiniteScrollSentinelProps) {
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!hasMore || loading) return;
    if (typeof IntersectionObserver === "undefined") return;
    const node = sentinelRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          onLoadMore();
        }
      },
      { rootMargin: "200px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, loading, onLoadMore]);

  if (!hasMore && !error) return null;

  return (
    <div ref={sentinelRef} className="mt-6 flex flex-col items-center gap-2">
      {error ? (
        <p role="alert" className="text-xs text-accent-orange">
          {error}
        </p>
      ) : null}
      {hasMore ? (
        <button
          type="button"
          disabled={loading}
          onClick={onLoadMore}
          className="micro-label rounded border border-hairline bg-surface px-4 py-2 text-ink-muted transition-colors hover:border-accent-green hover:text-accent-green disabled:opacity-50"
        >
          {loading ? "Loading..." : label}
        </button>
      ) : null}
    </div>
  );
}
