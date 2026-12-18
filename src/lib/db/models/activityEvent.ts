import { Schema, model, models } from "mongoose";
import type { InferSchemaType, Model, Types } from "mongoose";

/** Event kinds the feed (#059) renders; likes arrive first (#047). */
export type ActivityEventType =
  | "review-created"
  | "review-liked"
  | "comment-created"
  | "book-logged"
  | "list-created"
  | "user-followed";

/**
 * ActivityEvent — an append-only record of a member action.
 *
 * The feed aggregates these newest-first per followed member; the
 * event keeps denormalised actor/subject snapshots (`actorUsername`,
 * `subjectTitle`…) so feed rows render without joins, mirroring the
 * ReadingLog snapshot pattern. Events are immutable: corrections
 * happen by appending compensating events, never by editing history.
 */
const activityEventSchema = new Schema(
  {
    type: {
      type: String,
      required: [true, "Event type is required"],
      enum: {
        values: [
          "review-created",
          "review-liked",
          "comment-created",
          "book-logged",
          "list-created",
          "user-followed",
        ],
        message: "Unknown activity event type",
      },
      index: true,
    },
    actorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Actor is required"],
      index: true,
    },
    actorUsername: {
      type: String,
      required: [true, "Actor username is required"],
      trim: true,
      lowercase: true,
      maxlength: 24,
    },
    /** Primary object of the event (review id, work id, list id…). */
    subjectId: { type: String, required: [true, "Subject id is required"], maxlength: 64 },
    subjectType: {
      type: String,
      required: [true, "Subject type is required"],
      enum: {
        values: ["review", "comment", "book", "list", "user", "log"],
        message: "Unknown subject type",
      },
    },
    /** Human-readable snapshot, e.g. the reviewed book's title. */
    subjectTitle: { type: String, default: "", trim: true, maxlength: 500 },
    /** Secondary object (e.g. the book a review is about). */
    bookWorkId: { type: String, default: null, maxlength: 32 },
    /** Who receives a notification for this event (nullable: self-events). */
    recipientId: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true, strict: true },
);

/** Feed query: one actor's events, newest first. */
activityEventSchema.index({ actorId: 1, createdAt: -1 });
/** Inbox query (#063): notifications for one recipient. */
activityEventSchema.index({ recipientId: 1, createdAt: -1 });

activityEventSchema.pre("validate", function (this: ActivityEventDocument) {
  this.actorUsername = this.actorUsername.trim().toLowerCase();
  if (this.subjectTitle) this.subjectTitle = this.subjectTitle.trim();
});

/** Hydrated activity-event document. */
export type ActivityEventDocument = InferSchemaType<typeof activityEventSchema> & {
  _id: Types.ObjectId;
};

/** Client-safe activity-event record. */
export interface PublicActivityEvent {
  id: string;
  type: ActivityEventType;
  actorId: string;
  actorUsername: string;
  subjectId: string;
  subjectType: "review" | "comment" | "book" | "list" | "user" | "log";
  subjectTitle: string;
  bookWorkId: string | null;
  recipientId: string | null;
  createdAt: string;
}

/** Projects a document onto its public shape. */
export function toPublicActivityEvent(doc: ActivityEventDocument): PublicActivityEvent {
  return {
    id: doc._id.toString(),
    type: doc.type,
    actorId: doc.actorId.toString(),
    actorUsername: doc.actorUsername,
    subjectId: doc.subjectId,
    subjectType: doc.subjectType,
    subjectTitle: doc.subjectTitle ?? "",
    bookWorkId: doc.bookWorkId ?? null,
    recipientId: doc.recipientId ? doc.recipientId.toString() : null,
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
  };
}

const ActivityEventModel: Model<ActivityEventDocument> =
  (models.ActivityEvent as Model<ActivityEventDocument> | undefined) ??
  model<ActivityEventDocument>(
    "ActivityEvent",
    activityEventSchema as unknown as Schema<ActivityEventDocument>,
  );

export { ActivityEventModel as ActivityEvent, activityEventSchema };
