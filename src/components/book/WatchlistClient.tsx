"use client";

import { useState } from "react";
import Link from "next/link";

import { BookPosterCard } from "@/components/book/BookPosterCard";
import { useToast } from "@/components/ui/Toast";
import { ApiRequestError, deleteJson } from "@/lib/api/client";
import type { PublicWatchlistItem } from "@/lib/db/models/watchlistItem";
import { coverUrl } from "@/lib/utils/coverUrl";

export interface WatchlistClientProps {
  initialItems: PublicWatchlistItem[];
  isSelf: boolean;
  username: string;
  hasFilter: boolean;
}

/**
 * Interactive Watchlist poster grid (`/[username]/watchlist`).
 *
 * Visitors see the shelf read-only; the shelf owner gets an inline Remove
 * action backed by `DELETE /api/watchlist?workId=...`.
 */
export function WatchlistClient({
  initialItems,
  isSelf,
  username,
  hasFilter,
}: WatchlistClientProps) {
  const [items, setItems] = useState<PublicWatchlistItem[]>(initialItems);
  const [pendingWorkId, setPendingWorkId] = useState<string | null>(null);
  const { toast } = useToast();

  async function handleRemove(workId: string, title: string) {
    if (pendingWorkId !== null) return;
    setPendingWorkId(workId);
    const previous = items;
    setItems((current) => current.filter((entry) => entry.workId !== workId));
    try {
      await deleteJson(`/api/watchlist?workId=${encodeURIComponent(workId)}`);
      toast({ message: `Removed "${title}" from watchlist`, tone: "success" });
    } catch (err) {
      setItems(previous);
      const message =
        err instanceof ApiRequestError ? err.message : "Could not update watchlist.";
      toast({ message, tone: "error" });
    } finally {
      setPendingWorkId(null);
    }
  }

  if (items.length === 0) {
    return (
      <div className="mt-8 rounded border border-hairline bg-surface p-10 text-center">
        <p className="font-serif text-xl text-ink">
          {hasFilter ? "No watchlist books match that search" : "Want-to-Read shelf is empty"}
        </p>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
          {hasFilter
            ? "Try a different title or author, or clear the search."
            : isSelf
              ? "Save books from the catalog to build your next-to-read queue."
              : `${username} has not added any books to their watchlist yet.`}
        </p>
        <Link
          href={hasFilter ? `/${username}/watchlist` : "/books"}
          className="mt-4 inline-block micro-label text-accent-blue hover:text-ink"
        >
          {hasFilter ? "Clear search" : "Browse books"}
        </Link>
      </div>
    );
  }

  return (
    <ol className="mt-6 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
      {items.map((item) => (
        <li key={item.workId} className="group flex flex-col">
          <BookPosterCard
            workId={item.workId}
            title={item.title}
            author={item.authors[0] ?? null}
            coverUrl={item.coverImageUrl ?? coverUrl(item.coverId, "M")}
            year={item.firstPublishYear}
            inWatchlist
            badge={
              item.priority === "high" ? (
                <span className="micro-label rounded bg-accent-orange px-1.5 py-0.5 text-[10px] font-semibold text-canvas">
                  Priority
                </span>
              ) : undefined
            }
          />
          {item.note ? (
            <p className="mt-1 line-clamp-2 text-xs text-ink-muted" title={item.note}>
              {item.note}
            </p>
          ) : null}
          {isSelf ? (
            <button
              type="button"
              disabled={pendingWorkId === item.workId}
              onClick={() => void handleRemove(item.workId, item.title)}
              aria-label={`Remove ${item.title} from watchlist`}
              className="micro-label mt-1.5 self-start text-ink-faint transition-colors hover:text-accent-orange disabled:opacity-50"
            >
              {pendingWorkId === item.workId ? "Removing..." : "Remove"}
            </button>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
