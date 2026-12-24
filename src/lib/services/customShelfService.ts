import { z } from "zod";
import { ApiError } from "@/lib/api";
import { connectDatabase } from "@/lib/db/connection";
import { CustomShelfModel } from "@/lib/db/models/customShelf";

export const createShelfSchema = z.object({
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().max(240).optional().default(""),
  isPublic: z.boolean().optional().default(true),
  workIds: z.array(z.string().trim().min(1)).max(200).optional().default([]),
});

export interface CustomShelfItem {
  id: string;
  userId: string;
  name: string;
  slug: string;
  description: string;
  isPublic: boolean;
  workIds: string[];
  createdAt: string;
  updatedAt: string;
}

export function slugifyShelfName(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || "shelf";
}

export interface CustomShelfStore {
  listByUser(userId: string): Promise<CustomShelfItem[]>;
  findBySlug(userId: string, slug: string): Promise<CustomShelfItem | null>;
  create(input: {
    userId: string;
    name: string;
    slug: string;
    description: string;
    isPublic: boolean;
    workIds: string[];
  }): Promise<CustomShelfItem>;
  addWork(userId: string, shelfId: string, workId: string): Promise<CustomShelfItem | null>;
}

const mongoCustomShelfStore: CustomShelfStore = {
  async listByUser(userId) {
    await connectDatabase();
    const docs = await CustomShelfModel.find({ userId }).sort({ createdAt: -1 }).lean();
    return docs.map((doc) => ({
      id: String(doc._id),
      userId: doc.userId,
      name: doc.name,
      slug: doc.slug,
      description: doc.description ?? "",
      isPublic: Boolean(doc.isPublic),
      workIds: Array.isArray(doc.workIds) ? doc.workIds : [],
      createdAt: new Date(doc.createdAt).toISOString(),
      updatedAt: new Date(doc.updatedAt).toISOString(),
    }));
  },
  async findBySlug(userId, slug) {
    await connectDatabase();
    const doc = await CustomShelfModel.findOne({ userId, slug }).lean();
    if (!doc) return null;
    return {
      id: String(doc._id),
      userId: doc.userId,
      name: doc.name,
      slug: doc.slug,
      description: doc.description ?? "",
      isPublic: Boolean(doc.isPublic),
      workIds: Array.isArray(doc.workIds) ? doc.workIds : [],
      createdAt: new Date(doc.createdAt).toISOString(),
      updatedAt: new Date(doc.updatedAt).toISOString(),
    };
  },
  async create(input) {
    await connectDatabase();
    const doc = await CustomShelfModel.create(input);
    return {
      id: String(doc._id),
      userId: doc.userId,
      name: doc.name,
      slug: doc.slug,
      description: doc.description ?? "",
      isPublic: Boolean(doc.isPublic),
      workIds: Array.isArray(doc.workIds) ? doc.workIds : [],
      createdAt: new Date(doc.createdAt).toISOString(),
      updatedAt: new Date(doc.updatedAt).toISOString(),
    };
  },
  async addWork(userId, shelfId, workId) {
    await connectDatabase();
    const doc = await CustomShelfModel.findOneAndUpdate(
      { _id: shelfId, userId },
      { $addToSet: { workIds: workId } },
      { new: true }
    ).lean();
    if (!doc) return null;
    return {
      id: String(doc._id),
      userId: doc.userId,
      name: doc.name,
      slug: doc.slug,
      description: doc.description ?? "",
      isPublic: Boolean(doc.isPublic),
      workIds: Array.isArray(doc.workIds) ? doc.workIds : [],
      createdAt: new Date(doc.createdAt).toISOString(),
      updatedAt: new Date(doc.updatedAt).toISOString(),
    };
  },
};

export function createInMemoryCustomShelfStore(): CustomShelfStore {
  const shelves: CustomShelfItem[] = [];
  let seq = 1;

  return {
    async listByUser(userId) {
      return shelves
        .filter((s) => s.userId === userId)
        .slice()
        .reverse()
        .map((s) => ({ ...s, workIds: [...s.workIds] }));
    },
    async findBySlug(userId, slug) {
      const found = shelves.find((s) => s.userId === userId && s.slug === slug);
      return found ? { ...found, workIds: [...found.workIds] } : null;
    },
    async create(input) {
      const now = new Date().toISOString();
      const item: CustomShelfItem = {
        id: `shelf_${seq++}`,
        userId: input.userId,
        name: input.name,
        slug: input.slug,
        description: input.description,
        isPublic: input.isPublic,
        workIds: Array.from(new Set(input.workIds)),
        createdAt: now,
        updatedAt: now,
      };
      shelves.push(item);
      return { ...item, workIds: [...item.workIds] };
    },
    async addWork(userId, shelfId, workId) {
      const idx = shelves.findIndex((s) => s.id === shelfId && s.userId === userId);
      if (idx === -1) return null;
      const current = shelves[idx];
      if (!current) return null;
      const nextWorkIds = current.workIds.includes(workId)
        ? current.workIds
        : [...current.workIds, workId];
      const updated: CustomShelfItem = {
        ...current,
        workIds: nextWorkIds,
        updatedAt: new Date().toISOString(),
      };
      shelves[idx] = updated;
      return { ...updated, workIds: [...updated.workIds] };
    },
  };
}

export async function listUserCustomShelves(
  userId: string,
  store: CustomShelfStore = mongoCustomShelfStore
): Promise<CustomShelfItem[]> {
  return store.listByUser(userId);
}

export async function createCustomShelf(
  userId: string,
  input: z.infer<typeof createShelfSchema>,
  store: CustomShelfStore = mongoCustomShelfStore
): Promise<CustomShelfItem> {
  const baseSlug = slugifyShelfName(input.name);
  let candidate = baseSlug;
  let suffix = 2;
  while (await store.findBySlug(userId, candidate)) {
    candidate = `${baseSlug}-${suffix++}`;
  }

  return store.create({
    userId,
    name: input.name,
    slug: candidate,
    description: input.description ?? "",
    isPublic: input.isPublic ?? true,
    workIds: Array.from(new Set(input.workIds ?? [])),
  });
}

export async function addBookToCustomShelf(
  userId: string,
  shelfId: string,
  workId: string,
  store: CustomShelfStore = mongoCustomShelfStore
): Promise<CustomShelfItem> {
  const updated = await store.addWork(userId, shelfId, workId.trim());
  if (!updated) {
    throw new ApiError("NOT_FOUND", "Custom shelf not found.");
  }
  return updated;
}
