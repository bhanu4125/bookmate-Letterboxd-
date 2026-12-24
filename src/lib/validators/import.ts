import { z } from "zod";

import { isoDateSchema, ratingSchema, tagsSchema } from "./common";

export const importRowSchema = z.object({
  rowNumber: z.number().int().positive(),
  source: z.enum(["goodreads", "storygraph", "custom"]).default("custom"),
  title: z.string().trim().min(1).max(500),
  authors: z.array(z.string().trim().min(1).max(200)).max(20).default([]),
  isbn13: z.string().trim().max(20).nullable().default(null),
  isbn10: z.string().trim().max(20).nullable().default(null),
  rating: ratingSchema.nullable().default(null),
  readDate: isoDateSchema.nullable().default(null),
  shelf: z.enum(["read", "to-read", "currently-reading"]).default("read"),
  tags: tagsSchema.default([]),
  review: z.string().trim().max(20000).default(""),
  containsSpoiler: z.boolean().default(false),
  isRewatch: z.boolean().default(false),
});

export const importRequestSchema = z.object({
  mode: z.enum(["dry-run", "commit"]),
  rows: z.array(importRowSchema).min(1).max(2000),
});

export type ImportRequestInput = z.infer<typeof importRequestSchema>;
