import { z } from "zod";

export const upsertChallengeSchema = z.object({
  year: z.coerce.number().int().min(1900).max(2100),
  targetBooks: z.coerce.number().int().min(1).max(1000),
  targetPages: z.coerce
    .number()
    .int()
    .min(1)
    .max(500000)
    .nullable()
    .optional()
    .default(null),
});

export type UpsertChallengeInput = z.infer<typeof upsertChallengeSchema>;

export const updateBingoSquareSchema = z.object({
  year: z.coerce.number().int().min(1900).max(2100),
  index: z.coerce.number().int().min(0).max(24),
  prompt: z.string().trim().min(1).max(120).optional(),
  workId: z
    .string()
    .trim()
    .regex(/^OL\d+W$/)
    .nullable()
    .optional(),
  title: z.string().trim().max(300).nullable().optional(),
  coverId: z.number().int().nonnegative().nullable().optional(),
});

export type UpdateBingoSquareInput = z.infer<typeof updateBingoSquareSchema>;
