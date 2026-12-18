import { ApiError } from "@/lib/api";
import { connectDatabase } from "@/lib/db/connection";
import { ReadingList, toPublicReadingList } from "@/lib/db/models/readingList";
import type {
  PublicListEntry,
  PublicReadingList,
} from "@/lib/db/models/readingList";
import { normalizeTags } from "@/lib/services/readingLogService";
import { slugifyTitle } from "@/lib/utils/slug";
import type {
  CreateListInput,
  ListEntryInput,
  UpdateListInput,
} from "@/lib/validators/lists";

/**
 * Reading-list service — curated ordered shelves.
 *
 * Slugs are derived from titles and de-collided with numeric suffixes
 * (`dune-reads`, `dune-reads-2`…) so links never break. Entries are
 * an ordered array: appends go to the end, `reorderEntries` rewrites
 * the whole order from a validated permutation, and duplicates are a
 * 409 (a list is a ranking, not a bag). Private lists are invisible
 * to non-owners at this layer, so routes/pages inherit the rule.
 */

export const MAX_LIST_ENTRIES = 1000;

/** Record handed to the store on insert. */
export interface NewReadingList {
  ownerId: string;
  ownerUsername: string;
  title: string;
  slug: string;
  description: string;
  visibility: "public" | "private";
  ranked: boolean;
  tags: string[];
  entries: PublicListEntry[];
  sourceListId?: string | null;
}

/** Persistence seam for reading lists. */
export interface ReadingListStore {
  insert(record: NewReadingList): Promise<PublicReadingList>;
  findById(listId: string): Promise<PublicReadingList | null>;
  findBySlug(slug: string): Promise<PublicReadingList | null>;
  slugExists(slug: string): Promise<boolean>;
  listByOwner(ownerId: string, limit: number): Promise<PublicReadingList[]>;
  listPublic(limit: number): Promise<PublicReadingList[]>;
  update(
    listId: string,
    patch: Partial<NewReadingList>,
  ): Promise<PublicReadingList | null>;
  remove(listId: string): Promise<boolean>;
  adjustCounter(
    listId: string,
    field: "likesCount" | "clonesCount",
    delta: number,
  ): Promise<PublicReadingList | null>;
}

/** Picks the first free slug for `base` (`base`, `base-2`, …). */
export async function uniqueSlug(
  base: string,
  store: ReadingListStore,
): Promise<string> {
  let candidate = base;
  let suffix = 2;
  while (await store.slugExists(candidate)) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
    if (suffix > 1000) {
      throw new ApiError("CONFLICT", "Could not find a free slug for this title");
    }
  }
  return candidate;
}

/** Creates a list for `owner`, deriving a unique slug from the title. */
export async function createList(
  owner: { id: string; username: string },
  input: CreateListInput,
  store: ReadingListStore = mongoReadingListStore,
): Promise<PublicReadingList> {
  const title = input.title.trim();
  if (title === "") throw new ApiError("BAD_REQUEST", "List title is required");
  const slug = await uniqueSlug(input.slug ?? slugifyTitle(title), store);
  return store.insert({
    ownerId: owner.id,
    ownerUsername: owner.username,
    title,
    slug,
    description: input.description,
    visibility: input.visibility,
    ranked: input.ranked,
    tags: normalizeTags(input.tags),
    entries: [],
  });
}

/**
 * Loads a list by slug. Private lists 404 for non-owners (existence
 * is not leaked); the owner always passes.
 */
export async function getListBySlug(
  slug: string,
  viewerId?: string | null,
  store: ReadingListStore = mongoReadingListStore,
): Promise<PublicReadingList> {
  const list = await store.findBySlug(slug);
  if (list === null) throw new ApiError("NOT_FOUND", "List not found");
  if (list.visibility === "private" && list.ownerId !== viewerId) {
    throw new ApiError("NOT_FOUND", "List not found");
  }
  return list;
}

/** Loads a list the caller owns, or throws 404/403. */
async function getOwnedList(
  ownerId: string,
  slug: string,
  store: ReadingListStore,
): Promise<PublicReadingList> {
  const list = await store.findBySlug(slug);
  if (list === null) throw new ApiError("NOT_FOUND", "List not found");
  if (list.ownerId !== ownerId) throw new ApiError("FORBIDDEN", "Not your list");
  return list;
}

