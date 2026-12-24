"use client";

import { useState } from "react";

import { useToast } from "@/components/ui/Toast";
import { ApiRequestError, patchJson } from "@/lib/api/client";
import { STARTER_SHELF } from "@/lib/catalog/starterShelf";
import type { PublicBingoBoard } from "@/lib/db/models/bingoBoard";
import type { BingoStatusSummary } from "@/lib/services/bingoService";

export interface BingoBoardClientProps {
  initialBoard: PublicBingoBoard;
  initialStatus: BingoStatusSummary;
}

/**
 * Interactive 5×5 Reading Bingo board on `/challenges`.
 */
export function BingoBoardClient({
  initialBoard,
  initialStatus,
}: BingoBoardClientProps) {
  const [board, setBoard] = useState(initialBoard);
  const [status, setStatus] = useState(initialStatus);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();

  const winningSet = new Set(status.completedIndices);

  async function assignBook(
    index: number,
    book: { workId: string; title: string; coverId: number | null } | null,
  ) {
    if (busy) return;
    setBusy(true);
    try {
      const updated = await patchJson<{
        board: PublicBingoBoard;
        status: BingoStatusSummary;
      }>("/api/challenges/bingo", {
        year: board.year,
        index,
        workId: book?.workId ?? null,
        title: book?.title ?? null,
        coverId: book?.coverId ?? null,
      });
      setBoard(updated.board);
      setStatus(updated.status);
      setActiveIndex(null);
      toast({
        message: book ? `Marked "${book.title}" on square ${index + 1}` : "Cleared square",
        tone: "success",
      });
    } catch (err) {
      toast({
        message:
          err instanceof ApiRequestError
            ? err.message
            : "Could not update bingo square.",
        tone: "error",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4 rounded border border-hairline bg-surface p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="micro-label text-accent-blue">{board.year} Reading Bingo</p>
          <h2 className="mt-0.5 font-display text-2xl font-semibold text-ink">
            {status.completedCount} / {status.totalCount} squares completed
          </h2>
        </div>
        {status.completedLines.length > 0 ? (
          <span className="micro-label rounded border border-accent-green bg-accent-green/10 px-2.5 py-1 text-accent-green">
            {status.blackout
              ? "BLACKOUT!"
              : `${status.completedLines.length} Bingo ${
                  status.completedLines.length === 1 ? "line" : "lines"
                }`}
          </span>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {board.squares.map((sq) => {
          const filled = sq.workId !== null;
          const inWinLine = winningSet.has(sq.index);
          return (
            <button
              key={sq.index}
              type="button"
              onClick={() =>
                setActiveIndex((cur) => (cur === sq.index ? null : sq.index))
              }
              className={`flex min-h-[5.5rem] flex-col justify-between rounded border p-2.5 text-left transition-colors ${
                inWinLine
                  ? "border-accent-green bg-accent-green/15"
                  : filled
                    ? "border-accent-blue/60 bg-canvas"
                    : "border-hairline bg-canvas hover:border-surface-hover"
              }`}
            >
              <span className="text-[11px] font-medium leading-snug text-ink">
                {sq.prompt}
              </span>
              <span
                className={`mt-2 truncate text-[11px] ${
                  filled ? "text-accent-green" : "text-ink-faint"
                }`}
              >
                {sq.title ?? "Click to assign"}
              </span>
            </button>
          );
        })}
      </div>

      {activeIndex !== null ? (
        <div className="space-y-3 rounded border border-hairline bg-canvas p-4">
          <div className="flex items-center justify-between">
            <p className="micro-label text-ink">
              Square {activeIndex + 1}: {board.squares[activeIndex]?.prompt}
            </p>
            <div className="flex gap-3">
              {board.squares[activeIndex]?.workId ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void assignBook(activeIndex, null)}
                  className="micro-label text-accent-orange hover:underline"
                >
                  Clear square
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setActiveIndex(null)}
                className="micro-label text-ink-muted hover:text-ink"
              >
                Close
              </button>
            </div>
          </div>

          <div className="grid max-h-48 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
            {STARTER_SHELF.map((book) => (
              <button
                key={book.workId}
                type="button"
                disabled={busy}
                onClick={() =>
                  void assignBook(activeIndex, {
                    workId: book.workId,
                    title: book.title,
                    coverId: book.coverId,
                  })
                }
                className="flex items-center justify-between rounded border border-hairline px-2.5 py-1.5 text-left text-xs hover:border-accent-green"
              >
                <span className="truncate text-ink">{book.title}</span>
                <span className="ml-2 shrink-0 text-ink-faint">{book.author}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
