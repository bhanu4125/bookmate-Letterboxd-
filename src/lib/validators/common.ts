import { z } from "zod";

/**
 * Shared primitive schemas reused across every API route and form.
 */

/** Open Library work identifier, e.g. `OL45804W`. */
export const workIdSchema = z
  .string()
  .regex(/^OL\d+W$/, "Must be an Open Library work id like OL45804W");

/** URL-safe list/profile slug. */
export const slugSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Must be a kebab-case slug");

/** Half-star rating between 0.5 and 5.0. */
export const ratingSchema = z
  .number()
  .min(0.5, "Minimum rating is 0.5")
  .max(5, "Maximum rating is 5")
  .multipleOf(0.5, "Ratings must be in half-star increments");

/** Comma-separated tag input, normalized to a trimmed list. */
export const tagsSchema = z
  .array(z.string().trim().min(1).max(32))
  .max(12, "A maximum of 12 tags is allowed");

/** ISO date (yyyy-mm-dd) used for diary entries and read dates. */
export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Must be an ISO date (yyyy-mm-dd)")
  .refine((value) => !Number.isNaN(Date.parse(value)), "Invalid date");

/** Username: 3-24 chars, lowercase letters, numbers, underscores. */
export const usernameSchema = z
  .string()
  .min(3, "Username must be at least 3 characters")
  .max(24, "Username must be at most 24 characters")
  .regex(
    /^[a-z0-9_]+$/,
    "Usernames may only contain lowercase letters, numbers, and underscores",
  );

/** Cursor/offset pagination query shared by list endpoints. */
export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export type Pagination = z.infer<typeof paginationSchema>;

/** Standard `{ page, pageSize, total, totalPages }` envelope fields. */
export const pageMetaSchema = z.object({
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1),
  total: z.number().int().min(0),
  totalPages: z.number().int().min(0),
});

export type PageMeta = z.infer<typeof pageMetaSchema>;
