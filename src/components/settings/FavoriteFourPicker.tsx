"use client";

import { useState } from "react";

import { BookPosterCard } from "@/components/book/BookPosterCard";
import { useBookSearch } from "@/lib/books/useBookSearch";
import { MAX_FAVORITE_BOOKS } from "@/lib/catalog/starterShelf";
import {
  moveFavoriteSlot,
  type FavoriteBookEntry,
} from "@/lib/services/settingsService";
import { coverUrl } from "@/lib/utils/coverUrl";

export interface FavoriteFourPickerProps {
  value: FavoriteBookEntry[];
  onChange: (next: FavoriteBookEntry[]) => void;
}

/**
 * Letterboxd-style Favorite 4 picker: search books, pin up to four,
 * reorder slots left/right, and remove individual slots.
 */
export function FavoriteFourPicker({
  value,
  onChange,
}: FavoriteFourPickerProps) {
  const [query, setQuery] = useState("");
  const search = useBookSearch(query, {
    enabled: value.length < MAX_FAVORITE_BOOKS,
    limit: 6,
  });

  const pinnedIds = new Set(value.map((b) => b.workId));

  function handleAdd(entry: FavoriteBookEntry) {
    if (pinnedIds.has(entry.workId) || value.length >= MAX_FAVORITE_BOOKS) {
      return;
    }
    onChange([...value, entry]);
    setQuery("");
  }

  function handleRemove(workId: string) {
    onChange(value.filter((item) => item.workId !== workId));
  }

  return (
    <section aria-labelledby="favorite-four-heading" className="space-y-4">
      <div className="flex items-baseline justify-between">
        <h2
          id="favorite-four-heading"
          className="font-display text-lg font-semibold text-ink"
        >
          Four Favorites
        </h2>
        <span className="micro-label tabular-nums text-ink-muted">
          {value.length} / {MAX_FAVORITE_BOOKS} pinned
        </span>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {Array.from({ length: MAX_FAVORITE_BOOKS }, (_, index) => {
          const item = value[index];
          if (!item) {
            return (
              <div
                key={`empty-${index}`}
                className="flex aspect-[2/3] flex-col items-center justify-center rounded border border-dashed border-hairline bg-canvas p-3 text-center"
              >
                <span className="micro-label text-ink-faint">Slot {index + 1}</span>
                <span className="mt-1 text-xs text-ink-muted">
                  Search below to pin
                </span>
              </div>
            );
          }

          return (
            <div key={item.workId} className="flex flex-col">
              <BookPosterCard
                workId={item.workId}
                title={item.title}
                author={item.author || null}
                coverUrl={coverUrl(item.coverId, "M")}
              />
              <div className="mt-1.5 flex items-center justify-between gap-1">
                <div className="flex gap-1">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => onChange(moveFavoriteSlot(value, index, index - 1))}
                    aria-label={`Move ${item.title} left`}
                    className="rounded border border-hairline px-1.5 py-0.5 text-xs text-ink-muted hover:text-ink disabled:opacity-30"
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    disabled={index === value.length - 1}
                    onClick={() => onChange(moveFavoriteSlot(value, index, index + 1))}
                    aria-label={`Move ${item.title} right`}
                    className="rounded border border-hairline px-1.5 py-0.5 text-xs text-ink-muted hover:text-ink disabled:opacity-30"
                  >
                    →
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemove(item.workId)}
                  aria-label={`Remove ${item.title} from favorites`}
                  className="micro-label text-accent-orange hover:underline"
                >
                  Remove
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {value.length < MAX_FAVORITE_BOOKS ? (
        <div className="space-y-2">
          <label htmlFor="favorite-book-search" className="micro-label block text-ink-muted">
            Add a favorite book
          </label>
          <input
            id="favorite-book-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by title or author..."
            className="w-full rounded border border-hairline bg-canvas px-3 py-2 text-sm text-ink placeholder:text-ink-faint focus:border-accent-blue focus:outline-none"
          />
          {search.status === "loading" ? (
            <p className="text-xs text-ink-muted">Searching books...</p>
          ) : null}
          {search.status === "error" && search.error ? (
            <p className="text-xs text-accent-orange">{search.error}</p>
          ) : null}
          {search.hits.filter((hit): hit is typeof hit & { workId: string } => hit.workId !== null).length > 0 ? (
            <ul className="divide-y divide-hairline rounded border border-hairline bg-canvas">
              {search.hits
                .filter((hit): hit is typeof hit & { workId: string } => hit.workId !== null)
                .map((hit) => {
                const alreadyPinned = pinnedIds.has(hit.workId);
                return (
                  <li
                    key={hit.workId}
                    className="flex items-center justify-between gap-3 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">
                        {hit.title}
                      </p>
                      <p className="truncate text-xs text-ink-muted">
                        {hit.authors.join(", ") || "Unknown author"}
                        {hit.firstPublishYear ? ` · ${hit.firstPublishYear}` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={alreadyPinned}
                      onClick={() =>
                        handleAdd({
                          workId: hit.workId,
                          title: hit.title,
                          author: hit.authors[0] ?? "",
                          coverId: hit.coverId,
                        })
                      }
                      className="micro-label shrink-0 rounded border border-hairline px-2.5 py-1 text-accent-green hover:border-accent-green disabled:opacity-40"
                    >
                      {alreadyPinned ? "Pinned" : "+ Pin"}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
