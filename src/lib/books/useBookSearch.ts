"use client";

import { useEffect, useState } from "react";

import { ApiRequestError, getJson } from "@/lib/api/client";
import type { UnifiedSearchHit } from "@/lib/books/types";
import { isSearchable, normalizeSearchQuery } from "./searchQuery";

export interface BookSearchResponse {
  query: string;
  total: number;
  hits: UnifiedSearchHit[];
}

export type BookSearchStatus = "idle" | "loading" | "success" | "error";

export interface BookSearchState {
  status: BookSearchStatus;
  hits: UnifiedSearchHit[];
  total: number;
  error: string | null;
}

export interface UseBookSearchOptions {
  /** Quiet period after the last keystroke before fetching. Default 250ms. */
  delayMs?: number;
  limit?: number;
  /** Set false to suspend searching (e.g. while a palette is closed). */
  enabled?: boolean;
}

const INITIAL_STATE: BookSearchState = {
  status: "idle",
  hits: [],
  total: 0,
  error: null,
};

/**
 * Debounced book search for interactive surfaces (command palette, pickers).
 *
 * Keystrokes wait out `delayMs`, then one abortable request goes to
 * `/api/books/search`. A new keystroke aborts the in-flight request, so
 * stale responses can never land. Queries below the service minimum are
 * idle no-ops.
 */
export function useBookSearch(
  query: string,
  options: UseBookSearchOptions = {},
): BookSearchState {
  const { delayMs = 250, limit = 20, enabled = true } = options;
  const normalized = normalizeSearchQuery(query);
  const [state, setState] = useState<BookSearchState>(INITIAL_STATE);

  useEffect(() => {
    if (!enabled || !isSearchable(normalized)) {
      setState(INITIAL_STATE);
      return;
    }

    const controller = new AbortController();
    setState((current) => ({ ...current, status: "loading", error: null }));

    const timer = setTimeout(() => {
      const params = new URLSearchParams({
        q: normalized,
        limit: String(limit),
      });
      getJson<BookSearchResponse>(`/api/books/search?${params.toString()}`, {
        signal: controller.signal,
      })
        .then((result) => {
          setState({
            status: "success",
            hits: result.hits,
            total: result.total,
            error: null,
          });
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) {
            return;
          }
          setState({
            status: "error",
            hits: [],
            total: 0,
            error:
              error instanceof ApiRequestError
                ? error.message
                : "Search failed. Try again.",
          });
        });
    }, delayMs);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [normalized, delayMs, limit, enabled]);

  return state;
}
