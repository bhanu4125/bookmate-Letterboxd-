import type { Metadata } from "next";

import { BingoBoardClient } from "@/components/challenges/BingoBoardClient";
import { ChallengeGoalClient } from "@/components/challenges/ChallengeGoalClient";
import { requireSession } from "@/lib/auth/guards";
import { toSessionUser } from "@/lib/auth/sessionUser";
import {
  createDefaultBingoSquares,
  detectBingoLines,
  getBingoBoard,
} from "@/lib/services/bingoService";
import { getChallengeSummary } from "@/lib/services/challengeService";
import { parseStatsYear } from "@/lib/services/statsService";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Reading Challenges",
  description: "Set annual book goals and track your Bookmate reading pace.",
};

interface ChallengesPageProps {
  searchParams?: { year?: string | string[] };
}

export default async function ChallengesPage({
  searchParams,
}: ChallengesPageProps) {
  const session = await requireSession("/challenges");
  const user = toSessionUser(session);
  const year =
    parseStatsYear(searchParams?.year) ?? new Date().getUTCFullYear();

  const [summary, bingo] = user
    ? await Promise.all([
        getChallengeSummary(user.id, year),
        getBingoBoard(user.id, year),
      ])
    : [
        { challenge: null, progress: null, completedBooksInYear: 0 },
        {
          board: {
            id: `local-${year}`,
            userId: "",
            year,
            size: 5 as const,
            squares: createDefaultBingoSquares(5),
          },
          status: detectBingoLines([], 5),
        },
      ];

  return (
    <main className="mx-auto w-full max-w-4xl space-y-6 px-4 py-8">
      <header className="border-b border-hairline pb-4">
        <p className="micro-label text-ink-muted">Goals &amp; Prompts</p>
        <h1 className="mt-1 font-display text-3xl font-semibold text-ink">
          Reading Challenges
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Set your annual book goal and track your pacing across the year.
        </p>
      </header>

      <ChallengeGoalClient
        year={year}
        initialChallenge={summary.challenge}
        initialProgress={summary.progress}
        completedBooksInYear={summary.completedBooksInYear}
      />

      <BingoBoardClient
        initialBoard={bingo.board}
        initialStatus={bingo.status}
      />
    </main>
  );
}
