import { Schema, model, models } from "mongoose";
import type { InferSchemaType, Model, Types } from "mongoose";

const bookClubSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, default: "", trim: true, maxlength: 500 },
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    ownerUsername: { type: String, required: true, trim: true, lowercase: true },
    memberIds: { type: [String], default: [] },
    currentWorkId: { type: String, default: null },
    currentBookTitle: { type: String, default: null },
  },
  { timestamps: true, strict: true },
);

export type BookClubDocument = InferSchemaType<typeof bookClubSchema> & {
  _id: Types.ObjectId;
};

export interface PublicBookClub {
  id: string;
  slug: string;
  name: string;
  description: string;
  ownerId: string;
  ownerUsername: string;
  memberCount: number;
  memberIds: string[];
  currentWorkId: string | null;
  currentBookTitle: string | null;
  createdAt: string;
}

export function toPublicBookClub(doc: BookClubDocument): PublicBookClub {
  const memberIds = [...doc.memberIds];
  return {
    id: doc._id.toString(),
    slug: doc.slug,
    name: doc.name,
    description: doc.description ?? "",
    ownerId: doc.ownerId.toString(),
    ownerUsername: doc.ownerUsername,
    memberCount: memberIds.length,
    memberIds,
    currentWorkId: doc.currentWorkId ?? null,
    currentBookTitle: doc.currentBookTitle ?? null,
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
  };
}

const BookClubModel: Model<BookClubDocument> =
  (models.BookClub as Model<BookClubDocument> | undefined) ??
  model<BookClubDocument>(
    "BookClub",
    bookClubSchema as unknown as Schema<BookClubDocument>,
  );

export { BookClubModel as BookClub, bookClubSchema };
