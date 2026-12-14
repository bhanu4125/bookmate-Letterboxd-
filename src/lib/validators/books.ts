import { z } from "zod";

/**
 * Books API query schemas.
 *
 * Search strings arrive as URL query params, hence the coercions. Year
 * bounds are inclusive and cross-checked so `yearFrom > yearTo` is a 400,
 * not an empty page.
 */

/** `GET /api/books/search` query. */
export const bookSearchQuerySchema = z
  .object({
    q: z.string().trim().min(1, "A search query is required").max(200),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    offset: z.coerce.number().int().min(0).default(0),
    genre: z.string().trim().min(1).max(50).optional(),
    yearFrom: z.coerce.number().int().min(1000).max(9999).optional(),
    yearTo: z.coerce.number().int().min(1000).max(9999).optional(),
  })
  .refine(
    (value) =>
      value.yearFrom === undefined ||
      value.yearTo === undefined ||
      value.yearFrom <= value.yearTo,
    { message: "yearFrom must be before yearTo", path: ["yearTo"] },
  );

export type BookSearchQuery = z.infer<typeof bookSearchQuerySchema>;

/** `GET /api/books/[workId]/editions` query. */
export const editionsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export type EditionsQuery = z.infer<typeof editionsQuerySchema>;
