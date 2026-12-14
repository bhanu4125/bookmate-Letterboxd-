import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { BookPosterCard } from "@/components/book/BookPosterCard";
import { BookPosterCardInteractive } from "@/components/book/BookPosterCardInteractive";
import {
  EMPTY_QUICK_ACTION_STATE,
  applyQuickAction,
  parseQuickActions,
  quickActionStorageKey,
  serializeQuickActions,
} from "@/lib/books/quickActions";

describe("applyQuickAction", () => {
  it("toggles each flag independently", () => {
    const read = applyQuickAction(EMPTY_QUICK_ACTION_STATE, "read");
    expect(read).toEqual({ watched: true, liked: false, inWatchlist: false });

    const liked = applyQuickAction(read, "like");
    expect(liked).toEqual({ watched: true, liked: true, inWatchlist: false });

    const unliked = applyQuickAction(liked, "like");
    expect(unliked.liked).toBe(false);
    expect(unliked.watched).toBe(true);
  });

  it("treats more as a no-op and never mutates", () => {
    const state = { watched: true, liked: false, inWatchlist: true };
    expect(applyQuickAction(state, "more")).toBe(state);
    expect(state).toEqual({ watched: true, liked: false, inWatchlist: true });
  });
});

describe("quick-action persistence helpers", () => {
  it("keys storage by work id", () => {
    expect(quickActionStorageKey("OL27482W")).toBe(
      "bookmate:quick-actions:OL27482W",
    );
  });

  it("round-trips state through serialize/parse", () => {
    const state = { watched: true, liked: true, inWatchlist: false };
    expect(parseQuickActions(serializeQuickActions(state))).toEqual(state);
  });

  it("falls back to defaults for missing or corrupt data", () => {
    expect(parseQuickActions(null)).toEqual(EMPTY_QUICK_ACTION_STATE);
    expect(parseQuickActions("")).toEqual(EMPTY_QUICK_ACTION_STATE);
    expect(parseQuickActions("{not json")).toEqual(EMPTY_QUICK_ACTION_STATE);
    expect(parseQuickActions(JSON.stringify({ watched: "yes", liked: 1 }))).toEqual(
      EMPTY_QUICK_ACTION_STATE,
    );
  });
});

describe("BookPosterCard active states", () => {
  it("reflects watched/liked/watchlist on buttons and corner chips", () => {
    const html = renderToStaticMarkup(
      <BookPosterCard
        title="Dune"
        onQuickAction={() => undefined}
        watched
        liked
        inWatchlist
      />,
    );

    expect(html).toContain('aria-label="Mark as read: Dune" aria-pressed="true"');
    expect(html).toContain('aria-label="Like: Dune" aria-pressed="true"');
    expect(html).toContain('aria-label="Add to watchlist: Dune" aria-pressed="true"');
    expect(html).toContain('title="Watched"');
    expect(html).toContain('title="Liked"');
    expect(html).toContain('title="In watchlist"');
  });

  it("renders chips only for active flags", () => {
    const html = renderToStaticMarkup(
      <BookPosterCard title="Dune" onQuickAction={() => undefined} liked />,
    );

    expect(html).toContain('title="Liked"');
    expect(html).not.toContain('title="Watched"');
    expect(html).toContain('aria-label="Mark as read: Dune" aria-pressed="false"');
  });

  it("hides chips without a quick-action handler", () => {
    const html = renderToStaticMarkup(
      <BookPosterCard title="Dune" watched liked />,
    );

    expect(html).not.toContain('title="Watched"');
  });
});

describe("BookPosterCardInteractive", () => {
  it("seeds overlay state from initialState", () => {
    const html = renderToStaticMarkup(
      <BookPosterCardInteractive
        workId="OL893414W"
        title="Dune"
        initialState={{ watched: true, liked: false, inWatchlist: true }}
      />,
    );

    expect(html).toContain('aria-label="Mark as read: Dune" aria-pressed="true"');
    expect(html).toContain('aria-label="Like: Dune" aria-pressed="false"');
    expect(html).toContain('title="In watchlist"');
  });

  it("always renders the overlay (handler is wired internally)", () => {
    const html = renderToStaticMarkup(
      <BookPosterCardInteractive workId="OL893414W" title="Dune" />,
    );

    expect(html).toContain('aria-label="Mark as read: Dune"');
    expect(html).toContain('aria-label="More actions: Dune"');
  });
});
