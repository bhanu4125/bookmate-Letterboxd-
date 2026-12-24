import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { BuddyReadBoard } from "@/components/social/BuddyReadBoard";
import {
  isCheckpointUnlocked,
  partitionBuddyComments,
} from "@/lib/services/buddyReadService";

describe("buddyReadService & BuddyReadBoard", () => {
  it("gates spoiler comments beyond the reader's current checkpoint", () => {
    expect(isCheckpointUnlocked(25, 50)).toBe(true);
    expect(isCheckpointUnlocked(75, 50)).toBe(false);

    const comments = [
      {
        id: "c1",
        username: "alice",
        checkpointPercent: 25,
        body: "Great opening!",
        createdAt: "2026-01-02T00:00:00.000Z",
      },
      {
        id: "c2",
        username: "bob",
        checkpointPercent: 75,
        body: "Huge twist at the end!",
        createdAt: "2026-01-03T00:00:00.000Z",
      },
    ];

    const part = partitionBuddyComments(comments, 50);
    expect(part.unlocked).toHaveLength(1);
    expect(part.lockedCount).toBe(1);

    const html = renderToStaticMarkup(
      <BuddyReadBoard
        bookTitle="Dune"
        readerProgressPercent={50}
        milestones={[
          { percent: 25, label: "Part I", dueDate: "2026-02-01" },
          { percent: 50, label: "Part II", dueDate: "2026-02-15" },
          { percent: 75, label: "Part III", dueDate: "2026-03-01" },
          { percent: 100, label: "Finish", dueDate: "2026-03-15" },
        ]}
        comments={comments}
      />,
    );
    expect(html).toContain("Great opening!");
    expect(html).not.toContain("Huge twist at the end!");
    expect(html).toContain("1 spoiler-protected comment locked beyond 50%");
  });
});
