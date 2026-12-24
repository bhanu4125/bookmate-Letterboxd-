import { model, models, Schema, type InferSchemaType, type Model } from "mongoose";
import { z } from "zod";
import { connectDatabase } from "@/lib/db/connection";

export type NotificationKind =
  | "new-follower"
  | "review-like"
  | "review-comment"
  | "club-invite"
  | "challenge-milestone";

export interface NotificationPreferences {
  newFollower: boolean;
  reviewLike: boolean;
  reviewComment: boolean;
  clubInvite: boolean;
  challengeMilestone: boolean;
  emailDigest: "off" | "daily" | "weekly";
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPreferences = {
  newFollower: true,
  reviewLike: true,
  reviewComment: true,
  clubInvite: true,
  challengeMilestone: true,
  emailDigest: "weekly",
};

export const updateNotificationPrefsSchema = z.object({
  newFollower: z.boolean().optional(),
  reviewLike: z.boolean().optional(),
  reviewComment: z.boolean().optional(),
  clubInvite: z.boolean().optional(),
  challengeMilestone: z.boolean().optional(),
  emailDigest: z.enum(["off", "daily", "weekly"]).optional(),
});

const notificationPrefsSchema = new Schema(
  {
    userId: { type: String, required: true, unique: true, index: true },
    newFollower: { type: Boolean, default: true },
    reviewLike: { type: Boolean, default: true },
    reviewComment: { type: Boolean, default: true },
    clubInvite: { type: Boolean, default: true },
    challengeMilestone: { type: Boolean, default: true },
    emailDigest: {
      type: String,
      enum: ["off", "daily", "weekly"],
      default: "weekly",
    },
  },
  { timestamps: true }
);

type NotificationPrefsDoc = InferSchemaType<typeof notificationPrefsSchema>;

const NotificationPreferenceModel: Model<NotificationPrefsDoc> =
  (models.NotificationPreference as Model<NotificationPrefsDoc> | undefined) ??
  model<NotificationPrefsDoc>("NotificationPreference", notificationPrefsSchema);

export interface NotificationPrefsStore {
  get(userId: string): Promise<NotificationPreferences | null>;
  upsert(
    userId: string,
    patch: Partial<NotificationPreferences>
  ): Promise<NotificationPreferences>;
}

const mongoPrefsStore: NotificationPrefsStore = {
  async get(userId) {
    await connectDatabase();
    const doc = await NotificationPreferenceModel.findOne({ userId }).lean();
    if (!doc) return null;
    return {
      newFollower: Boolean(doc.newFollower),
      reviewLike: Boolean(doc.reviewLike),
      reviewComment: Boolean(doc.reviewComment),
      clubInvite: Boolean(doc.clubInvite),
      challengeMilestone: Boolean(doc.challengeMilestone),
      emailDigest: (doc.emailDigest as NotificationPreferences["emailDigest"]) ?? "weekly",
    };
  },
  async upsert(userId, patch) {
    await connectDatabase();
    const doc = await NotificationPreferenceModel.findOneAndUpdate(
      { userId },
      { $set: patch },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).lean();
    return {
      newFollower: Boolean(doc.newFollower),
      reviewLike: Boolean(doc.reviewLike),
      reviewComment: Boolean(doc.reviewComment),
      clubInvite: Boolean(doc.clubInvite),
      challengeMilestone: Boolean(doc.challengeMilestone),
      emailDigest: (doc.emailDigest as NotificationPreferences["emailDigest"]) ?? "weekly",
    };
  },
};

export function createInMemoryNotificationPrefsStore(): NotificationPrefsStore {
  const byUser = new Map<string, NotificationPreferences>();

  return {
    async get(userId) {
      const existing = byUser.get(userId);
      return existing ? { ...existing } : null;
    },
    async upsert(userId, patch) {
      const current = byUser.get(userId) ?? { ...DEFAULT_NOTIFICATION_PREFS };
      const next: NotificationPreferences = {
        ...current,
        ...patch,
      };
      byUser.set(userId, next);
      return { ...next };
    },
  };
}

export async function getNotificationPreferences(
  userId: string,
  store: NotificationPrefsStore = mongoPrefsStore
): Promise<NotificationPreferences> {
  const existing = await store.get(userId);
  return existing ?? { ...DEFAULT_NOTIFICATION_PREFS };
}

export async function updateNotificationPreferences(
  userId: string,
  patch: z.infer<typeof updateNotificationPrefsSchema>,
  store: NotificationPrefsStore = mongoPrefsStore
): Promise<NotificationPreferences> {
  return store.upsert(userId, patch);
}

const KIND_TO_PREF_KEY: Record<
  NotificationKind,
  Exclude<keyof NotificationPreferences, "emailDigest">
> = {
  "new-follower": "newFollower",
  "review-like": "reviewLike",
  "review-comment": "reviewComment",
  "club-invite": "clubInvite",
  "challenge-milestone": "challengeMilestone",
};

export async function shouldEmitNotification(
  recipientId: string,
  kind: NotificationKind,
  store: NotificationPrefsStore = mongoPrefsStore
): Promise<boolean> {
  const prefs = await getNotificationPreferences(recipientId, store);
  return prefs[KIND_TO_PREF_KEY[kind]];
}
