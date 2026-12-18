import { ApiError } from "@/lib/api";
import { MAX_GENRES } from "@/lib/catalog/genres";
import { MAX_FAVORITE_BOOKS } from "@/lib/catalog/starterShelf";
import { isDatabaseConfigured } from "@/lib/db/config";
import { connectDatabase } from "@/lib/db/connection";
import { User, toPublicUser, type PublicUser } from "@/lib/db/models/user";
import type {
  UpdatePrivacySettingsInput,
  UpdateProfileSettingsInput,
} from "@/lib/validators/settings";

/**
 * Profile & account settings service.
 */

export interface FavoriteBookEntry {
  workId: string;
  title: string;
  author: string;
  coverId: number | null;
}

export interface UserPrivacySettings {
  isPrivate: boolean;
  showDiary: boolean;
  showStats: boolean;
  showReviews: boolean;
  showNetwork: boolean;
}

export interface SettingsSnapshot {
  id: string;
  username: string;
  name: string;
  bio: string;
  image: string | null;
  favoriteGenres: string[];
  favoriteBooks: FavoriteBookEntry[];
  privacy: UserPrivacySettings;
}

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

/** Deduplicates Favorite 4 entries by `workId` and caps at 4. */
export function normalizeFavoriteBooks(
  books: readonly FavoriteBookEntry[],
): FavoriteBookEntry[] {
  const seen = new Set<string>();
  const out: FavoriteBookEntry[] = [];
  for (const book of books) {
    const workId = book.workId.trim();
    if (!workId || seen.has(workId)) continue;
    seen.add(workId);
    out.push({
      workId,
      title: book.title.trim().slice(0, 300),
      author: book.author.trim().slice(0, 200),
      coverId: book.coverId ?? null,
    });
    if (out.length >= MAX_FAVORITE_BOOKS) break;
  }
  return out;
}

/** Reorders a Favorite 4 slot cleanly without mutating the source array. */
export function moveFavoriteSlot<T>(
  items: readonly T[],
  fromIndex: number,
  toIndex: number,
): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return [...items];
  }
  const copy = [...items];
  const [moved] = copy.splice(fromIndex, 1);
  if (moved !== undefined) {
    copy.splice(toIndex, 0, moved);
  }
  return copy;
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
