"use client";

import { useCallback, useRef, useState } from "react";

/** Merges an incoming cursor page into existing items without duplicating IDs. */
export function mergeCursorPage<T>(
  existing: readonly T[],
  incoming: readonly T[],
  getId: (item: T) => string,
): T[] {
  const seen = new Set(existing.map(getId));
  const merged = [...existing];
  for (const item of incoming) {
    const id = getId(item);
    if (!seen.has(id)) {
      seen.add(id);
      merged.push(item);
    }
  }
  return merged;
}

export interface UseInfiniteCursorOptions<T> {
  initialItems: readonly T[];
  initialCursor: string | null;
  getId: (item: T) => string;
  fetchPage: (
    cursor: string,
    signal: AbortSignal,
  ) => Promise<{ items: T[]; nextCursor: string | null }>;
}

export interface UseInfiniteCursorResult<T> {
  items: T[];
  nextCursor: string | null;
  hasMore: boolean;
  loading: boolean;
  error: string | null;
  loadMore: () => Promise<void>;
  reset: (items: readonly T[], cursor: string | null) => void;
}

/**
 * Reusable cursor-pagination hook with deduplication and single-flight guards.
 */
export function useInfiniteCursor<T>({
  initialItems,
  initialCursor,
  getId,
  fetchPage,
}: UseInfiniteCursorOptions<T>): UseInfiniteCursorResult<T> {
  const [items, setItems] = useState<T[]>([...initialItems]);
  const [nextCursor, setNextCursor] = useState<string | null>(initialCursor);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlightRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);

  const loadMore = useCallback(async () => {
    if (!nextCursor || inFlightRef.current) return;
    inFlightRef.current = true;
    setLoading(true);
    setError(null);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const page = await fetchPage(nextCursor, controller.signal);
      setItems((prev) => mergeCursorPage(prev, page.items, getId));
      setNextCursor(page.nextCursor);
    } catch (err) {
      if ((err as { name?: string })?.name !== "AbortError") {
        setError(
          err instanceof Error ? err.message : "Could not load more items.",
        );
      }
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  }, [fetchPage, getId, nextCursor]);

  const reset = useCallback(
    (nextItems: readonly T[], cursor: string | null) => {
      abortRef.current?.abort();
      inFlightRef.current = false;
      setItems([...nextItems]);
      setNextCursor(cursor);
      setLoading(false);
      setError(null);
    },
    [],
  );

  return {
    items,
    nextCursor,
    hasMore: nextCursor !== null,
    loading,
    error,
    loadMore,
    reset,
  };
}
