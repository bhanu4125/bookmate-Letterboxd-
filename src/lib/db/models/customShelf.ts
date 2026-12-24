import { model, models, Schema, type InferSchemaType, type Model } from "mongoose";

const customShelfSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    slug: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 240, default: "" },
    isPublic: { type: Boolean, default: true },
    workIds: { type: [String], default: [] },
  },
  { timestamps: true }
);

customShelfSchema.index({ userId: 1, slug: 1 }, { unique: true });

export type CustomShelfDoc = InferSchemaType<typeof customShelfSchema> & {
  _id: string;
};

export const CustomShelfModel: Model<CustomShelfDoc> =
  (models.CustomShelf as Model<CustomShelfDoc> | undefined) ??
  model<CustomShelfDoc>("CustomShelf", customShelfSchema);
