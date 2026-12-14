import { Schema, model, models } from "mongoose";
import type { InferSchemaType, Model, Types } from "mongoose";

/** Sub-document for one of the four pinned favourite books. */
const favoriteBookSchema = new Schema(
  {
    workId: { type: String, required: true },
    title: { type: String, required: true, trim: true, maxlength: 300 },
    author: { type: String, default: "", trim: true, maxlength: 200 },
    coverId: { type: Number, default: null },
  },
  { _id: false, strict: true },
);

/** Aggregated reading counters maintained by the stats service. */
const userStatsSchema = new Schema(
  {
    booksRead: { type: Number, default: 0, min: 0 },
    pagesRead: { type: Number, default: 0, min: 0 },
    ratingsGiven: { type: Number, default: 0, min: 0 },
    reviewsWritten: { type: Number, default: 0, min: 0 },
    listsCreated: { type: Number, default: 0, min: 0 },
    followers: { type: Number, default: 0, min: 0 },
    following: { type: Number, default: 0, min: 0 },
  },
  { _id: false, strict: true },
);

/** Per-surface visibility switches surfaced on the settings page. */
const userPrivacySchema = new Schema(
  {
    isPrivate: { type: Boolean, default: false },
    showDiary: { type: Boolean, default: true },
    showStats: { type: Boolean, default: true },
    showReviews: { type: Boolean, default: true },
    showNetwork: { type: Boolean, default: true },
  },
  { _id: false, strict: true },
);

/**
 * Bookmate user model.
 *
 * Strict schema with profile fields, aggregated counters, privacy switches,
 * computed virtuals, middleware hooks for normalisation, and the compound
 * indexes the feed, leaderboard, and taste-match queries rely on.
 */
const userSchema = new Schema(
  {
    // ── Identity ────────────────────────────────────────────────
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Enter a valid email address"],
    },
    username: {
      type: String,
      required: [true, "Username is required"],
      unique: true,
      lowercase: true,
      trim: true,
      minlength: [3, "Username must be at least 3 characters"],
      maxlength: [24, "Username must be at most 24 characters"],
      match: [
        /^[a-z0-9_]+$/,
        "Usernames may only contain lowercase letters, numbers, and underscores",
      ],
    },
    passwordHash: {
      type: String,
      required: true,
      /** Never returned by implicit queries — must be explicitly selected. */
      select: false,
    },
    role: {
      type: String,
      enum: { values: ["member", "admin"], message: "Unknown role" },
      default: "member",
    },

    // ── Profile ─────────────────────────────────────────────────
    name: { type: String, trim: true, default: "", maxlength: 80 },
    bio: { type: String, trim: true, default: "", maxlength: 500 },
    image: { type: String, default: null },
    emailVerified: { type: Date, default: null },
    onboardingCompletedAt: { type: Date, default: null },

    // ── Taste ───────────────────────────────────────────────────
    favoriteGenres: {
      type: [String],
      default: [],
      validate: {
        validator: (genres: string[]) => genres.length <= 10,
        message: "Choose at most 10 favourite genres",
      },
    },
    favoriteBooks: {
      type: [favoriteBookSchema],
      default: [],
      validate: {
        validator: (books: unknown[]) => books.length <= 4,
        message: "Pin at most 4 favourite books",
      },
    },

    // ── Visibility & counters ───────────────────────────────────
    privacy: { type: userPrivacySchema, default: () => ({}) },
    stats: { type: userStatsSchema, default: () => ({}) },
  },
  {
    timestamps: true,
    strict: true,
  },
);

// ── Virtuals ──────────────────────────────────────────────────────
userSchema.virtual("profileUrl").get(function () {
  return `/${this.username}`;
});

userSchema.virtual("initials").get(function () {
  const source = this.name.trim() || this.username;
  const parts = source.split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "";
  const second = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return (first + second).toUpperCase() || "?";
});

userSchema.virtual("isOnboarded").get(function () {
  return this.onboardingCompletedAt !== null;
});

// ── Middleware hooks ──────────────────────────────────────────────
userSchema.pre("validate", function (this: UserDocument) {
  this.username = this.username.trim().toLowerCase();
  this.email = this.email.trim().toLowerCase();
  this.name = this.name.trim();
  this.bio = this.bio.trim();
});

userSchema.pre("save", function (this: UserDocument) {
  // Counters are derived — never persist a negative value even if a
  // decremented aggregate underflows. Read through the subdocument API:
  // paths are defined on its prototype, so `Object.keys` would miss them.
  const stats = (
    this as unknown as {
      get(path: string):
        | {
            toObject(): Record<string, unknown>;
            set(path: string, value: number): void;
          }
        | undefined;
    }
  ).get("stats");

  if (stats === undefined) {
    return;
  }

  for (const [key, value] of Object.entries(stats.toObject())) {
    if (typeof value === "number" && value < 0) {
      stats.set(key, 0);
    }
  }
});

