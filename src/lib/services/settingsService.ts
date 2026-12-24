import { ApiError } from "@/lib/api";
import { MAX_GENRES } from "@/lib/catalog/genres";
import { isDatabaseConfigured } from "@/lib/db/config";
import { connectDatabase } from "@/lib/db/connection";
import { User, toPublicUser, type PublicUser } from "@/lib/db/models/user";
import {
  moveFavoriteSlot,
  normalizeFavoriteBooks,
  type FavoriteBookEntry,
  type SettingsSnapshot,
  type UserPrivacySettings,
} from "@/lib/services/settingsTypes";
import type {
  UpdatePrivacySettingsInput,
  UpdateProfileSettingsInput,
} from "@/lib/validators/settings";

export { moveFavoriteSlot, normalizeFavoriteBooks };
export type { FavoriteBookEntry, SettingsSnapshot, UserPrivacySettings };

export interface SettingsStore {
  getByUserId(userId: string): Promise<SettingsSnapshot | null>;
  updateProfile(
    userId: string,
    input: UpdateProfileSettingsInput,
  ): Promise<SettingsSnapshot | null>;
  updatePrivacy(
    userId: string,
    privacy: Partial<UserPrivacySettings>,
  ): Promise<SettingsSnapshot | null>;
  updateAvatar(
    userId: string,
    imageUrl: string | null,
  ): Promise<SettingsSnapshot | null>;
}

function toSnapshot(user: PublicUser): SettingsSnapshot {
  return {
    id: user.id,
    username: user.username,
    name: user.name ?? "",
    bio: user.bio ?? "",
    image: user.image,
    favoriteGenres: [...user.favoriteGenres],
    favoriteBooks: user.favoriteBooks.map((b) => ({ ...b })),
    privacy: { ...user.privacy },
  };
}

/** In-memory settings store for deterministic tests. */
export function createInMemorySettingsStore(
  initial: readonly SettingsSnapshot[] = [],
): SettingsStore {
  const users = new Map<string, SettingsSnapshot>();
  for (const user of initial) {
    users.set(user.id, {
      ...user,
      favoriteGenres: [...user.favoriteGenres],
      favoriteBooks: user.favoriteBooks.map((b) => ({ ...b })),
      privacy: { ...user.privacy },
    });
  }

  return {
    async getByUserId(userId) {
      const found = users.get(userId);
      return found
        ? {
            ...found,
            favoriteGenres: [...found.favoriteGenres],
            favoriteBooks: found.favoriteBooks.map((b) => ({ ...b })),
            privacy: { ...found.privacy },
          }
        : null;
    },
    async updateProfile(userId, input) {
      const existing = users.get(userId);
      if (!existing) return null;
      const next: SettingsSnapshot = {
        ...existing,
        name: input.name.trim(),
        bio: input.bio.trim(),
        favoriteGenres: [...new Set(input.favoriteGenres)].slice(0, MAX_GENRES),
        favoriteBooks: normalizeFavoriteBooks(input.favoriteBooks),
      };
      users.set(userId, next);
      return next;
    },
    async updatePrivacy(userId, privacy) {
      const existing = users.get(userId);
      if (!existing) return null;
      const next: SettingsSnapshot = {
        ...existing,
        privacy: { ...existing.privacy, ...privacy },
      };
      users.set(userId, next);
      return next;
    },
    async updateAvatar(userId, imageUrl) {
      const existing = users.get(userId);
      if (!existing) return null;
      const next: SettingsSnapshot = { ...existing, image: imageUrl };
      users.set(userId, next);
      return next;
    },
  };
}

/** Mongoose-backed settings store. */
export const mongoSettingsStore: SettingsStore = {
  async getByUserId(userId) {
    if (!isDatabaseConfigured) return null;
    await connectDatabase();
    const doc = await User.findById(userId);
    return doc ? toSnapshot(toPublicUser(doc)) : null;
  },
  async updateProfile(userId, input) {
    if (!isDatabaseConfigured) return null;
    await connectDatabase();
    const doc = await User.findByIdAndUpdate(
      userId,
      {
        $set: {
          name: input.name.trim(),
          bio: input.bio.trim(),
          favoriteGenres: [...new Set(input.favoriteGenres)].slice(0, MAX_GENRES),
          favoriteBooks: normalizeFavoriteBooks(input.favoriteBooks),
        },
      },
      { new: true, runValidators: true },
    );
    return doc ? toSnapshot(toPublicUser(doc)) : null;
  },
  async updatePrivacy(userId, privacy) {
    if (!isDatabaseConfigured) return null;
    await connectDatabase();
    const patch: Record<string, boolean> = {};
    for (const [key, value] of Object.entries(privacy)) {
      if (typeof value === "boolean") {
        patch[`privacy.${key}`] = value;
      }
    }
    const doc = await User.findByIdAndUpdate(
      userId,
      { $set: patch },
      { new: true, runValidators: true },
    );
    return doc ? toSnapshot(toPublicUser(doc)) : null;
  },
  async updateAvatar(userId, imageUrl) {
    if (!isDatabaseConfigured) return null;
    await connectDatabase();
    const doc = await User.findByIdAndUpdate(
      userId,
      { $set: { image: imageUrl } },
      { new: true, runValidators: true },
    );
    return doc ? toSnapshot(toPublicUser(doc)) : null;
  },
};

export async function getSettingsForUser(
  userId: string,
  store: SettingsStore = mongoSettingsStore,
): Promise<SettingsSnapshot | null> {
  return store.getByUserId(userId);
}

export async function updateProfileSettings(
  userId: string,
  input: UpdateProfileSettingsInput,
  store: SettingsStore = mongoSettingsStore,
): Promise<SettingsSnapshot> {
  const updated = await store.updateProfile(userId, input);
  if (!updated) {
    throw new ApiError("NOT_FOUND", "Member profile not found");
  }
  return updated;
}

export async function updatePrivacySettings(
  userId: string,
  input: UpdatePrivacySettingsInput,
  store: SettingsStore = mongoSettingsStore,
): Promise<SettingsSnapshot> {
  const updated = await store.updatePrivacy(userId, input);
  if (!updated) {
    throw new ApiError("NOT_FOUND", "Member profile not found");
  }
  return updated;
}

export async function updateAvatarUrl(
  userId: string,
  imageUrl: string | null,
  store: SettingsStore = mongoSettingsStore,
): Promise<SettingsSnapshot> {
  const updated = await store.updateAvatar(userId, imageUrl);
  if (!updated) {
    throw new ApiError("NOT_FOUND", "Member profile not found");
  }
  return updated;
}
