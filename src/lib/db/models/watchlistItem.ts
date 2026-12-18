import { Schema, model, models } from "mongoose";
import type { InferSchemaType, Model, Types } from "mongoose";

/**
 * WatchlistItem — one book on a member's Want-to-Read (TBR) shelf.
 *
 * Mirrors Letterboxd's Watchlist: unique per `(userId, workId)` so toggles
 * are idempotent, snapshotting core book metadata for join-free shelf rendering.
 */
const watchlistItemSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Reader is required"],
      index: true,
    },
    username: {
      type: String,
      required: [true, "Username is required"],
      trim: true,
      lowercase: true,
      maxlength: 24,
    },
    workId: {
      type: String,
      required: [true, "Work id is required"],
      trim: true,
      match: [/^OL\d+W$/, "Must be an Open Library work id like OL27482W"],
    },

    // ── Book snapshot ─────────────────────────────────────────────
    title: {
      type: String,
      required: [true, "Title is required"],
      trim: true,
      maxlength: 500,
    },
    authors: { type: [String], default: [] },
    coverId: { type: Number, default: null, min: 0 },
    coverImageUrl: { type: String, default: null },
    firstPublishYear: { type: Number, default: null, min: 1000, max: 9999 },

    // ── Shelf metadata ────────────────────────────────────────────
    priority: {
      type: String,
      enum: { values: ["high", "normal"], message: "Unknown priority" },
      default: "normal",
    },
    note: { type: String, trim: true, default: "", maxlength: 280 },
    addedAt: { type: Date, default: Date.now },
  },
  { timestamps: true, strict: true },
);

watchlistItemSchema.pre("validate", function (this: WatchlistItemDocument) {
  this.title = this.title.trim();
  this.workId = this.workId.trim();
  this.username = this.username.trim().toLowerCase();
  this.note = (this.note ?? "").trim();
  if (Array.isArray(this.authors)) {
    const seen = new Set<string>();
    const deduped: string[] = [];
    for (const author of this.authors) {
      if (typeof author !== "string") continue;
      const trimmed = author.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        deduped.push(trimmed);
      }
    }
    this.authors = deduped;
  }
});

watchlistItemSchema.index({ userId: 1, workId: 1 }, { unique: true });
watchlistItemSchema.index({ userId: 1, addedAt: -1 });

export type WatchlistItemDocument = InferSchemaType<typeof watchlistItemSchema> & {
  _id: Types.ObjectId;
};

/** Client-safe Want-to-Read shelf item. */
export interface PublicWatchlistItem {
  id: string;
  userId: string;
  username: string;
  workId: string;
  title: string;
  authors: string[];
  coverId: number | null;
  coverImageUrl: string | null;
  firstPublishYear: number | null;
  priority: "high" | "normal";
  note: string;
  addedAt: string;
}

/** Projects a WatchlistItem document onto its public shape. */
export function toPublicWatchlistItem(
  doc: WatchlistItemDocument,
): PublicWatchlistItem {
  return {
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    username: doc.username,
    workId: doc.workId,
    title: doc.title,
    authors: [...doc.authors],
    coverId: doc.coverId ?? null,
    coverImageUrl: doc.coverImageUrl ?? null,
    firstPublishYear: doc.firstPublishYear ?? null,
    priority: doc.priority === "high" ? "high" : "normal",
    note: doc.note ?? "",
    addedAt: (doc.addedAt ?? doc.createdAt ?? new Date()).toISOString(),
  };
}

const WatchlistItemModel: Model<WatchlistItemDocument> =
  (models.WatchlistItem as Model<WatchlistItemDocument> | undefined) ??
  model<WatchlistItemDocument>(
    "WatchlistItem",
    watchlistItemSchema as unknown as Schema<WatchlistItemDocument>,
  );

export { WatchlistItemModel as WatchlistItem, watchlistItemSchema };
