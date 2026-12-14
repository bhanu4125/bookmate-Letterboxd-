import { z } from "zod";

import { usernameSchema } from "./common";

/**
 * Authentication and onboarding form schemas.
 *
 * Server-side rules mirror the Mongoose schema so invalid input is rejected
 * before a database round-trip, and the error envelope carries field keys the
 * register/login forms can bind directly.
 */

/** Minimum password length: 8 characters, capped to bound bcrypt's input. */
export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must be at most 128 characters");

/**
 * Handles that would collide with application routes or reserved
 * namespaces. Kept in lowercase to match `usernameSchema`'s normalisation.
 */
export const RESERVED_USERNAMES: ReadonlySet<string> = new Set([
  "about",
  "admin",
  "api",
  "auth",
  "book",
  "books",
  "challenges",
  "contact",
  "diary",
  "explore",
  "favorites",
  "feed",
  "followers",
  "following",
  "friends",
  "help",
  "home",
  "import",
  "lists",
  "login",
  "logout",
  "me",
  "messages",
  "notifications",
  "onboarding",
  "privacy",
  "profile",
  "register",
  "reviews",
  "search",
  "settings",
  "signin",
  "signup",
  "signout",
  "sitemap",
  "stats",
  "tbr",
  "terms",
  "user",
  "users",
]);

/** Rejects handles reserved for routes and namespaces. */
export const availableUsernameSchema = usernameSchema.refine(
  (value) => !RESERVED_USERNAMES.has(value),
  "That username is reserved",
);

/** Email address with a conventional shape check. */
export const emailSchema = z.email("Enter a valid email address");

/** Display name — optional, trimmed, bounded. */
export const displayNameSchema = z
  .string()
  .trim()
  .max(80, "Display name must be at most 80 characters");

/** `POST /api/auth/register` payload. */
export const registerSchema = z.object({
  email: emailSchema,
  username: availableUsernameSchema,
  password: passwordSchema,
  name: displayNameSchema.optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;

/** `POST /api/auth/login` payload consumed by the credentials provider. */
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required"),
});

export type LoginInput = z.infer<typeof loginSchema>;
