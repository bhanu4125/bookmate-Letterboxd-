"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { ApiRequestError, postJson } from "@/lib/api/client";
import type { PublicReadingChallenge } from "@/lib/db/models/readingChallenge";
import type { ChallengeProgress } from "@/lib/services/challengeService";

export interface ChallengeGoalClientProps {
  year: number;
  initialChallenge: PublicReadingChallenge | null;
  initialProgress: ChallengeProgress | null;
  completedBooksInYear: number;
}

const PACE_LABELS: Record<ChallengeProgress["status"], { text: string; tone: string }> = {
  completed: { text: "Goal completed!", tone: "text-accent-green" },
  ahead: { text: "Ahead of pace", tone: "text-accent-green" },
  "on-track": { text: "On track", tone: "text-accent-blue" },
  behind: { text: "Behind pace", tone: "text-accent-orange" },
};

/**
 * Interactive annual reading goal card and editor on `/challenges`.
 */
export function ChallengeGoalClient({
  year,
  initialChallenge,
  initialProgress,
  completedBooksInYear,
}: ChallengeGoalClientProps) {
  const [targetBooks, setTargetBooks] = useState(
    initialChallenge?.targetBooks ?? 24,
  );
  const [progress, setProgress] = useState<ChallengeProgress | null>(
    initialProgress,
  );
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const saved = await postJson<{
        challenge: PublicReadingChallenge;
        progress: ChallengeProgress;
      }>("/api/challenges", { year, targetBooks });
      setProgress(saved.progress);
      toast({ message: `${year} reading goal saved`, tone: "success" });
    } catch (err) {
      toast({
        message:
          err instanceof ApiRequestError
            ? err.message
            : "Could not save reading goal.",
        tone: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  const paceInfo = progress ? PACE_LABELS[progress.status] : null;

  return (
    <section className="space-y-5 rounded border border-hairline bg-surface p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="micro-label text-accent-green">{year} Reading Challenge</p>
          <h2 className="mt-0.5 font-display text-2xl font-semibold text-ink">
            {progress
              ? `${progress.completedBooks} of ${progress.targetBooks} books read`
              : `${completedBooksInYear} books read in ${year}`}
          </h2>
        </div>
        {paceInfo && progress ? (
          <span className={`micro-label ${paceInfo.tone}`}>
            {paceInfo.text} ({progress.percent}%)
          </span>
        ) : null}
      </div>

      {progress ? (
        <div className="h-3 w-full overflow-hidden rounded-full bg-canvas">
          <div
            className="h-full rounded-full bg-accent-green transition-all"
            style={{ width: `${progress.percent}%` }}
          />
        </div>
      ) : null}

      <form
        onSubmit={(e) => void handleSave(e)}
        className="flex flex-wrap items-end gap-3 border-t border-hairline pt-4"
      >
        <div>
          <label
            htmlFor="challenge-target-books"
            className="micro-label block text-ink-muted"
          >
            {year} Book Target
          </label>
          <input
            id="challenge-target-books"
            type="number"
            min={1}
            max={1000}
            value={targetBooks}
            onChange={(e) => setTargetBooks(Math.max(1, Number(e.target.value) || 1))}
            className="mt-1 w-32 rounded border border-hairline bg-canvas px-3 py-2 text-sm tabular-nums text-ink focus:border-accent-blue focus:outline-none"
          />
        </div>
        <Button type="submit" disabled={saving}>
          {saving ? "Saving..." : progress ? "Update goal" : "Start challenge"}
        </Button>
      </form>
    </section>
  );
}
