"use client";

import { useMemo, useState } from "react";

import { Button } from "@/components/ui/Button";
import { charProgress, countWords, readingTimeMinutes } from "@/lib/utils/text";

/**
 * Review editor — the prose surface behind a diary log.
 *
 * Controlled/standalone hybrid: hosts pass `value` + `onChange` for
 * live documents, or `initialValue` for a self-contained form whose
 * validated submission fires `onSubmit`. Validation is a pure helper
 * (`validateReviewDraft`) so the log modal, the standalone editor
 * page, and tests all share one rule set: non-empty, ≤20,000 chars,
 * and a spoiler flag that only makes sense with text. Live word /
 * reading-time / character counters give Letterboxd-style feedback.
 */

/** Maximum review length, mirrored from the Review schema/Zod rules. */
export const REVIEW_MAX_LENGTH = 20000;

/** Editor draft state. */
export interface ReviewDraft {
  body: string;
  containsSpoiler: boolean;
}

/** Validates a draft; returns a field error or `null` when clean. */
export function validateReviewDraft(draft: ReviewDraft): string | null {
  if (draft.body.trim() === "") return "Review text is required";
  if (draft.body.length > REVIEW_MAX_LENGTH) {
    return `Review is too long (${REVIEW_MAX_LENGTH.toLocaleString()} characters max)`;
  }
  return null;
}

/** Live stats shown under the textarea. */
export function reviewDraftStats(body: string): {
  words: number;
  minutes: number;
  progress: ReturnType<typeof charProgress>;
} {
  const words = countWords(body);
  return {
    words,
    minutes: readingTimeMinutes(words),
    progress: charProgress(body, REVIEW_MAX_LENGTH),
  };
}

export interface ReviewEditorProps {
  /** Controlled body text. */
  value?: string;
  onChange?: (body: string) => void;
  /** Controlled spoiler flag. */
  containsSpoiler?: boolean;
  onSpoilerChange?: (containsSpoiler: boolean) => void;
  /** Uncontrolled starting text. */
  initialValue?: string;
  initialSpoiler?: boolean;
  /** Called with the validated draft on submit (uncontrolled forms). */
  onSubmit?: (draft: ReviewDraft) => void | Promise<void>;
  /** Called when the draft becomes invalid while typing. */
  onValidityChange?: (valid: boolean) => void;
  submitLabel?: string;
  placeholder?: string;
  autoFocus?: boolean;
}

const control =
  "w-full rounded border border-hairline bg-canvas px-3 py-2 text-sm leading-relaxed text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-blue";

/**
 * Serif review textarea with spoiler toggle and live counters.
 * In uncontrolled mode it renders its own Save button; controlled
 * hosts (e.g. LogBookModal) read validity via `onValidityChange`.
 */
export function ReviewEditor({
  value,
  onChange,
  containsSpoiler,
  onSpoilerChange,
  initialValue = "",
  initialSpoiler = false,
  onSubmit,
  onValidityChange,
  submitLabel = "Save review",
  placeholder = "Write your review…",
  autoFocus = false,
}: ReviewEditorProps) {
  const controlled = value !== undefined;
  const [internalBody, setInternalBody] = useState(initialValue);
  const [internalSpoiler, setInternalSpoiler] = useState(initialSpoiler);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const body = controlled ? value : internalBody;
  const spoiler = containsSpoiler ?? internalSpoiler;
  const stats = useMemo(() => reviewDraftStats(body), [body]);

  const updateBody = (next: string) => {
    if (!controlled) setInternalBody(next);
    onChange?.(next);
    const problem = validateReviewDraft({ body: next, containsSpoiler: spoiler });
    setError(problem);
    onValidityChange?.(problem === null);
    // Empty text cannot be a spoiler review.
    if (next.trim() === "" && spoiler) {
      if (containsSpoiler === undefined) setInternalSpoiler(false);
      onSpoilerChange?.(false);
    }
  };

  const updateSpoiler = (next: boolean) => {
    if (containsSpoiler === undefined) setInternalSpoiler(next);
    onSpoilerChange?.(next);
  };

  const submit = async () => {
    const problem = validateReviewDraft({ body, containsSpoiler: spoiler });
    setError(problem);
    onValidityChange?.(problem === null);
    if (problem !== null) return;
    setSaving(true);
    try {
      await onSubmit?.({ body: body.trim(), containsSpoiler: spoiler });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <label htmlFor="review-editor-body" className="micro-label text-ink-muted">
        Your review
      </label>
      <textarea
        id="review-editor-body"
        value={body}
        onChange={(e) => updateBody(e.target.value)}
        rows={8}
        placeholder={placeholder}
        autoFocus={autoFocus}
        aria-invalid={error !== null}
        aria-describedby="review-editor-stats review-editor-error"
        className={`${control} mt-2 font-serif text-base`}
      />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm text-ink-body">
          <input
            type="checkbox"
            checked={spoiler}
            disabled={body.trim() === ""}
            onChange={(e) => updateSpoiler(e.target.checked)}
            className="h-4 w-4 accent-[#FF8000]"
          />
          Contains spoilers
        </label>
        <p
          id="review-editor-stats"
          className="text-xs tabular-nums text-ink-muted"
          aria-live="polite"
        >
          {stats.words} words
          {stats.minutes > 0 ? ` · ${stats.minutes} min read` : ""} ·{" "}
          <span className={stats.progress.over ? "text-accent-orange" : undefined}>
            {stats.progress.count.toLocaleString()}/
            {REVIEW_MAX_LENGTH.toLocaleString()}
          </span>
        </p>
      </div>
      {error !== null ? (
        <p id="review-editor-error" role="alert" className="mt-1 text-xs text-accent-orange">
          {error}
        </p>
      ) : null}
      {spoiler && body.trim() !== "" ? (
        <p className="mt-2 rounded border border-accent-orange/40 bg-accent-orange/10 px-2.5 py-1.5 text-xs text-accent-orange">
          Readers will see this behind a spoiler shield until they choose to reveal it.
        </p>
      ) : null}
      {onSubmit !== undefined ? (
        <div className="mt-4 flex justify-end">
          <Button type="button" variant="primary" onClick={() => void submit()} loading={saving}>
            {submitLabel}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
