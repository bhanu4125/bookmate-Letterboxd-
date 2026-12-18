import { z } from "zod";

import { tagsSchema } from "./common";

/** `POST /api/reviews` body — a review attached to a diary log. */
export const createReviewSchema = z.object({
  logId: z.string().min(1).max(64),
  body: z.string().trim().min(1, "Review text is required").max(20000),
  containsSpoiler: z.boolean().default(false),
  tags: tagsSchema.default([]),
});

export type CreateReviewInput = z.infer<typeof createReviewSchema>;

/** `PATCH /api/reviews/[id]` body. */
export const updateReviewSchema = z
  .object({
    body: z.string().trim().min(1).max(20000).optional(),
    containsSpoiler: z.boolean().optional(),
    tags: tagsSchema.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Nothing to update",
  });

export type UpdateReviewInput = z.infer<typeof updateReviewSchema>;

/** `GET /api/reviews` query. */
export const reviewListQuerySchema = z.object({
  workId: z
    .string()
    .regex(/^OL\d+W$/, "Must be an Open Library work id")
    .optional(),
  username: z.string().min(3).max(24).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.string().max(64).optional(),
});

export type ReviewListQuery = z.infer<typeof reviewListQuerySchema>;

/** `POST /api/reviews/[id]/comments` body. */
export const createCommentSchema = z.object({
  body: z.string().trim().min(1, "Comment text is required").max(2000),
  parentId: z.string().min(1).max(64).nullable().default(null),
});

export type CreateCommentInput = z.infer<typeof createCommentSchema>;

/** `PATCH /api/reviews/[id]/comments/[commentId]` body. */
export const updateCommentSchema = z.object({
  body: z.string().trim().min(1, "Comment text is required").max(2000),
});

export type UpdateCommentInput = z.infer<typeof updateCommentSchema>;
