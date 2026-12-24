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
