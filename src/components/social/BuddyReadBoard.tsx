import {
  partitionBuddyComments,
  type BuddyReadComment,
  type BuddyReadMilestone,
} from "@/lib/services/buddyReadService";

export interface BuddyReadBoardProps {
  bookTitle: string;
  readerProgressPercent: number;
  milestones: readonly BuddyReadMilestone[];
  comments: readonly BuddyReadComment[];
}

/**
 * Progress-gated buddy-read milestone discussion board.
 */
export function BuddyReadBoard({
  bookTitle,
  readerProgressPercent,
  milestones,
  comments,
}: BuddyReadBoardProps) {
  const { unlocked, lockedCount } = partitionBuddyComments(
    comments,
    readerProgressPercent,
  );

  return (
    <section className="space-y-4 rounded border border-hairline bg-surface p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="micro-label text-accent-blue">Buddy Read</p>
          <h2 className="font-display text-xl font-semibold text-ink">
            {bookTitle} Checkpoints
          </h2>
        </div>
        <span className="micro-label tabular-nums text-accent-green">
          Your progress: {readerProgressPercent}%
        </span>
      </div>

      <ol className="grid gap-2 sm:grid-cols-4">
        {milestones.map((m) => {
          const reached = readerProgressPercent >= m.percent;
          return (
            <li
              key={m.percent}
              className={`rounded border px-3 py-2 text-xs ${
                reached
                  ? "border-accent-green bg-accent-green/10 text-ink"
                  : "border-hairline bg-canvas text-ink-muted"
              }`}
            >
              <p className="micro-label tabular-nums">{m.percent}% · {m.label}</p>
              <p className="mt-0.5 text-[11px] text-ink-faint">Due {m.dueDate}</p>
            </li>
          );
        })}
      </ol>

      {lockedCount > 0 ? (
        <p className="text-xs text-ink-muted">
          {lockedCount} spoiler-protected{" "}
          {lockedCount === 1 ? "comment" : "comments"} locked beyond{" "}
          {readerProgressPercent}%.
        </p>
      ) : null}

      <ul className="space-y-2">
        {unlocked.map((c) => (
          <li
            key={c.id}
            className="rounded border border-hairline bg-canvas p-3 text-sm"
          >
            <p className="micro-label text-ink-faint">
              @{c.username} · {c.checkpointPercent}% checkpoint
            </p>
            <p className="mt-1 text-ink-body">{c.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
