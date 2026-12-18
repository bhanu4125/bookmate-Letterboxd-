import { z } from "zod";

import { bookSnapshotSchema } from "./logs";
import { slugSchema, tagsSchema } from "./common";

/** `POST /api/lists` body. */
export const createListSchema = z.object({
  title: z.string().trim().min(1, "List title is required").max(200),
  /** Optional explicit slug; derived from the title when omitted. */
  slug: slugSchema.optional(),
  description: z.string().trim().max(2000).default(""),
  visibility: z.enum(["public", "private"]).default("public"),
  ranked: z.boolean().default(true),
  tags: tagsSchema.default([]),
});

export type CreateListInput = z.infer<typeof createListSchema>;

/** `PATCH /api/lists/[slug]` body. */
export const updateListSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(2000).optional(),
    visibility: z.enum(["public", "private"]).optional(),
    ranked: z.boolean().optional(),
    tags: tagsSchema.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Nothing to update",
  });

export type UpdateListInput = z.infer<typeof updateListSchema>;

/** One entry to append: a book snapshot plus an optional note. */
export const listEntryInputSchema = bookSnapshotSchema.extend({
  note: z.string().trim().max(2000).default(""),
});

export type ListEntryInput = z.infer<typeof listEntryInputSchema>;

/** `POST /api/lists/[slug]/entries` body. */
export const addEntrySchema = z.object({
  entry: listEntryInputSchema,
});

export type AddEntryInput = z.infer<typeof addEntrySchema>;

/** `PUT /api/lists/[slug]/entries/order` body — full new ordering. */
export const reorderEntriesSchema = z.object({
  workIds: z.array(z.string().regex(/^OL\d+W$/)).min(1).max(1000),
});

export type ReorderEntriesInput = z.infer<typeof reorderEntriesSchema>;

/** `PATCH /api/lists/[slug]/entries/[workId]` body (note editing). */
export const updateEntrySchema = z.object({
  note: z.string().trim().max(2000),
});

export type UpdateEntryInput = z.infer<typeof updateEntrySchema>;

/** `POST /api/lists/[slug]/clone` body (all optional). */
export const cloneListSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  visibility: z.enum(["public", "private"]).optional(),
});

export type CloneListInput = z.infer<typeof cloneListSchema>;
