"use client";

import { useEffect, useState } from "react";

import {
  EMPTY_QUICK_ACTION_STATE,
  applyQuickAction,
  parseQuickActions,
  quickActionStorageKey,
  serializeQuickActions,
  type QuickActionState,
} from "@/lib/books/quickActions";
import {
  BookPosterCard,
  type BookPosterCardProps,
  type BookQuickAction,
} from "./BookPosterCard";

export interface BookPosterCardInteractiveProps
  extends Omit<BookPosterCardProps, "onQuickAction" | "watched" | "liked" | "inWatchlist"> {
  /** Server-known starting state (e.g. from the log service later). */
  initialState?: QuickActionState;
  /** Notified after every quick action with the resulting state. */
  onActionChange?: (
    action: BookQuickAction,
    state: QuickActionState,
  ) => void;
  /** Persist toggles to localStorage by default; disable to opt out. */
  persist?: boolean;
}

function readStoredState(workId: string | null | undefined): QuickActionState {
  if (workId === null || workId === undefined) {
    return EMPTY_QUICK_ACTION_STATE;
  }
  try {
    return parseQuickActions(
      window.localStorage.getItem(quickActionStorageKey(workId)),
    );
  } catch {
    return EMPTY_QUICK_ACTION_STATE;
  }
}

/**
 * Interactive poster card: owns watched/liked/watchlist state, wires the
 * hover overlay to it, and persists toggles locally per work until the
 * log/watchlist backends land. The presentational `BookPosterCard` does
 * all rendering; this wrapper only manages state.
 */
export function BookPosterCardInteractive({
  initialState,
  onActionChange,
  persist = true,
  workId,
  ...posterProps
}: BookPosterCardInteractiveProps) {
  const [state, setState] = useState<QuickActionState>(() => {
    if (initialState !== undefined) {
      return initialState;
    }
    if (typeof window === "undefined") {
      return EMPTY_QUICK_ACTION_STATE;
    }
    return readStoredState(workId);
  });

  useEffect(() => {
    if (!persist || workId === null || workId === undefined) {
      return;
    }
    try {
      window.localStorage.setItem(
        quickActionStorageKey(workId),
        serializeQuickActions(state),
      );
    } catch {
      // Storage can be unavailable (private mode, quota) — state still works.
    }
  }, [persist, state, workId]);

  function handleAction(action: BookQuickAction): void {
    const next = applyQuickAction(state, action);
    if (next !== state) {
      setState(next);
    }
    onActionChange?.(action, next);
  }

  return (
    <BookPosterCard
      {...posterProps}
      workId={workId}
      watched={state.watched}
      liked={state.liked}
      inWatchlist={state.inWatchlist}
      onQuickAction={handleAction}
    />
  );
}
