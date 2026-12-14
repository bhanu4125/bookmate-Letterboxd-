import type { DefaultSession } from "next-auth";

/**
 * NextAuth v5 type augmentation.
 *
 * Enriches the default session/JWT shapes with Bookmate-specific identity
 * fields so every `auth()` call and session callback is strongly typed.
 */
declare module "next-auth" {
  interface Session {
    user: {
      /** Surrogate user id (Mongo ObjectId string). */
      id: string;
      /** Unique public handle, e.g. `bhanu4125`. */
      username: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
  }

  interface User {
    /** Unique public handle, required for every persisted identity. */
    username: string;
    name?: string | null;
    email?: string | null;
    image?: string | null;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    /** Mirrors `User.id` onto the token so it survives refreshes. */
    id?: string;
    /** Mirrors `User.username` onto the token. */
    username?: string;
  }
}

/** Re-exported for convenience so consumers need only one import. */
export type { DefaultSession };
