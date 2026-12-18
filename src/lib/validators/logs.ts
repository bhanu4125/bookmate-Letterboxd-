import { z } from "zod";

import { isoDateSchema, ratingSchema, tagsSchema, workIdSchema } from "./common";

/**
 * Reading-log payloads.
 *
 * `readDate` is an ISO calendar day (`yyyy-mm-dd`) — the diary is a
 * day-granular surface, and accepting datetimes would make duplicate
 * detection timezone-fragile. The service stores it at UTC noon so the
 * calendar day never shifts west of Greenwich.
 */

/** Snapshot of the book being logged, copied from the catalog record. */
export const bookSnapshotSchema = z.object({
  workId: workIdSchema,
  title: z.string().trim().min(1).max(500),
  authors: z.array(z.string().trim().min(1).max(200)).max(20).default([]),
  coverId: z.number().int().positive().nullable().default(null),
  coverImageUrl: z.string().url().nullable().default(null),
  firstPublishYear: z.number().int().min(1000).max(9999).nullable().default(null),
});

export type BookSnapshotInput = z.infer<typeof bookSnapshotSchema>;

/** `POST /api/logs` body (PR #042 wires the route; the modal is #041). */
export const createLogSchema = z.object({
  book: bookSnapshotSchema,
  readDate: isoDateSchema,
  isRewatch: z.boolean().default(false),
  rating: ratingSchema.nullable().default(null),
  liked: z.boolean().default(false),
  tags: tagsSchema.default([]),
  /** Optional review text attached at log time (creates a Review, #043). */
  review: z.string().trim().max(20000).default(""),
  containsSpoiler: z.boolean().default(false),
});

export type CreateLogInput = z.infer<typeof createLogSchema>;

/** `PATCH /api/logs/[id]` body — every field optional, at least one present. */
export const updateLogSchema = z
  .object({
    readDate: isoDateSchema.optional(),
    isRewatch: z.boolean().optional(),
    rating: ratingSchema.nullable().optional(),
    liked: z.boolean().optional(),
    tags: tagsSchema.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Nothing to update",
  });

export type UpdateLogInput = z.infer<typeof updateLogSchema>;

/** `GET /api/logs` query — diary pagination and filtering. */
export const logListQuerySchema = z.object({
  year: z.coerce.number().int().min(1000).max(9999).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
  workId: workIdSchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.string().max(64).optional(),
});

export type LogListQuery = z.infer<typeof logListQuerySchema>;
