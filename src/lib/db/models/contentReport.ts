import { model, models, Schema, type InferSchemaType, type Model } from "mongoose";

export type ReportTargetType = "review" | "comment" | "list" | "quote" | "user";
export type ReportReason =
  | "spam"
  | "harassment"
  | "spoilers"
  | "inappropriate"
  | "copyright"
  | "other";
export type ReportStatus = "open" | "reviewing" | "resolved" | "dismissed";

const contentReportSchema = new Schema(
  {
    reporterId: { type: String, required: true, index: true },
    targetType: {
      type: String,
      enum: ["review", "comment", "list", "quote", "user"],
      required: true,
    },
    targetId: { type: String, required: true, index: true },
    reason: {
      type: String,
      enum: ["spam", "harassment", "spoilers", "inappropriate", "copyright", "other"],
      required: true,
    },
    details: { type: String, trim: true, maxlength: 500, default: "" },
    status: {
      type: String,
      enum: ["open", "reviewing", "resolved", "dismissed"],
      default: "open",
      index: true,
    },
    moderatorNote: { type: String, trim: true, maxlength: 500, default: "" },
  },
  { timestamps: true }
);

contentReportSchema.index(
  { reporterId: 1, targetType: 1, targetId: 1 },
  { unique: true }
);

export type ContentReportDoc = InferSchemaType<typeof contentReportSchema> & {
  _id: string;
};

export const ContentReportModel: Model<ContentReportDoc> =
  (models.ContentReport as Model<ContentReportDoc> | undefined) ??
  model<ContentReportDoc>("ContentReport", contentReportSchema);
