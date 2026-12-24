import { ApiError } from "@/lib/api";
import { isDatabaseConfigured } from "@/lib/db/config";
import { connectDatabase } from "@/lib/db/connection";
import {
  BingoBoard,
  toPublicBingoBoard,
  type PublicBingoBoard,
  type PublicBingoSquare,
} from "@/lib/db/models/bingoBoard";
import type { UpdateBingoSquareInput } from "@/lib/validators/challenges";

export const DEFAULT_BINGO_PROMPTS: readonly string[] = [
  "Published before 1970",
  "Translated fiction",
  "Under 200 pages",
  "5-star re-read",
  "Debut novel",
  "Book set in winter",
  "Recommended by a friend",
  "Non-fiction essay or memoir",
  "Award winner",
  "Science fiction classic",
  "One-word title",
  "Free space / reader's choice",
  "Book from your Watchlist",
  "Short story collection",
  "Historical mystery",
  "Cover with green art",
  "Over 500 pages",
  "Epistolary or diary novel",
  "Written in the 2020s",
  "Poetry or verse",
  "Book about books",
  "Mythology retelling",
  "Two-author collaboration",
  "Indie or small press",
  "Graphic novel",
];

export interface BingoStatusSummary {
  completedCount: number;
  totalCount: number;
  completedLines: string[];
  completedIndices: number[];
  blackout: boolean;
}

export function createDefaultBingoSquares(
  size: 3 | 5 = 5,
): PublicBingoSquare[] {
  const total = size * size;
  return Array.from({ length: total }, (_, index) => ({
    index,
    prompt: DEFAULT_BINGO_PROMPTS[index] ?? `Prompt ${index + 1}`,
    workId: null,
    title: null,
    coverId: null,
    completedAt: null,
  }));
}

/** Detects completed rows, columns, diagonals, and blackout on a 3x3 or 5x5 board. */
export function detectBingoLines(
  squares: readonly PublicBingoSquare[],
  size: 3 | 5 = 5,
): BingoStatusSummary {
  const byIdx = new Map<number, PublicBingoSquare>();
  for (const sq of squares) {
    byIdx.set(sq.index, sq);
  }

  const isDone = (idx: number) => {
    const sq = byIdx.get(idx);
    return sq !== undefined && sq.workId !== null && sq.completedAt !== null;
  };

  const completedLines: string[] = [];
  const completedIndices = new Set<number>();

  // Rows
  for (let r = 0; r < size; r += 1) {
    const indices = Array.from({ length: size }, (_, c) => r * size + c);
    if (indices.every(isDone)) {
      completedLines.push(`Row ${r + 1}`);
      indices.forEach((i) => completedIndices.add(i));
    }
  }

  // Columns
  for (let c = 0; c < size; c += 1) {
    const indices = Array.from({ length: size }, (_, r) => r * size + c);
    if (indices.every(isDone)) {
      completedLines.push(`Column ${c + 1}`);
      indices.forEach((i) => completedIndices.add(i));
    }
  }

  // Diagonals
  const mainDiag = Array.from({ length: size }, (_, i) => i * size + i);
  if (mainDiag.every(isDone)) {
    completedLines.push("Diagonal ↘");
    mainDiag.forEach((i) => completedIndices.add(i));
  }

  const antiDiag = Array.from(
    { length: size },
    (_, i) => i * size + (size - 1 - i),
  );
  if (antiDiag.every(isDone)) {
    completedLines.push("Diagonal ↙");
    antiDiag.forEach((i) => completedIndices.add(i));
  }

  const totalCount = size * size;
  let completedCount = 0;
  for (let i = 0; i < totalCount; i += 1) {
    if (isDone(i)) completedCount += 1;
  }

  return {
    completedCount,
    totalCount,
    completedLines,
    completedIndices: [...completedIndices].sort((a, b) => a - b),
    blackout: completedCount === totalCount,
  };
}

export interface BingoStore {
  findOrCreate(
    userId: string,
    year: number,
    size?: 3 | 5,
  ): Promise<PublicBingoBoard>;
  saveBoard(board: PublicBingoBoard): Promise<PublicBingoBoard>;
}

export function createInMemoryBingoStore(): BingoStore {
  const boards = new Map<string, PublicBingoBoard>();
  let seq = 1;

  return {
    async findOrCreate(userId, year, size = 5) {
      const key = `${userId}:${year}`;
      const existing = boards.get(key);
      if (existing) return existing;
      const created: PublicBingoBoard = {
        id: `bingo_${seq++}`,
        userId,
        year,
        size,
        squares: createDefaultBingoSquares(size),
      };
      boards.set(key, created);
      return created;
    },
    async saveBoard(board) {
      const key = `${board.userId}:${board.year}`;
      boards.set(key, {
        ...board,
        squares: board.squares.map((sq) => ({ ...sq })),
      });
      return boards.get(key)!;
    },
  };
}

export const mongoBingoStore: BingoStore = {
  async findOrCreate(userId, year, size = 5) {
    if (!isDatabaseConfigured) {
      return {
        id: `local-${year}`,
        userId,
        year,
        size,
        squares: createDefaultBingoSquares(size),
      };
    }
    await connectDatabase();
    let doc = await BingoBoard.findOne({ userId, year });
    if (!doc) {
      doc = await BingoBoard.create({
        userId,
        year,
        size,
        squares: createDefaultBingoSquares(size),
      });
    }
    return toPublicBingoBoard(doc);
  },
  async saveBoard(board) {
    await connectDatabase();
    const doc = await BingoBoard.findOneAndUpdate(
      { userId: board.userId, year: board.year },
      {
        $set: {
          size: board.size,
          squares: board.squares.map((sq) => ({
            ...sq,
            completedAt: sq.completedAt ? new Date(sq.completedAt) : null,
          })),
        },
      },
      { upsert: true, new: true, runValidators: true },
    );
    return toPublicBingoBoard(doc);
  },
};

export async function getBingoBoard(
  userId: string,
  year: number,
  store: BingoStore = mongoBingoStore,
): Promise<{ board: PublicBingoBoard; status: BingoStatusSummary }> {
  const board = await store.findOrCreate(userId, year, 5);
  return {
    board,
    status: detectBingoLines(board.squares, board.size),
  };
}

export async function updateBingoSquare(
  userId: string,
  input: UpdateBingoSquareInput,
  store: BingoStore = mongoBingoStore,
): Promise<{ board: PublicBingoBoard; status: BingoStatusSummary }> {
  const board = await store.findOrCreate(userId, input.year, 5);
  const maxIndex = board.size * board.size - 1;
  if (input.index < 0 || input.index > maxIndex) {
    throw new ApiError("BAD_REQUEST", "Square index out of bounds");
  }

  const nextSquares = board.squares.map((sq) => {
    if (sq.index !== input.index) return sq;
    const nextWorkId =
      input.workId !== undefined ? input.workId : sq.workId;
    return {
      ...sq,
      prompt: input.prompt ?? sq.prompt,
      workId: nextWorkId,
      title:
        nextWorkId === null
          ? null
          : input.title !== undefined
            ? input.title
            : sq.title,
      coverId:
        nextWorkId === null
          ? null
          : input.coverId !== undefined
            ? input.coverId
            : sq.coverId,
      completedAt:
        nextWorkId === null
          ? null
          : sq.completedAt ?? new Date().toISOString(),
    };
  });

  const saved = await store.saveBoard({ ...board, squares: nextSquares });
  return {
    board: saved,
    status: detectBingoLines(saved.squares, saved.size),
  };
}
