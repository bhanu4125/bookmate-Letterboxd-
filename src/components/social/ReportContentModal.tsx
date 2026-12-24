"use client";

import { useState } from "react";

export type ReportTargetType = "review" | "comment" | "list" | "quote" | "user";
export type ReportReason =
  | "spam"
  | "harassment"
  | "spoilers"
  | "inappropriate"
  | "copyright"
  | "other";

const REASON_LABELS: { value: ReportReason; label: string }[] = [
  { value: "spam", label: "Spam or self-promotion" },
  { value: "harassment", label: "Harassment or abuse" },
  { value: "spoilers", label: "Unmarked plot spoilers" },
  { value: "inappropriate", label: "Inappropriate content" },
  { value: "copyright", label: "Copyright violation" },
  { value: "other", label: "Other issue" },
];

export interface ReportContentModalProps {
  targetType: ReportTargetType;
  targetId: string;
  targetLabel?: string;
  onClose?: () => void;
  onSubmitted?: (reportId: string) => void;
}

export function ReportContentModal({
  targetType,
  targetId,
  targetLabel,
  onClose,
  onSubmitted,
}: ReportContentModalProps) {
  const [reason, setReason] = useState<ReportReason>("spam");
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetType, targetId, reason, details }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        data?: { report?: { id?: string } };
        error?: { message?: string };
      };
      if (!response.ok || !payload.ok) {
        setError(payload.error?.message ?? "Unable to submit report.");
        return;
      }
      const id = payload.data?.report?.id ?? "submitted";
      setSubmittedId(id);
      onSubmitted?.(id);
    } catch {
      setError("Network error while submitting report.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      className="rounded-xl border border-zinc-800 bg-zinc-950 p-5 text-zinc-100 shadow-xl"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="report-modal-title" className="text-base font-semibold">
            Report {targetLabel ?? targetType}
          </h2>
          <p className="mt-1 text-xs text-zinc-400">
            Help keep Bookmate safe and spoiler-free for readers.
          </p>
        </div>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report modal"
            className="rounded px-2 py-1 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
          >
            Close
          </button>
        ) : null}
      </div>

      {submittedId ? (
        <div className="mt-4 rounded-lg border border-emerald-800/60 bg-emerald-950/40 p-3 text-sm text-emerald-200">
          Thank you. Your report has been queued for moderation review.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label htmlFor="report-reason" className="block text-xs font-medium text-zinc-300">
              Reason
            </label>
            <select
              id="report-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value as ReportReason)}
              className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100"
            >
              {REASON_LABELS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="report-details" className="block text-xs font-medium text-zinc-300">
              Additional context (optional)
            </label>
            <textarea
              id="report-details"
              rows={3}
              maxLength={500}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Share any context that helps moderators review this item."
              className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100"
            />
          </div>

          {error ? (
            <p role="alert" className="text-xs text-rose-400">
              {error}
            </p>
          ) : null}

          <div className="flex justify-end gap-2">
            {onClose ? (
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-900"
              >
                Cancel
              </button>
            ) : null}
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-amber-500 px-4 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400 disabled:opacity-50"
            >
              {submitting ? "Submitting..." : "Submit report"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
