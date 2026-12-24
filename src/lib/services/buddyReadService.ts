export interface BuddyReadMilestone {
  percent: number;
  label: string;
  dueDate: string;
}

export interface BuddyReadComment {
  id: string;
  username: string;
  checkpointPercent: number;
  body: string;
  createdAt: string;
}

/** True when the reader has reached or passed the comment's checkpoint. */
export function isCheckpointUnlocked(
  commentCheckpoint: number,
  readerProgressPercent: number,
): boolean {
  return readerProgressPercent >= commentCheckpoint;
}

/** Partition buddy-read comments into visible vs. spoiler-locked buckets. */
export function partitionBuddyComments(
  comments: readonly BuddyReadComment[],
  readerProgressPercent: number,
): { unlocked: BuddyReadComment[]; lockedCount: number } {
  const unlocked: BuddyReadComment[] = [];
  let lockedCount = 0;

  for (const comment of comments) {
    if (isCheckpointUnlocked(comment.checkpointPercent, readerProgressPercent)) {
      unlocked.push(comment);
    } else {
      lockedCount += 1;
    }
  }

  return { unlocked, lockedCount };
}