/** Renames/redescribes a list the caller owns (slug never changes). */
export async function updateList(
  ownerId: string,
  slug: string,
  input: UpdateListInput,
  store: ReadingListStore = mongoReadingListStore,
): Promise<PublicReadingList> {
  await getOwnedList(ownerId, slug, store);
  const bySlug = await store.findBySlug(slug);
  const patch: Partial<NewReadingList> = {};
  if (input.title !== undefined) patch.title = input.title.trim();
  if (input.description !== undefined) patch.description = input.description;
  if (input.visibility !== undefined) patch.visibility = input.visibility;
  if (input.ranked !== undefined) patch.ranked = input.ranked;
  if (input.tags !== undefined) patch.tags = normalizeTags(input.tags);
  const updated = await store.update(bySlug?.id ?? slug, patch);
  if (updated === null) throw new ApiError("NOT_FOUND", "List not found");
  return updated;
}

/** Deletes a list the caller owns. */
export async function deleteList(
  ownerId: string,
  slug: string,
  store: ReadingListStore = mongoReadingListStore,
): Promise<void> {
  const list = await getOwnedList(ownerId, slug, store);
  await store.remove(list.id);
}

/** Converts a validated entry input into the stored snapshot. */
export function toListEntry(input: ListEntryInput): PublicListEntry {
  return {
    workId: input.workId,
    title: input.title,
    authors: [...input.authors],
    coverId: input.coverId,
    coverImageUrl: input.coverImageUrl,
    firstPublishYear: input.firstPublishYear,
    note: input.note,
    addedAt: new Date().toISOString(),
  };
}

/** Appends a book to the end of a list the caller owns. */
export async function addEntry(
  ownerId: string,
  slug: string,
  input: ListEntryInput,
  store: ReadingListStore = mongoReadingListStore,
): Promise<PublicReadingList> {
  const list = await getOwnedList(ownerId, slug, store);
  if (list.entries.some((e) => e.workId === input.workId)) {
    throw new ApiError("CONFLICT", "That book is already on this list", {
      workId: input.workId,
    });
  }
  if (list.entries.length >= MAX_LIST_ENTRIES) {
    throw new ApiError("BAD_REQUEST", `A list holds at most ${MAX_LIST_ENTRIES} books`);
  }
  const updated = await store.update(list.id, {
    entries: [...list.entries, toListEntry(input)],
  });
  if (updated === null) throw new ApiError("NOT_FOUND", "List not found");
  return updated;
}

/** Removes one book from a list the caller owns. */
export async function removeEntry(
  ownerId: string,
  slug: string,
  workId: string,
  store: ReadingListStore = mongoReadingListStore,
): Promise<PublicReadingList> {
  const list = await getOwnedList(ownerId, slug, store);
  if (!list.entries.some((e) => e.workId === workId)) {
    throw new ApiError("NOT_FOUND", "That book is not on this list");
  }
  const updated = await store.update(list.id, {
    entries: list.entries.filter((e) => e.workId !== workId),
  });
  if (updated === null) throw new ApiError("NOT_FOUND", "List not found");
  return updated;
}

/**
 * Rewrites a list's order from a full permutation of its workIds.
 * Partial orders are rejected: silently dropping entries would
 * destroy a member's curation.
 */
export async function reorderEntries(
  ownerId: string,
  slug: string,
  workIds: readonly string[],
  store: ReadingListStore = mongoReadingListStore,
): Promise<PublicReadingList> {
  const list = await getOwnedList(ownerId, slug, store);
  const current = list.entries.map((e) => e.workId);
  const isPermutation =
    workIds.length === current.length &&
    new Set(workIds).size === workIds.length &&
    workIds.every((id) => current.includes(id));
  if (!isPermutation) {
    throw new ApiError(
      "BAD_REQUEST",
      "Reorder must list every book on the list exactly once",
    );
  }
  const byWorkId = new Map(list.entries.map((e) => [e.workId, e]));
  const updated = await store.update(list.id, {
    entries: workIds.map((id) => byWorkId.get(id) as PublicListEntry),
  });
  if (updated === null) throw new ApiError("NOT_FOUND", "List not found");
  return updated;
}

