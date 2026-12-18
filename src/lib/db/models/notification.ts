import { Schema, model, models } from "mongoose";
import type { InferSchemaType, Model, Types } from "mongoose";

/** Notification kinds displayed in the drawer. */
export type NotificationType =
  | "review-liked"
  | "comment-created"
  | "user-followed"
  | "list-cloned";

/**
 * Notification — one inbox row for one recipient.
 *
 * Created from activity events the recipient is addressed on
 * (`notifyFromActivityEvent`): someone liked/commented on your
 * work, or followed you. `readAt` drives the unread badge; the
 * inbox query is `(recipientId, createdAt desc)` with an unread
 * partial index so the badge count stays a cheap index probe.
 */
const notificationSchema = new Schema(
  {
    recipientId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Recipient is required"],
      index: true,
    },
    actorId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Actor is required"],
    },
    actorUsername: {
      type: String,
      required: [true, "Actor username is required"],
      trim: true,
      lowercase: true,
      maxlength: 24,
    },
    type: {
      type: String,
      required: [true, "Notification type is required"],
      enum: {
        values: ["review-liked", "comment-created", "user-followed", "list-cloned"],
        message: "Unknown notification type",
      },
    },
    subjectId: { type: String, required: [true, "Subject id is required"], maxlength: 64 },
    subjectType: {
      type: String,
      required: [true, "Subject type is required"],
      enum: {
        values: ["review", "comment", "book", "list", "user", "log"],
        message: "Unknown subject type",
      },
    },
    subjectTitle: { type: String, default: "", trim: true, maxlength: 500 },
    bookWorkId: { type: String, default: null, maxlength: 32 },
    readAt: { type: Date, default: null },
  },
  { timestamps: true, strict: true },
);

/** Inbox, newest first. */
notificationSchema.index({ recipientId: 1, createdAt: -1 });
/** Unread badge probe. */
notificationSchema.index(
  { recipientId: 1, readAt: 1 },
  { name: "unread_inbox", partialFilterExpression: { readAt: null } },
);

notificationSchema.pre("validate", function (this: NotificationDocument) {
  this.actorUsername = this.actorUsername.trim().toLowerCase();
  if (this.subjectTitle) this.subjectTitle = this.subjectTitle.trim();
});

/** Hydrated notification document. */
export type NotificationDocument = InferSchemaType<typeof notificationSchema> & {
  _id: Types.ObjectId;
};

/** Client-safe notification record. */
export interface PublicNotification {
  id: string;
  recipientId: string;
  actorId: string;
  actorUsername: string;
  type: NotificationType;
  subjectId: string;
  subjectType: "review" | "comment" | "book" | "list" | "user" | "log";
  subjectTitle: string;
  bookWorkId: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

/** Projects a document onto its public shape. */
export function toPublicNotification(doc: NotificationDocument): PublicNotification {
  return {
    id: doc._id.toString(),
    recipientId: doc.recipientId.toString(),
    actorId: doc.actorId.toString(),
    actorUsername: doc.actorUsername,
    type: doc.type,
    subjectId: doc.subjectId,
    subjectType: doc.subjectType,
    subjectTitle: doc.subjectTitle ?? "",
    bookWorkId: doc.bookWorkId ?? null,
    isRead: doc.readAt !== null && doc.readAt !== undefined,
    readAt: doc.readAt ? doc.readAt.toISOString() : null,
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
  };
}

const NotificationModel: Model<NotificationDocument> =
  (models.Notification as Model<NotificationDocument> | undefined) ??
  model<NotificationDocument>(
    "Notification",
    notificationSchema as unknown as Schema<NotificationDocument>,
  );

export { NotificationModel as Notification, notificationSchema };
