import { z } from "zod";

import { workIdSchema } from "./common";
import { bookSnapshotSchema } from "./logs";

/** Priority options for Want-to-Read shelf entries. */
export const watchlistPrioritySchema = z.enum(["high", "normal"]);

/** `POST /api/watchlist` body. */
export const watchlistAddSchema = z.object({
  book: bookSnapshotSchema,
  priority: watchlistPrioritySchema.default("normal"),
  note: z.string().trim().max(280).default(""),
});

export type WatchlistAddInput = z.infer<typeof watchlistAddSchema>;

/** `POST /api/watchlist/toggle` body. */
export const watchlistToggleSchema = z.object({
  book: bookSnapshotSchema,
});

export type WatchlistToggleInput = z.infer<typeof watchlistToggleSchema>;

/** `DELETE /api/watchlist` query or JSON body. */
export const watchlistRemoveSchema = z.object({
  workId: workIdSchema,
});

/** `GET /api/watchlist` query parameters. */
export const watchlistQuerySchema = z.object({
  sort: z.enum(["added", "title", "year-desc", "priority"]).default("added"),
  q: z.string().trim().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

export type WatchlistQuery = z.infer<typeof watchlistQuerySchema>;
