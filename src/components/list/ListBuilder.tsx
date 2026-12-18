"use client";

import { useRef, useState } from "react";

import type { PublicListEntry } from "@/lib/db/models/readingList";

/**
 * ListBuilder — reorder a list's books by drag-and-drop.
 *
 * HTML5 drag events move rows (with a drop indicator), and every row
 * also carries ↑/↓ buttons so reordering is fully keyboard/AT
 * accessible — drag is an enhancement, never the only path. All
 * order math is pure (`moveEntry`, `applyWorkOrder`) and shared with
 * the reorder API contract (full permutation of workIds). Note
 * editing is inline per row via `onNoteChange`.
 */

/** Moves the entry at `from` to `to`, returning a new array. */
export function moveEntry<T>(entries: readonly T[], from: number, to: number): T[] {
  const next = [...entries];
  if (from < 0 || from >= next.length || to < 0 || to >= next.length || from === to) {
    return next;
  }
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved as T);
  return next;
}

/** Applies a full workId permutation to entries (service contract). */
export function applyWorkOrder<T extends { workId: string }>(
  entries: readonly T[],
  workIds: readonly string[],
): T[] | null {
  if (workIds.length !== entries.length) return null;
  const byId = new Map(entries.map((e) => [e.workId, e]));
  if (workIds.some((id) => !byId.has(id)) || new Set(workIds).size !== workIds.length) {
    return null;
  }
  return workIds.map((id) => byId.get(id) as T);
}

/** The reorder payload: ordered workIds for the API. */
export function orderPayload(entries: readonly { workId: string }[]): string[] {
  return entries.map((e) => e.workId);
}

export interface ListBuilderProps {
  entries: readonly PublicListEntry[];
  /** Fired after any reorder with the new full order. */
  onReorder?: (workIds: string[]) => void | Promise<void>;
  onRemove?: (workId: string) => void | Promise<void>;
  onNoteChange?: (workId: string, note: string) => void | Promise<void>;
  /** Ranked lists show positional numerals. */
  ranked?: boolean;
  className?: string;
}

const subtleButton =
  "rounded border border-hairline px-1.5 py-0.5 text-[11px] text-ink-muted transition-colors duration-fast hover:border-accent-blue hover:text-accent-blue disabled:cursor-not-allowed disabled:opacity-40";

/**
 * Draggable, keyboard-reorderable entry rows with inline notes.
 * Owns local order state seeded from `entries`; hosts persist via
 * callbacks (the lists API in this PR).
 */
export function ListBuilder({
  entries,
  onReorder,
  onRemove,
  onNoteChange,
  ranked = true,
  className = "",
}: ListBuilderProps) {
  const [rows, setRows] = useState<readonly PublicListEntry[]>(entries);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const noteTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const commit = (next: readonly PublicListEntry[]) => {
    setRows(next);
    void onReorder?.(orderPayload(next));
  };

  const moveBy = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= rows.length) return;
    commit(moveEntry(rows, index, target));
  };

  const handleDrop = (targetIndex: number) => {
    if (dragIndex === null) return;
    commit(moveEntry(rows, dragIndex, targetIndex));
    setDragIndex(null);
    setOverIndex(null);
  };

  const handleNote = (workId: string, note: string) => {
    setRows((current) =>
      current.map((e) => (e.workId === workId ? { ...e, note } : e)),
    );
    if (onNoteChange === undefined) return;
    const timers = noteTimers.current;
    const existing = timers.get(workId);
    if (existing !== undefined) clearTimeout(existing);
    timers.set(
      workId,
      setTimeout(() => {
        void onNoteChange(workId, note);
      }, 400),
    );
  };

  if (rows.length === 0) {
    return (
      <div className={`rounded border border-dashed border-hairline p-8 text-center ${className}`}>
        <p className="font-serif text-lg text-ink">No books yet</p>
        <p className="mt-1 text-sm text-ink-muted">
          Add books to this list and they will appear here, ready to rank.
        </p>
      </div>
    );
  }

  return (
    <ol className={`space-y-2 ${className}`} aria-label="List builder">
      {rows.map((entry, index) => {
        const isDragging = dragIndex === index;
        const isOver = overIndex === index && dragIndex !== null && dragIndex !== index;
        return (
          <li
            key={entry.workId}
            draggable={onReorder !== undefined}
            onDragStart={(e) => {
              setDragIndex(index);
              e.dataTransfer.effectAllowed = "move";
              e.dataTransfer.setData("text/plain", entry.workId);
            }}
            onDragEnd={() => {
              setDragIndex(null);
              setOverIndex(null);
            }}
            onDragOver={(e) => {
              if (dragIndex === null) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = "move";
              setOverIndex(index);
            }}
            onDrop={(e) => {
              e.preventDefault();
              handleDrop(index);
            }}
            className={`flex items-start gap-3 rounded border bg-surface p-2.5 transition-all duration-fast ${
              isDragging ? "opacity-40" : ""
            } ${
              isOver
                ? "border-accent-green shadow-[0_-2px_0_0_#00E054]"
                : "border-hairline"
            }`}
          >
            <span
              aria-hidden="true"
              title="Drag to reorder"
              className="cursor-grab pt-1 text-ink-muted active:cursor-grabbing"
            >
              ⠿
            </span>
            {ranked ? (
              <span className="w-8 shrink-0 pt-0.5 text-right font-display text-lg tabular-nums text-ink-muted">
                {index + 1}.
              </span>
            ) : null}
            {entry.coverImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={entry.coverImageUrl}
                alt=""
                loading="lazy"
                className="aspect-[2/3] w-9 shrink-0 rounded-sm border border-white/10 object-cover"
              />
            ) : (
              <span
                aria-hidden="true"
                className="flex aspect-[2/3] w-9 shrink-0 items-center justify-center rounded-sm border border-white/10 bg-canvas font-serif text-[10px] text-ink-muted"
              >
                {entry.title.slice(0, 1)}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate font-serif text-[15px] text-ink">{entry.title}</p>
              <p className="truncate text-xs text-ink-muted">
                {entry.authors.join(", ")}
                {entry.firstPublishYear !== null ? ` · ${entry.firstPublishYear}` : ""}
              </p>
              <label className="sr-only" htmlFor={`note-${entry.workId}`}>
                Note for {entry.title}
              </label>
              <input
                id={`note-${entry.workId}`}
                type="text"
                value={entry.note}
                placeholder="Add a note…"
                maxLength={2000}
                onChange={(e) => handleNote(entry.workId, e.target.value)}
                className="mt-1.5 w-full rounded border border-hairline bg-canvas px-2 py-1 text-xs text-ink-body focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-blue"
              />
            </div>
            <span className="flex shrink-0 flex-col gap-1">
              <button
                type="button"
                aria-label={`Move ${entry.title} up`}
                disabled={index === 0 || onReorder === undefined}
                onClick={() => moveBy(index, -1)}
                className={subtleButton}
              >
                ↑
              </button>
              <button
                type="button"
                aria-label={`Move ${entry.title} down`}
                disabled={index === rows.length - 1 || onReorder === undefined}
                onClick={() => moveBy(index, 1)}
                className={subtleButton}
              >
                ↓
              </button>
              {onRemove !== undefined ? (
                <button
                  type="button"
                  aria-label={`Remove ${entry.title}`}
                  onClick={() => {
                    const next = rows.filter((e) => e.workId !== entry.workId);
                    setRows(next);
                    void onRemove(entry.workId);
                  }}
                  className={`${subtleButton} hover:border-accent-orange hover:text-accent-orange`}
                >
                  ✕
                </button>
              ) : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
