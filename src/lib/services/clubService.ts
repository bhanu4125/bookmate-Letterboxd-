import { z } from "zod";

import { ApiError } from "@/lib/api";
import { isDatabaseConfigured } from "@/lib/db/config";
import { connectDatabase } from "@/lib/db/connection";
import {
  BookClub,
  toPublicBookClub,
  type PublicBookClub,
} from "@/lib/db/models/bookClub";
import { slugifyTitle } from "@/lib/utils/slug";

export const createClubSchema = z.object({
  name: z.string().trim().min(3).max(80),
  description: z.string().trim().max(500).default(""),
  currentWorkId: z
    .string()
    .trim()
    .regex(/^OL\d+W$/)
    .nullable()
    .optional()
    .default(null),
  currentBookTitle: z.string().trim().max(300).nullable().optional().default(null),
});

export type CreateClubInput = z.infer<typeof createClubSchema>;

export interface ClubStore {
  list(limit?: number): Promise<PublicBookClub[]>;
  findBySlug(slug: string): Promise<PublicBookClub | null>;
  insert(record: {
    slug: string;
    name: string;
    description: string;
    ownerId: string;
    ownerUsername: string;
    currentWorkId: string | null;
    currentBookTitle: string | null;
  }): Promise<PublicBookClub>;
  setMembers(slug: string, memberIds: string[]): Promise<PublicBookClub | null>;
}

export function createInMemoryClubStore(
  initial: readonly PublicBookClub[] = [],
): ClubStore {
  const clubs = new Map<string, PublicBookClub>();
  let seq = 1;
  for (const c of initial) clubs.set(c.slug, { ...c, memberIds: [...c.memberIds] });

  return {
    async list(limit = 50) {
      return [...clubs.values()]
        .sort((a, b) => b.memberCount - a.memberCount)
        .slice(0, limit);
    },
    async findBySlug(slug) {
      return clubs.get(slug.toLowerCase()) ?? null;
    },
    async insert(record) {
      const club: PublicBookClub = {
        id: `club_${seq++}`,
        slug: record.slug,
        name: record.name,
        description: record.description,
        ownerId: record.ownerId,
        ownerUsername: record.ownerUsername,
        memberCount: 1,
        memberIds: [record.ownerId],
        currentWorkId: record.currentWorkId,
        currentBookTitle: record.currentBookTitle,
        createdAt: new Date().toISOString(),
      };
      clubs.set(club.slug, club);
      return club;
    },
    async setMembers(slug, memberIds) {
      const existing = clubs.get(slug.toLowerCase());
      if (!existing) return null;
      const updated: PublicBookClub = {
        ...existing,
        memberIds: [...memberIds],
        memberCount: memberIds.length,
      };
      clubs.set(existing.slug, updated);
      return updated;
    },
  };
}

export const mongoClubStore: ClubStore = {
  async list(limit = 50) {
    if (!isDatabaseConfigured) return [];
    await connectDatabase();
    const docs = await BookClub.find({}).sort({ createdAt: -1 }).limit(limit);
    return docs.map(toPublicBookClub);
  },
  async findBySlug(slug) {
    if (!isDatabaseConfigured) return null;
    await connectDatabase();
    const doc = await BookClub.findOne({ slug: slug.toLowerCase() });
    return doc ? toPublicBookClub(doc) : null;
  },
  async insert(record) {
    await connectDatabase();
    const doc = await BookClub.create({
      ...record,
      memberIds: [record.ownerId],
    });
    return toPublicBookClub(doc);
  },
  async setMembers(slug, memberIds) {
    await connectDatabase();
    const doc = await BookClub.findOneAndUpdate(
      { slug: slug.toLowerCase() },
      { $set: { memberIds } },
      { new: true },
    );
    return doc ? toPublicBookClub(doc) : null;
  },
};

export async function createBookClub(
  owner: { id: string; username: string },
  input: CreateClubInput,
  store: ClubStore = mongoClubStore,
): Promise<PublicBookClub> {
  const baseSlug = slugifyTitle(input.name) || "book-club";
  let slug = baseSlug;
  let suffix = 2;
  while (await store.findBySlug(slug)) {
    slug = `${baseSlug}-${suffix++}`;
  }
  return store.insert({
    slug,
    name: input.name,
    description: input.description,
    ownerId: owner.id,
    ownerUsername: owner.username,
    currentWorkId: input.currentWorkId ?? null,
    currentBookTitle: input.currentBookTitle ?? null,
  });
}

export async function toggleClubMembership(
  userId: string,
  slug: string,
  store: ClubStore = mongoClubStore,
): Promise<{ club: PublicBookClub; joined: boolean }> {
  const club = await store.findBySlug(slug);
  if (!club) throw new ApiError("NOT_FOUND", "Book club not found");
  const isMember = club.memberIds.includes(userId);
  if (isMember && club.ownerId === userId) {
    throw new ApiError("BAD_REQUEST", "Club owner cannot leave their own club");
  }
  const nextMembers = isMember
    ? club.memberIds.filter((id) => id !== userId)
    : [...club.memberIds, userId];
  const updated = await store.setMembers(slug, nextMembers);
  if (!updated) throw new ApiError("NOT_FOUND", "Book club not found");
  return { club: updated, joined: !isMember };
}
