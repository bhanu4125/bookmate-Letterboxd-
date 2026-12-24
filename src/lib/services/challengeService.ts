import { isDatabaseConfigured } from "@/lib/db/config";
import { connectDatabase } from "@/lib/db/connection";
import {
  ReadingChallenge,
  toPublicReadingChallenge,
  type PublicReadingChallenge,
} from "@/lib/db/models/readingChallenge";
import {
  mongoReadingLogStore,
  type ReadingLogStore,
} from "@/lib/services/readingLogService";
import type { UpsertChallengeInput } from "@/lib/validators/challenges";

export type ChallengePaceStatus =
  | "completed"
  | "ahead"
  | "on-track"
  | "behind";

export interface ChallengeProgress {
  year: number;
  targetBooks: number;
  completedBooks: number;
  percent: number;
  status: ChallengePaceStatus;
  /** Positive when ahead of schedule, negative when behind. */
  deltaBooks: number;
}

/** Computes annual reading goal progress and calendar pacing. */
export function computeChallengeProgress(
  targetBooks: number,
  completedBooks: number,
  year: number,
  now: Date = new Date(),
): ChallengeProgress {
  const safeTarget = Math.max(1, targetBooks);
  const safeCompleted = Math.max(0, completedBooks);
  const percent = Math.min(100, Math.round((safeCompleted / safeTarget) * 100));

  if (safeCompleted >= safeTarget) {
    return {
      year,
      targetBooks: safeTarget,
      completedBooks: safeCompleted,
      percent: 100,
      status: "completed",
      deltaBooks: safeCompleted - safeTarget,
    };
  }

  const currentYear = now.getUTCFullYear();
  let yearFraction = 1;
  if (year > currentYear) {
    yearFraction = 0;
  } else if (year === currentYear) {
    const start = Date.UTC(year, 0, 1);
    const end = Date.UTC(year + 1, 0, 1);
    yearFraction = Math.min(1, Math.max(0, (now.getTime() - start) / (end - start)));
  }

  const expectedByNow = safeTarget * yearFraction;
  const delta = Math.round(safeCompleted - expectedByNow);
  const status: ChallengePaceStatus =
    delta >= 1 ? "ahead" : delta <= -2 ? "behind" : "on-track";

  return {
    year,
    targetBooks: safeTarget,
    completedBooks: safeCompleted,
    percent,
    status,
    deltaBooks: delta,
  };
}

export interface ChallengeStore {
  findByUserAndYear(
    userId: string,
    year: number,
  ): Promise<PublicReadingChallenge | null>;
  upsert(
    userId: string,
    input: UpsertChallengeInput,
  ): Promise<PublicReadingChallenge>;
}

export function createInMemoryChallengeStore(
  initial: readonly PublicReadingChallenge[] = [],
): ChallengeStore {
  const records = new Map<string, PublicReadingChallenge>();
  let seq = 1;
  for (const r of initial) {
    records.set(`${r.userId}:${r.year}`, { ...r });
  }

  return {
    async findByUserAndYear(userId, year) {
      return records.get(`${userId}:${year}`) ?? null;
    },
    async upsert(userId, input) {
      const key = `${userId}:${input.year}`;
      const existing = records.get(key);
      const nowIso = new Date().toISOString();
      const next: PublicReadingChallenge = {
        id: existing?.id ?? `ch_${seq++}`,
        userId,
        year: input.year,
        targetBooks: input.targetBooks,
        targetPages: input.targetPages ?? null,
        createdAt: existing?.createdAt ?? nowIso,
        updatedAt: nowIso,
      };
      records.set(key, next);
      return next;
    },
  };
}

export const mongoChallengeStore: ChallengeStore = {
  async findByUserAndYear(userId, year) {
    if (!isDatabaseConfigured) return null;
    await connectDatabase();
    const doc = await ReadingChallenge.findOne({ userId, year });
    return doc ? toPublicReadingChallenge(doc) : null;
  },
  async upsert(userId, input) {
    await connectDatabase();
    const doc = await ReadingChallenge.findOneAndUpdate(
      { userId, year: input.year },
      {
        $set: {
          targetBooks: input.targetBooks,
          targetPages: input.targetPages ?? null,
        },
      },
      { upsert: true, new: true, runValidators: true },
    );
    return toPublicReadingChallenge(doc);
  },
};

export async function getChallengeSummary(
  userId: string,
  year: number,
  deps: {
    challengeStore?: ChallengeStore;
    logStore?: ReadingLogStore;
  } = {},
): Promise<{
  challenge: PublicReadingChallenge | null;
  progress: ChallengeProgress | null;
  completedBooksInYear: number;
}> {
  const challengeStore = deps.challengeStore ?? mongoChallengeStore;
  const logStore = deps.logStore ?? mongoReadingLogStore;

  const [challenge, logs] = await Promise.all([
    challengeStore.findByUserAndYear(userId, year),
    logStore.listByUser(userId, 2000),
  ]);

  const completedBooksInYear = logs.filter(
    (log) => new Date(log.readDate).getUTCFullYear() === year,
  ).length;

  return {
    challenge,
    progress: challenge
      ? computeChallengeProgress(challenge.targetBooks, completedBooksInYear, year)
      : null,
    completedBooksInYear,
  };
}

export async function saveReadingChallenge(
  userId: string,
  input: UpsertChallengeInput,
  deps: {
    challengeStore?: ChallengeStore;
    logStore?: ReadingLogStore;
  } = {},
): Promise<{
  challenge: PublicReadingChallenge;
  progress: ChallengeProgress;
}> {
  const challengeStore = deps.challengeStore ?? mongoChallengeStore;
  const logStore = deps.logStore ?? mongoReadingLogStore;
  const challenge = await challengeStore.upsert(userId, input);
  const logs = await logStore.listByUser(userId, 2000);
  const completedBooksInYear = logs.filter(
    (log) => new Date(log.readDate).getUTCFullYear() === input.year,
  ).length;
  return {
    challenge,
    progress: computeChallengeProgress(
      challenge.targetBooks,
      completedBooksInYear,
      input.year,
    ),
  };
}
