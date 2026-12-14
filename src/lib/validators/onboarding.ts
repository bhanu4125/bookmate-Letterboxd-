import { z } from "zod";

import { MAX_FAVORITE_BOOKS } from "@/lib/catalog/starterShelf";
import { GENRE_SLUGS, MAX_GENRES } from "@/lib/catalog/genres";
import { workIdSchema } from "./common";
import { availableUsernameSchema, displayNameSchema } from "./auth";

/**
 * Onboarding payloads.
 *
 * Enforces the same limits the User schema does (10 genres, 4 pinned books)
 * so a bad client can never reach the database with an over-sized profile.
 */

/** One of the curated starter-shelf genres. */
export const genreSlugSchema = z
  .string()
  .regex(/^[a-z0-9-]+$/, "Unknown genre")
  .refine((slug) => GENRE_SLUGS.includes(slug), "Unknown genre");

/** A pinned favourite, validated against the Open Library work id shape. */
export const favoriteBookSchema = z.object({
  workId: workIdSchema,
  title: z.string().trim().min(1, "A title is required").max(300),
  author: z.string().trim().max(200).default(""),
  coverId: z.number().int().nonnegative().nullable().default(null),
});

/** `POST /api/onboarding` payload — the whole wizard in one request. */
export const onboardingSchema = z.object({
  username: availableUsernameSchema,
  name: displayNameSchema.optional(),
  favoriteGenres: z
    .array(genreSlugSchema)
    .min(1, "Pick at least one genre")
    .max(MAX_GENRES, `Choose at most ${MAX_GENRES} genres`),
  favoriteBooks: z
    .array(favoriteBookSchema)
    .max(MAX_FAVORITE_BOOKS, `Pin at most ${MAX_FAVORITE_BOOKS} favourite books`),
});

export type OnboardingPayload = z.infer<typeof onboardingSchema>;

/** `GET /api/onboarding/username-available?username=` query. */
export const usernameQuerySchema = z.object({
  username: availableUsernameSchema,
});

export type UsernameQuery = z.infer<typeof usernameQuerySchema>;