/** Updates the editorial note on one entry. */
export async function updateEntryNote(
  ownerId: string,
  slug: string,
  workId: string,
  note: string,
  store: ReadingListStore = mongoReadingListStore,
): Promise<PublicReadingList> {
  const list = await getOwnedList(ownerId, slug, store);
  if (!list.entries.some((e) => e.workId === workId)) {
    throw new ApiError("NOT_FOUND", "That book is not on this list");
  }
  const updated = await store.update(list.id, {
    entries: list.entries.map((e) => (e.workId === workId ? { ...e, note } : e)),
  });
  if (updated === null) throw new ApiError("NOT_FOUND", "List not found");
  return updated;
}

/**
 * Completion percentage for a reader: the share of the list's works
 * present in `readWorkIds` (0–100, one decimal when partial).
 */
export function listCompletion(
  list: Pick<PublicReadingList, "entries">,
  readWorkIds: ReadonlySet<string> | readonly string[],
): { read: number; total: number; percent: number } {
  const readSet = readWorkIds instanceof Set ? readWorkIds : new Set(readWorkIds);
  const total = list.entries.length;
  const read = list.entries.filter((e) => readSet.has(e.workId)).length;
  const percent = total === 0 ? 0 : Math.round((read / total) * 1000) / 10;
  return { read, total, percent };
}

/** Options for cloning a list into the cloner's library (PR #056). */
export interface CloneListOptions {
  title?: string;
  visibility?: "public" | "private";
}

/**
 * Clones a list: deep-copies entries (notes included), records the
 * source lineage, and bumps the source's clone counter. Private
 * sources are clonable only by their owner; public sources by
 * anyone signed in. The clone gets a fresh de-collided slug.
 */
export async function cloneList(
  user: { id: string; username: string },
  sourceSlug: string,
  options: CloneListOptions = {},
  store: ReadingListStore = mongoReadingListStore,
): Promise<PublicReadingList> {
  const source = await store.findBySlug(sourceSlug);
  if (source === null) throw new ApiError("NOT_FOUND", "List not found");
  if (source.visibility === "private" && source.ownerId !== user.id) {
    throw new ApiError("NOT_FOUND", "List not found");
  }

  const title = (options.title?.trim() || `Clone of ${source.title}`).slice(0, 200);
  const slug = await uniqueSlug(slugifyTitle(title), store);
  const clone = await store.insert({
    ownerId: user.id,
    ownerUsername: user.username,
    title,
    slug,
    description: source.description,
    visibility: options.visibility ?? source.visibility,
    ranked: source.ranked,
    tags: [...source.tags],
    entries: source.entries.map((e) => ({
      ...e,
      authors: [...e.authors],
      addedAt: new Date().toISOString(),
    })),
    sourceListId: source.id,
  });
  await store.adjustCounter(source.id, "clonesCount", 1);
  return clone;
}

/** Public lists ranked by likes (browse page, PR #052). */
export async function listPublicLists(
  limit = 50,
  store: ReadingListStore = mongoReadingListStore,
): Promise<PublicReadingList[]> {
  const lists = await store.listPublic(limit);
  return [...lists].sort((a, b) => b.likesCount - a.likesCount);
}

// ── Stores ────────────────────────────────────────────────────────

let sequence = 0;

