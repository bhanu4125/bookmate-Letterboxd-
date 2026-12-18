import { Schema, model, models } from "mongoose";
import type { InferSchemaType, Model, Types } from "mongoose";

/**
 * One ordered entry in a ReadingList.
 *
 * Entries snapshot the book (title/authors/cover) like logs do, carry
 * an optional editorial `note` (the annotated-view text from PR #054),
 * and keep insertion order as the canonical ranking — reordering is a
 * service operation that rewrites the array, never a sort key, so the
 * rendered order is always exactly the stored order.
 */
const listEntrySchema = new Schema(
  {
    workId: {
      type: String,
      required: [true, "Work id is required"],
      trim: true,
      match: [/^OL\d+W$/, "Must be an Open Library work id like OL27482W"],
    },
    title: { type: String, required: [true, "Title is required"], trim: true, maxlength: 500 },
    authors: { type: [String], default: [] },
    coverId: { type: Number, default: null, min: 0 },
    coverImageUrl: { type: String, default: null },
    firstPublishYear: { type: Number, default: null, min: 1000, max: 9999 },
    /** Editorial annotation shown in the annotated view (PR #054). */
    note: { type: String, trim: true, default: "", maxlength: 2000 },
    addedAt: { type: Date, default: () => new Date() },
  },
  { _id: false, strict: true },
);

/**
 * ReadingList — a member's curated, ordered shelf.
 *
 * Public by default (Letterboxd lists are the social graph's
 * connective tissue); `visibility: "private"` hides a list from
 * everyone but its owner at the service layer. Slugs are globally
 * unique (the service suffixes collisions) so `/list/[slug]` never
 * needs an owner segment. `sourceListId` records clone lineage
 * (PR #056) without copying identity.
 */
const readingListSchema = new Schema(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Owner is required"],
      index: true,
    },
    ownerUsername: {
      type: String,
      required: [true, "Owner username is required"],
      trim: true,
      lowercase: true,
      maxlength: 24,
    },
    title: {
      type: String,
      required: [true, "List title is required"],
      trim: true,
      minlength: [1, "List title is required"],
      maxlength: 200,
    },
    slug: {
      type: String,
      required: [true, "Slug is required"],
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 80,
      match: [/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be kebab-case"],
    },
    description: { type: String, trim: true, default: "", maxlength: 2000 },
    visibility: {
      type: String,
      enum: { values: ["public", "private"], message: "Unknown visibility" },
      default: "public",
    },
    entries: {
      type: [listEntrySchema],
      default: [],
      validate: {
        validator: (values: unknown[]) => values.length <= 1000,
        message: "A list holds at most 1,000 books",
      },
    },
    tags: { type: [String], default: [] },
    likesCount: { type: Number, default: 0, min: 0 },
    clonesCount: { type: Number, default: 0, min: 0 },
    /** Set when this list was cloned from another (PR #056). */
    sourceListId: { type: Schema.Types.ObjectId, ref: "ReadingList", default: null },
    /** Ranked lists show 1..N badges in the UI (PR #055). */
    ranked: { type: Boolean, default: true },
  },
  { timestamps: true, strict: true },
);

readingListSchema.pre("validate", function (this: ReadingListDocument) {
  this.title = this.title.trim();
  this.slug = this.slug.trim().toLowerCase();
  this.ownerUsername = this.ownerUsername.trim().toLowerCase();
  this.tags = dedupeStrings(this.tags as unknown as string[]);
  // Duplicate works inside one list are a service-level conflict, but
  // defensively keep the first occurrence if a document is hand-built.
  const seen = new Set<string>();
  this.entries = (this.entries as unknown as { workId: string }[]).filter((entry) => {
    if (seen.has(entry.workId)) return false;
    seen.add(entry.workId);
    return true;
  }) as typeof this.entries;
});

/** Trimmed, case-insensitive de-duplication preserving first-seen order. */
function dedupeStrings(values: readonly unknown[]): string[] {
  if (!Array.isArray(values)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    if (typeof value !== "string") continue;
    const trimmed = value.trim();
    if (trimmed === "") continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }
  return result;
}

// ── Virtuals ──────────────────────────────────────────────────────
readingListSchema.virtual("listUrl").get(function () {
  return `/list/${this.slug}`;
});
readingListSchema.virtual("profileUrl").get(function () {
  return `/${this.ownerUsername}`;
});
readingListSchema.virtual("entryCount").get(function () {
  return this.entries.length;
});

// ── Indexes ───────────────────────────────────────────────────────
/** Profile lists page. */
readingListSchema.index({ ownerId: 1, updatedAt: -1 });
/** Public browse ordering. */
readingListSchema.index({ visibility: 1, likesCount: -1, updatedAt: -1 });
/** Tag pages. */
readingListSchema.index({ tags: 1, updatedAt: -1 });

// ── Types ─────────────────────────────────────────────────────────
interface ReadingListVirtuals {
  readonly listUrl: string;
  readonly profileUrl: string;
  readonly entryCount: number;
}

/** Hydrated reading-list document. */
export type ReadingListDocument = InferSchemaType<typeof readingListSchema> & {
  _id: Types.ObjectId;
} & ReadingListVirtuals;

/** One ordered entry in the public shape (rank is positional). */
export interface PublicListEntry {
  workId: string;
  title: string;
  authors: string[];
  coverId: number | null;
  coverImageUrl: string | null;
  firstPublishYear: number | null;
  note: string;
  addedAt: string;
}

/** Client-safe list record. */
export interface PublicReadingList {
  id: string;
  ownerId: string;
  ownerUsername: string;
  title: string;
  slug: string;
  description: string;
  visibility: "public" | "private";
  entries: PublicListEntry[];
  tags: string[];
  likesCount: number;
  clonesCount: number;
  sourceListId: string | null;
  ranked: boolean;
  entryCount: number;
  listUrl: string;
  profileUrl: string;
  createdAt: string;
  updatedAt: string;
}

/** Projects a document onto its public shape. */
export function toPublicReadingList(doc: ReadingListDocument): PublicReadingList {
  return {
    id: doc._id.toString(),
    ownerId: doc.ownerId.toString(),
    ownerUsername: doc.ownerUsername,
    title: doc.title,
    slug: doc.slug,
    description: doc.description ?? "",
    visibility: doc.visibility === "private" ? "private" : "public",
    entries: [...doc.entries].map((entry) => ({
      workId: entry.workId,
      title: entry.title,
      authors: [...entry.authors],
      coverId: entry.coverId ?? null,
      coverImageUrl: entry.coverImageUrl ?? null,
      firstPublishYear: entry.firstPublishYear ?? null,
      note: entry.note ?? "",
      addedAt: (entry.addedAt ?? new Date()).toISOString(),
    })),
    tags: [...doc.tags],
    likesCount: doc.likesCount,
    clonesCount: doc.clonesCount,
    sourceListId: doc.sourceListId ? doc.sourceListId.toString() : null,
    ranked: doc.ranked,
    entryCount: doc.entryCount,
    listUrl: doc.listUrl,
    profileUrl: doc.profileUrl,
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
    updatedAt: (doc.updatedAt ?? doc.createdAt ?? new Date()).toISOString(),
  };
}

const ReadingListModel: Model<ReadingListDocument> =
  (models.ReadingList as Model<ReadingListDocument> | undefined) ??
  model<ReadingListDocument>(
    "ReadingList",
    readingListSchema as unknown as Schema<ReadingListDocument>,
  );

export { ReadingListModel as ReadingList, readingListSchema };