userSchema.pre("findOneAndUpdate", function () {
  const update = this.getUpdate() as
    | { email?: unknown; username?: unknown }
    | null
    | undefined;

  if (update && typeof update.email === "string") {
    update.email = update.email.trim().toLowerCase();
  }
  if (update && typeof update.username === "string") {
    update.username = update.username.trim().toLowerCase();
  }
});

// ── Compound indexes ──────────────────────────────────────────────
/** Home feed and diary are newest-first per member. */
userSchema.index({ createdAt: -1 });
/** Leaderboard ordering: most-read members first. */
userSchema.index({ "stats.booksRead": -1, username: 1 });
/** Taste-match lookups by shared genre affinities. */
userSchema.index({ favoriteGenres: 1 });
/** Onboarding funnel — only members who have not finished yet. */
userSchema.index(
  { onboardingCompletedAt: 1 },
  { partialFilterExpression: { onboardingCompletedAt: null } },
);
/** Admin roster scans. */
userSchema.index({ role: 1, createdAt: -1 });

// ── Types ─────────────────────────────────────────────────────────
/** Computed properties declared on the schema but not persisted. */
interface UserVirtuals {
  readonly profileUrl: string;
  readonly initials: string;
  readonly isOnboarded: boolean;
}

/** Shape of a hydrated user document. */
export type UserDocument = InferSchemaType<typeof userSchema> & {
  _id: Types.ObjectId;
} & UserVirtuals;

/** Privacy switches as stored on the document. */
export type UserPrivacy = {
  isPrivate: boolean;
  showDiary: boolean;
  showStats: boolean;
  showReviews: boolean;
  showNetwork: boolean;
};

/** Aggregated counters as stored on the document. */
export type UserStats = {
  booksRead: number;
  pagesRead: number;
  ratingsGiven: number;
  reviewsWritten: number;
  listsCreated: number;
  followers: number;
  following: number;
};

/** One of the four pinned favourites. */
export type FavoriteBook = {
  workId: string;
  title: string;
  author: string;
  coverId: number | null;
};

/** Safe projection handed to clients — never includes `passwordHash`. */
export interface PublicUser {
  id: string;
  username: string;
  name: string | null;
  bio: string;
  image: string | null;
  role: "member" | "admin";
  favoriteGenres: string[];
  favoriteBooks: FavoriteBook[];
  stats: UserStats;
  privacy: UserPrivacy;
  profileUrl: string;
  initials: string;
  isOnboarded: boolean;
  createdAt: Date;
}

/** Copies the stored counters into a plain object with safe defaults. */
function pickStats(raw: Partial<UserStats> | undefined): UserStats {
  return {
    booksRead: raw?.booksRead ?? 0,
    pagesRead: raw?.pagesRead ?? 0,
    ratingsGiven: raw?.ratingsGiven ?? 0,
    reviewsWritten: raw?.reviewsWritten ?? 0,
    listsCreated: raw?.listsCreated ?? 0,
    followers: raw?.followers ?? 0,
    following: raw?.following ?? 0,
  };
}

/** Copies the stored privacy switches into a plain object with defaults. */
function pickPrivacy(raw: Partial<UserPrivacy> | undefined): UserPrivacy {
  return {
    isPrivate: raw?.isPrivate ?? false,
    showDiary: raw?.showDiary ?? true,
    showStats: raw?.showStats ?? true,
    showReviews: raw?.showReviews ?? true,
    showNetwork: raw?.showNetwork ?? true,
  };
}

/** Projects a document onto its public shape, stripping every secret. */
export function toPublicUser(doc: UserDocument): PublicUser {
  return {
    id: doc._id.toString(),
    username: doc.username,
    name: doc.name === "" ? null : doc.name,
    bio: doc.bio,
    image: doc.image ?? null,
    role: doc.role === "admin" ? "admin" : "member",
    favoriteGenres: [...doc.favoriteGenres],
    favoriteBooks: doc.favoriteBooks.map((book) => ({
      workId: book.workId,
      title: book.title,
      author: book.author ?? "",
      coverId: book.coverId ?? null,
    })),
    stats: pickStats(doc.stats),
    privacy: pickPrivacy(doc.privacy),
    profileUrl: doc.profileUrl,
    initials: doc.initials,
    isOnboarded: doc.isOnboarded,
    createdAt: doc.createdAt,
  };
}

const UserModel: Model<UserDocument> =
  (models.User as Model<UserDocument> | undefined) ??
  model<UserDocument>("User", userSchema as unknown as Schema<UserDocument>);

export { UserModel as User, userSchema };