/** Deterministic in-memory store for tests. */
export function createInMemoryReadingListStore(
  seed: PublicReadingList[] = [],
): ReadingListStore {
  const rows = new Map<string, PublicReadingList>(seed.map((l) => [l.id, l]));
  const bySlug = (slug: string) =>
    [...rows.values()].find((l) => l.slug === slug) ?? null;
  return {
    async insert(record) {
      sequence += 1;
      const now = new Date().toISOString();
      const id = `list-${sequence.toString(36)}`;
      const list: PublicReadingList = {
        id,
        ownerId: record.ownerId,
        ownerUsername: record.ownerUsername,
        title: record.title,
        slug: record.slug,
        description: record.description,
        visibility: record.visibility,
        entries: record.entries.map((e) => ({ ...e, authors: [...e.authors] })),
        tags: [...record.tags],
        likesCount: 0,
        clonesCount: 0,
        sourceListId: record.sourceListId ?? null,
        ranked: record.ranked,
        entryCount: record.entries.length,
        listUrl: `/list/${record.slug}`,
        profileUrl: `/${record.ownerUsername}`,
        createdAt: now,
        updatedAt: now,
      };
      rows.set(id, list);
      return list;
    },
    async findById(listId) {
      return rows.get(listId) ?? null;
    },
    async findBySlug(slug) {
      return bySlug(slug);
    },
    async slugExists(slug) {
      return bySlug(slug) !== null;
    },
    async listByOwner(ownerId, limit) {
      return [...rows.values()]
        .filter((l) => l.ownerId === ownerId)
        .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
        .slice(0, limit);
    },
    async listPublic(limit) {
      return [...rows.values()]
        .filter((l) => l.visibility === "public")
        .sort((a, b) => b.likesCount - a.likesCount)
        .slice(0, limit);
    },
    async update(listId, patch) {
      const existing = rows.get(listId);
      if (existing === undefined) return null;
      const updated: PublicReadingList = {
        ...existing,
        ...(patch.title !== undefined ? { title: patch.title } : {}),
        ...(patch.slug !== undefined ? { slug: patch.slug } : {}),
        ...(patch.description !== undefined ? { description: patch.description } : {}),
        ...(patch.visibility !== undefined ? { visibility: patch.visibility } : {}),
        ...(patch.ranked !== undefined ? { ranked: patch.ranked } : {}),
        ...(patch.tags !== undefined ? { tags: [...patch.tags] } : {}),
        ...(patch.entries !== undefined
          ? { entries: patch.entries.map((e) => ({ ...e, authors: [...e.authors] })) }
          : {}),
        updatedAt: new Date().toISOString(),
      };
      updated.entryCount = updated.entries.length;
      updated.listUrl = `/list/${updated.slug}`;
      rows.set(listId, updated);
      return updated;
    },
    async remove(listId) {
      return rows.delete(listId);
    },
    async adjustCounter(listId, field, delta) {
      const existing = rows.get(listId);
      if (existing === undefined) return null;
      const updated = { ...existing, [field]: Math.max(0, existing[field] + delta) };
      rows.set(listId, updated);
      return updated;
    },
  };
}

/** Mongoose-backed store used by API routes and server pages. */
export const mongoReadingListStore: ReadingListStore = {
  async insert(record) {
    await connectDatabase();
    const doc = await ReadingList.create(record);
    return toPublicReadingList(doc);
  },
  async findById(listId) {
    await connectDatabase();
    const doc = await ReadingList.findById(listId).catch(() => null);
    return doc ? toPublicReadingList(doc) : null;
  },
  async findBySlug(slug) {
    await connectDatabase();
    const doc = await ReadingList.findOne({ slug });
    return doc ? toPublicReadingList(doc) : null;
  },
  async slugExists(slug) {
    await connectDatabase();
    return (await ReadingList.exists({ slug })) !== null;
  },
  async listByOwner(ownerId, limit) {
    await connectDatabase();
    const docs = await ReadingList.find({ ownerId }).sort({ updatedAt: -1 }).limit(limit);
    return docs.map(toPublicReadingList);
  },
  async listPublic(limit) {
    await connectDatabase();
    const docs = await ReadingList.find({ visibility: "public" })
      .sort({ likesCount: -1, updatedAt: -1 })
      .limit(limit);
    return docs.map(toPublicReadingList);
  },
  async update(listId, patch) {
    await connectDatabase();
    const doc = await ReadingList.findByIdAndUpdate(listId, patch, { new: true });
    return doc ? toPublicReadingList(doc) : null;
  },
  async remove(listId) {
    await connectDatabase();
    const result = await ReadingList.findByIdAndDelete(listId);
    return result !== null;
  },
  async adjustCounter(listId, field, delta) {
    await connectDatabase();
    const doc = await ReadingList.findByIdAndUpdate(
      listId,
      { $inc: { [field]: delta } },
      { new: true },
    );
    return doc ? toPublicReadingList(doc) : null;
  },
};
