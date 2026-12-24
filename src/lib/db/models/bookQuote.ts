import { Schema, model, models } from "mongoose";
import type { InferSchemaType, Model, Types } from "mongoose";

const bookQuoteSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    username: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 24,
    },
    workId: {
      type: String,
      required: true,
      trim: true,
      match: [/^OL\d+W$/, "Must be an Open Library work id"],
      index: true,
    },
    quoteText: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 600,
    },
    pageNumber: { type: Number, default: null, min: 1, max: 10000 },
    spoiler: { type: Boolean, default: false },
    likesCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true, strict: true },
);

bookQuoteSchema.index({ workId: 1, createdAt: -1 });

export type BookQuoteDocument = InferSchemaType<typeof bookQuoteSchema> & {
  _id: Types.ObjectId;
};

export interface PublicBookQuote {
  id: string;
  userId: string;
  username: string;
  workId: string;
  quoteText: string;
  pageNumber: number | null;
  spoiler: boolean;
  likesCount: number;
  createdAt: string;
}

export function toPublicBookQuote(doc: BookQuoteDocument): PublicBookQuote {
  return {
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    username: doc.username,
    workId: doc.workId,
    quoteText: doc.quoteText,
    pageNumber: doc.pageNumber ?? null,
    spoiler: Boolean(doc.spoiler),
    likesCount: doc.likesCount ?? 0,
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
  };
}

const BookQuoteModel: Model<BookQuoteDocument> =
  (models.BookQuote as Model<BookQuoteDocument> | undefined) ??
  model<BookQuoteDocument>(
    "BookQuote",
    bookQuoteSchema as unknown as Schema<BookQuoteDocument>,
  );

export { BookQuoteModel as BookQuote, bookQuoteSchema };
