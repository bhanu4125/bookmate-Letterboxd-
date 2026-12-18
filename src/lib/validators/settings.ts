import { z } from "zod";

import { GENRE_SLUGS, MAX_GENRES } from "@/lib/catalog/genres";
import { MAX_FAVORITE_BOOKS } from "@/lib/catalog/starterShelf";
import { favoriteBookSchema } from "./onboarding";

/**
 * Settings payloads (`/api/settings/*`).
 */

export const settingsGenreSchema = z
  .string()
  .trim()
  .toLowerCase()
  .refine((slug) => GENRE_SLUGS.includes(slug), "Unknown genre");

export const updateProfileSettingsSchema = z.object({
  name: z.string().trim().max(80, "Display name must be at most 80 characters"),
  bio: z.string().trim().max(500, "Bio must be at most 500 characters"),
  favoriteGenres: z
    .array(settingsGenreSchema)
    .max(MAX_GENRES, `Choose at most ${MAX_GENRES} genres`)
    .default([]),
  favoriteBooks: z
    .array(favoriteBookSchema)
    .max(MAX_FAVORITE_BOOKS, `Pin at most ${MAX_FAVORITE_BOOKS} favourite books`)
    .refine(
      (books) => new Set(books.map((b) => b.workId)).size === books.length,
      "Favourite books must be distinct works",
    )
    .default([]),
});

export type UpdateProfileSettingsInput = z.infer<
  typeof updateProfileSettingsSchema
>;

/** `PATCH /api/settings/privacy` body. */
export const updatePrivacySettingsSchema = z
  .object({
    isPrivate: z.boolean().optional(),
    showDiary: z.boolean().optional(),
    showStats: z.boolean().optional(),
    showReviews: z.boolean().optional(),
    showNetwork: z.boolean().optional(),
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: "Provide at least one privacy setting to update",
  });

export type UpdatePrivacySettingsInput = z.infer<
  typeof updatePrivacySettingsSchema
>;
