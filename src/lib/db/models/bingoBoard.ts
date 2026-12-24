import { Schema, model, models } from "mongoose";
import type { InferSchemaType, Model, Types } from "mongoose";

const bingoSquareSchema = new Schema(
  {
    index: { type: Number, required: true, min: 0, max: 24 },
    prompt: { type: String, required: true, trim: true, maxlength: 120 },
    workId: { type: String, default: null },
    title: { type: String, default: null, trim: true, maxlength: 300 },
    coverId: { type: Number, default: null },
    completedAt: { type: Date, default: null },
  },
  { _id: false, strict: true },
);

const bingoBoardSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    year: { type: Number, required: true, min: 1900, max: 2100 },
    size: { type: Number, enum: [3, 5], default: 5 },
    squares: { type: [bingoSquareSchema], default: [] },
  },
  { timestamps: true, strict: true },
);

bingoBoardSchema.index({ userId: 1, year: 1 }, { unique: true });

export type BingoBoardDocument = InferSchemaType<typeof bingoBoardSchema> & {
  _id: Types.ObjectId;
};

export interface PublicBingoSquare {
  index: number;
  prompt: string;
  workId: string | null;
  title: string | null;
  coverId: number | null;
  completedAt: string | null;
}

export interface PublicBingoBoard {
  id: string;
  userId: string;
  year: number;
  size: 3 | 5;
  squares: PublicBingoSquare[];
}

export function toPublicBingoBoard(doc: BingoBoardDocument): PublicBingoBoard {
  return {
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    year: doc.year,
    size: doc.size === 3 ? 3 : 5,
    squares: doc.squares.map((sq) => ({
      index: sq.index,
      prompt: sq.prompt,
      workId: sq.workId ?? null,
      title: sq.title ?? null,
      coverId: sq.coverId ?? null,
      completedAt: sq.completedAt ? sq.completedAt.toISOString() : null,
    })),
  };
}

const BingoBoardModel: Model<BingoBoardDocument> =
  (models.BingoBoard as Model<BingoBoardDocument> | undefined) ??
  model<BingoBoardDocument>(
    "BingoBoard",
    bingoBoardSchema as unknown as Schema<BingoBoardDocument>,
  );

export { BingoBoardModel as BingoBoard, bingoBoardSchema };
