"use client";

import { useEffect, useState } from "react";

import { RatingStars } from "@/components/book/RatingStars";
import { FallbackCover } from "@/components/book/FallbackCover";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { normalizeTags } from "@/lib/services/readingLogService";
import type { BookSnapshotInput, CreateLogInput } from "@/lib/validators/logs";

/**
 * The Letterboxd Log modal — `+ LOG` made concrete.
 *
 * One dialog captures a whole diary event: read date, re-read flag,
 * half-star rating, heart, review text with a spoiler flag, and
 * comma-separated tags. All form logic lives in pure helpers
 * (`createLogDraft`, `validateLogDraft`, `draftToPayload`) so it is
 * unit-testable without a DOM; the component is a thin controlled
 * shell over that draft. Submission hands the validated payload to
 * the host via `onSubmit` (the log API lands in PR #042).
 */

/** Book being logged, in the catalog snapshot shape. */
export type LoggableBook = BookSnapshotInput;

/** Mutable form state behind `LogBookModal`. */
export interface LogDraft {
  readDate: string;
  isRewatch: boolean;
  rating: number | null;
  liked: boolean;
  review: string;
  containsSpoiler: boolean;
  /** Raw comma-separated tag text exactly as typed. */
  tagsText: string;
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Today's diary day in UTC (`yyyy-mm-dd`). */
export function todayIsoDay(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/** Fresh draft defaulting to today, unrated, unliked. */
export function createLogDraft(now: Date = new Date()): LogDraft {
  return {
    readDate: todayIsoDay(now),
    isRewatch: false,
    rating: null,
    liked: false,
    review: "",
    containsSpoiler: false,
    tagsText: "",
  };
}

/** Parses the comma-separated tag input into the normalised tag list. */
export function parseTagInput(text: string): string[] {
  return normalizeTags(text.split(","));
}

/** Field errors for a draft; empty object means submittable. */
export function validateLogDraft(
  draft: LogDraft,
  now: Date = new Date(),
): Partial<Record<keyof LogDraft, string>> {
  const errors: Partial<Record<keyof LogDraft, string>> = {};
  if (!ISO_DAY.test(draft.readDate) || Number.isNaN(Date.parse(draft.readDate))) {
    errors.readDate = "Choose a valid read date";
  } else if (draft.readDate > todayIsoDay(now)) {
    errors.readDate = "Read date cannot be in the future";
  }
  if (
    draft.rating !== null &&
    (draft.rating < 0.5 || draft.rating > 5 || !Number.isInteger(draft.rating * 2))
  ) {
    errors.rating = "Rating must be a half-star value";
  }
  if (draft.review.length > 20000) {
    errors.review = "Review is too long (20,000 characters max)";
  }
  // Count distinct typed tags before normalisation caps the list at 12,
  // so over-limit input is an error rather than silently truncated.
  const typedTags = new Set(
    draft.tagsText
      .split(",")
      .map((tag) => tag.trim().toLowerCase().replace(/\s+/g, "-"))
      .filter((tag) => tag !== ""),
  );
  if (typedTags.size > 12) {
    errors.tagsText = "A maximum of 12 tags is allowed";
  }
  return errors;
}

/** Converts a valid draft into the `POST /api/logs` payload. */
export function draftToPayload(book: LoggableBook, draft: LogDraft): CreateLogInput {
  return {
    book,
    readDate: draft.readDate,
    isRewatch: draft.isRewatch,
    rating: draft.rating,
    liked: draft.liked,
    review: draft.review.trim(),
    containsSpoiler: draft.containsSpoiler && draft.review.trim() !== "",
    tags: parseTagInput(draft.tagsText),
  };
}

export interface LogBookModalProps {
  open: boolean;
  onClose: () => void;
  book: LoggableBook;
  /** Called with the validated payload; host owns persistence. */
  onSubmit?: (payload: CreateLogInput) => void | Promise<void>;
  /** Pre-fill for editing an existing entry. */
  initialDraft?: Partial<LogDraft>;
}

const fieldLabel = "micro-label text-ink-muted";
const control =
  "w-full rounded border border-hairline bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-blue";

/**
 * Letterboxd-style log dialog with a poster rail on the left and the
 * diary form on the right. Resets to the initial draft each time it
 * opens so stale text never leaks between books.
 */
export function LogBookModal({
  open,
  onClose,
  book,
  onSubmit,
  initialDraft,
}: LogBookModalProps) {
  const [draft, setDraft] = useState<LogDraft>(() => ({
    ...createLogDraft(),
    ...initialDraft,
  }));
  const [errors, setErrors] = useState<Partial<Record<keyof LogDraft, string>>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setDraft({ ...createLogDraft(), ...initialDraft });
      setErrors({});
      setSubmitting(false);
    }
  }, [open, initialDraft]);

  const patch = (next: Partial<LogDraft>) => {
    setDraft((current) => ({ ...current, ...next }));
    setErrors((current) => {
      const copy = { ...current };
      for (const key of Object.keys(next) as (keyof LogDraft)[]) delete copy[key];
      return copy;
    });
  };

  const submit = async () => {
    const nextErrors = validateLogDraft(draft);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    setSubmitting(true);
    try {
      await onSubmit?.(draftToPayload(book, draft));
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} label={`Log ${book.title}`} size="lg">
      <div className="flex gap-5">
        <div className="hidden w-28 shrink-0 sm:block">
          <div className="aspect-[2/3] overflow-hidden rounded-sm border border-white/10 shadow-lg">
            {book.coverImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={book.coverImageUrl}
                alt={`Cover of ${book.title}`}
                className="h-full w-full object-cover"
              />
            ) : (
              <FallbackCover title={book.title} author={book.authors[0] ?? null} />
            )}
          </div>
          <p className="mt-2 font-serif text-sm text-ink">{book.title}</p>
          <p className="text-xs text-ink-muted">{book.authors.join(", ")}</p>
        </div>

        <form
          className="min-w-0 flex-1"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <h2 className="font-serif text-xl text-ink">I read…</h2>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="log-read-date" className={fieldLabel}>
                Read on
              </label>
              <input
                id="log-read-date"
                type="date"
                value={draft.readDate}
                max={todayIsoDay()}
                onChange={(e) => patch({ readDate: e.target.value })}
                className={control}
                aria-invalid={errors.readDate !== undefined}
              />
              {errors.readDate ? (
                <p className="mt-1 text-xs text-accent-orange">{errors.readDate}</p>
              ) : null}
            </div>

            <div>
              <span className={fieldLabel} id="log-rating-label">
                Your rating
              </span>
              <div aria-labelledby="log-rating-label" className="mt-1.5">
                <RatingStars
                  value={draft.rating}
                  onChange={(value) => patch({ rating: value })}
                  label={`Rate ${book.title}`}
                />
              </div>
              {draft.rating !== null ? (
                <button
                  type="button"
                  onClick={() => patch({ rating: null })}
                  className="mt-1 text-xs text-ink-muted underline hover:text-ink"
                >
                  Clear rating
                </button>
              ) : null}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-5 text-sm text-ink-body">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={draft.isRewatch}
                onChange={(e) => patch({ isRewatch: e.target.checked })}
                className="h-4 w-4 accent-[#00E054]"
              />
              Re-read
            </label>
            <button
              type="button"
              aria-pressed={draft.liked}
              onClick={() => patch({ liked: !draft.liked })}
              className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs transition-colors duration-fast ${
                draft.liked
                  ? "border-accent-orange text-accent-orange"
                  : "border-hairline text-ink-muted hover:text-ink"
              }`}
            >
              <span aria-hidden="true">♥</span> Liked
            </button>
          </div>

          <div className="mt-4">
            <label htmlFor="log-review" className={fieldLabel}>
              Review
            </label>
            <textarea
              id="log-review"
              value={draft.review}
              onChange={(e) => patch({ review: e.target.value })}
              rows={5}
              placeholder="Write a few words about the book…"
              className={control}
              aria-invalid={errors.review !== undefined}
            />
            <div className="mt-1.5 flex items-center justify-between">
              <label className="flex items-center gap-2 text-xs text-ink-body">
                <input
                  type="checkbox"
                  checked={draft.containsSpoiler}
                  disabled={draft.review.trim() === ""}
                  onChange={(e) => patch({ containsSpoiler: e.target.checked })}
                  className="h-4 w-4 accent-[#FF8000]"
                />
                Contains spoilers
              </label>
              <span className="text-xs tabular-nums text-ink-muted">
                {draft.review.length}/20000
              </span>
            </div>
            {errors.review ? (
              <p className="mt-1 text-xs text-accent-orange">{errors.review}</p>
            ) : null}
          </div>

          <div className="mt-4">
            <label htmlFor="log-tags" className={fieldLabel}>
              Tags
            </label>
            <input
              id="log-tags"
              type="text"
              value={draft.tagsText}
              onChange={(e) => patch({ tagsText: e.target.value })}
              placeholder="coursework, comfort-read, 2026"
              className={control}
              aria-invalid={errors.tagsText !== undefined}
            />
            {errors.tagsText ? (
              <p className="mt-1 text-xs text-accent-orange">{errors.tagsText}</p>
            ) : null}
          </div>

          <div className="mt-6 flex items-center justify-end gap-3">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={submitting}>
              Save
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
