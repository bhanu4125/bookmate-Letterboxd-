import { model, models, Schema, type InferSchemaType, type Model } from "mongoose";
import { z } from "zod";
import { ApiError } from "@/lib/api";
import { connectDatabase } from "@/lib/db/connection";
import { User } from "@/lib/db/models/user";

export type RelationKind = "mute" | "block";

const userRelationSchema = new Schema(
  {
    actorId: { type: String, required: true, index: true },
    targetId: { type: String, required: true, index: true },
    kind: { type: String, enum: ["mute", "block"], required: true },
  },
  { timestamps: true }
);

userRelationSchema.index({ actorId: 1, targetId: 1, kind: 1 }, { unique: true });

export type UserRelationDoc = InferSchemaType<typeof userRelationSchema> & {
  _id: string;
};

const UserRelationModel: Model<UserRelationDoc> =
  (models.UserRelation as Model<UserRelationDoc> | undefined) ??
  model<UserRelationDoc>("UserRelation", userRelationSchema);

export const muteBlockActionSchema = z.object({
  kind: z.enum(["mute", "block"]).default("mute"),
  active: z.boolean().default(true),
});

export interface UserRelationRecord {
  actorId: string;
  targetId: string;
  kind: RelationKind;
  createdAt: string;
}

export interface BlockMuteStore {
  findUserIdByUsername(username: string): Promise<string | null>;
  upsert(actorId: string, targetId: string, kind: RelationKind): Promise<UserRelationRecord>;
  remove(actorId: string, targetId: string, kind: RelationKind): Promise<boolean>;
  listTargets(actorId: string, kind?: RelationKind): Promise<string[]>;
}

const mongoBlockMuteStore: BlockMuteStore = {
  async findUserIdByUsername(username) {
    await connectDatabase();
    const user = await User.findOne({
      username: username.trim().toLowerCase(),
    })
      .select("_id")
      .lean();
    return user ? String(user._id) : null;
  },
  async upsert(actorId, targetId, kind) {
    await connectDatabase();
    const doc = await UserRelationModel.findOneAndUpdate(
      { actorId, targetId, kind },
      { $setOnInsert: { actorId, targetId, kind } },
      { upsert: true, new: true }
    ).lean();
    return {
      actorId: doc.actorId,
      targetId: doc.targetId,
      kind: doc.kind as RelationKind,
      createdAt: new Date(doc.createdAt).toISOString(),
    };
  },
  async remove(actorId, targetId, kind) {
    await connectDatabase();
    const res = await UserRelationModel.deleteOne({ actorId, targetId, kind });
    return (res.deletedCount ?? 0) > 0;
  },
  async listTargets(actorId, kind) {
    await connectDatabase();
    const filter = kind ? { actorId, kind } : { actorId };
    const docs = await UserRelationModel.find(filter).select("targetId").lean();
    return Array.from(new Set(docs.map((d) => d.targetId)));
  },
};

export function createInMemoryBlockMuteStore(
  initialUsers: Record<string, string> = {}
): BlockMuteStore {
  const users = new Map<string, string>(
    Object.entries(initialUsers).map(([uname, id]) => [uname.toLowerCase(), id])
  );
  const relations: UserRelationRecord[] = [];

  return {
    async findUserIdByUsername(username) {
      return users.get(username.trim().toLowerCase()) ?? null;
    },
    async upsert(actorId, targetId, kind) {
      const existing = relations.find(
        (r) => r.actorId === actorId && r.targetId === targetId && r.kind === kind
      );
      if (existing) return { ...existing };
      const record: UserRelationRecord = {
        actorId,
        targetId,
        kind,
        createdAt: new Date().toISOString(),
      };
      relations.push(record);
      return { ...record };
    },
    async remove(actorId, targetId, kind) {
      const idx = relations.findIndex(
        (r) => r.actorId === actorId && r.targetId === targetId && r.kind === kind
      );
      if (idx === -1) return false;
      relations.splice(idx, 1);
      return true;
    },
    async listTargets(actorId, kind) {
      return Array.from(
        new Set(
          relations
            .filter((r) => r.actorId === actorId && (!kind || r.kind === kind))
            .map((r) => r.targetId)
        )
      );
    },
  };
}

export async function setMemberMuteOrBlock(
  actorId: string,
  targetUsername: string,
  input: z.infer<typeof muteBlockActionSchema>,
  store: BlockMuteStore = mongoBlockMuteStore
): Promise<{ targetId: string; kind: RelationKind; active: boolean }> {
  const targetId = await store.findUserIdByUsername(targetUsername);
  if (!targetId) {
    throw new ApiError("NOT_FOUND", "Member not found.");
  }
  if (targetId === actorId) {
    throw new ApiError("BAD_REQUEST", `You cannot ${input.kind} yourself.`);
  }
  if (input.active) {
    await store.upsert(actorId, targetId, input.kind);
  } else {
    await store.remove(actorId, targetId, input.kind);
  }
  return { targetId, kind: input.kind, active: input.active };
}

export async function getHiddenAuthorIds(
  actorId: string,
  store: BlockMuteStore = mongoBlockMuteStore
): Promise<string[]> {
  return store.listTargets(actorId);
}

export function filterBlockedAuthors<T extends { authorId?: string; userId?: string }>(
  items: readonly T[],
  hiddenIds: ReadonlySet<string> | readonly string[]
): T[] {
  const blocked = hiddenIds instanceof Set ? hiddenIds : new Set(hiddenIds);
  if (blocked.size === 0) return [...items];
  return items.filter((item) => {
    const id = item.authorId ?? item.userId;
    return !id || !blocked.has(id);
  });
}
