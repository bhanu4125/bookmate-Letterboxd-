import { Schema, model, models } from "mongoose";
import type { InferSchemaType, Model, Types } from "mongoose";

/**
 * ReadingChallenge — annual reading book/page goal for one member and year.
 */
const readingChallengeSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Reader is required"],
      index: true,
    },
    year: {
      type: Number,
      required: true,
      min: 1900,
      max: 2100,
    },
    targetBooks: {
      type: Number,
      required: true,
      min: 1,
      max: 1000,
    },
    targetPages: {
      type: Number,
      default: null,
      min: 1,
      max: 500000,
    },
  },
  { timestamps: true, strict: true },
);

readingChallengeSchema.index({ userId: 1, year: 1 }, { unique: true });

export type ReadingChallengeDocument = InferSchemaType<
  typeof readingChallengeSchema
> & {
  _id: Types.ObjectId;
};

export interface PublicReadingChallenge {
  id: string;
  userId: string;
  year: number;
  targetBooks: number;
  targetPages: number | null;
  createdAt: string;
  updatedAt: string;
}

export function toPublicReadingChallenge(
  doc: ReadingChallengeDocument,
): PublicReadingChallenge {
  return {
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    year: doc.year,
    targetBooks: doc.targetBooks,
    targetPages: doc.targetPages ?? null,
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
    updatedAt: (doc.updatedAt ?? doc.createdAt ?? new Date()).toISOString(),
  };
}

const ReadingChallengeModel: Model<ReadingChallengeDocument> =
  (models.ReadingChallenge as Model<ReadingChallengeDocument> | undefined) ??
  model<ReadingChallengeDocument>(
    "ReadingChallenge",
    readingChallengeSchema as unknown as Schema<ReadingChallengeDocument>,
  );

export { ReadingChallengeModel as ReadingChallenge, readingChallengeSchema };
