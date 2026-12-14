import type { BookQuickAction } from "@/components/book/BookPosterCard";

/**
 * Quick-action state for poster cards: watched (read), liked, and
 * watchlisted flags plus their transitions and local persistence.
 *
 * The backend log/watchlist services land in later phases; until then the
 * interactive card persists this state locally so the overlay behaves
 * like the real thing in the browser.
 */

export interface QuickActionState {
  watched: boolean;
  liked: boolean;
  inWatchlist: boolean;
}

export const EMPTY_QUICK_ACTION_STATE: QuickActionState = {
  watched: false,
  liked: false,
  inWatchlist: false,
};

/** Applies a quick action, toggling the matching flag (`more` is a no-op). */
export function applyQuickAction(
  state: QuickActionState,
  action: BookQuickAction,
): QuickActionState {
  switch (action) {
    case "read":
      return { ...state, watched: !state.watched };
    case "like":
      return { ...state, liked: !state.liked };
    case "watchlist":
      return { ...state, inWatchlist: !state.inWatchlist };
    case "more":
      return state;
  }
}

/** localStorage key for one book's quick-action state. */
export function quickActionStorageKey(workId: string): string {
  return `bookmate:quick-actions:${workId}`;
}

/** Serializes state for storage. */
export function serializeQuickActions(state: QuickActionState): string {
  return JSON.stringify(state);
}

/** Parses stored state defensively; anything dubious becomes defaults. */
export function parseQuickActions(raw: string | null | undefined): QuickActionState {
  if (raw === null || raw === undefined || raw === "") {
    return EMPTY_QUICK_ACTION_STATE;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<QuickActionState>;
    return {
      watched: parsed.watched === true,
      liked: parsed.liked === true,
      inWatchlist: parsed.inWatchlist === true,
    };
  } catch {
    return EMPTY_QUICK_ACTION_STATE;
  }
}
