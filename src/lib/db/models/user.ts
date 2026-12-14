import { Schema, model, models } from "mongoose";
import type { InferSchemaType, Model, Types } from "mongoose";

/**
 * Authentication-core user record.
 *
 * Scoped to what credential sign-in needs today (identity + password).
 * Profile fields, virtuals, middleware hooks, and query indexes are layered
 * on in PR #014.
 */
const userSchema = new Schema(
  {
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
    name: {
      type: String,
      trim: true,
      default: "",
      maxlength: 80,
    },
    image: {
      type: String,
      default: null,
    },
    emailVerified: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    strict: true,
  },
);

/** Shape of a hydrated user document. */
export type UserDocument = InferSchemaType<typeof userSchema> & {
  _id: Types.ObjectId;
};

const UserModel: Model<UserDocument> =
  (models.User as Model<UserDocument> | undefined) ??
  model<UserDocument>("User", userSchema);

export { UserModel as User };
