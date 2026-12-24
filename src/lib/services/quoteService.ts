import { z } from "zod";

import { ApiError } from "@/lib/api";
import { isDatabaseConfigured } from "@/lib/db/config";
import { connectDatabase } from "@/lib/db/connection";
import {
  BookQuote,
  toPublicBookQuote,
  type PublicBookQuote,
} from "@/lib/db/models/bookQuote";

export const createQuoteSchema = z.object({
  quoteText: z.string().trim().min(5).max(600),
  pageNumber: z.coerce.number().int().min(1).max(10000).nullable().optional().default(null),
  spoiler: z.boolean().optional().default(false),
});

export type CreateQuoteInput = z.infer<typeof createQuoteSchema>;

export interface QuoteStore {
  listByWork(workId: string, limit?: number): Promise<PublicBookQuote[]>;
  insert(record: {
    userId: string;
    username: string;
    workId: string;
    quoteText: string;
    pageNumber: number | null;
    spoiler: boolean;
  }): Promise<PublicBookQuote>;
  find(quoteId: string): Promise<PublicBookQuote | null>;
  remove(quoteId: string): Promise<boolean>;
}

export function createInMemoryQuoteStore(): QuoteStore {
  const quotes = new Map<string, PublicBookQuote>();
  let seq = 1;

  return {
    async listByWork(workId, limit = 50) {
      return [...quotes.values()]
        .filter((q) => q.workId === workId)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
        .slice(0, limit);
    },
    async insert(record) {
      const id = `q_${seq++}`;
      const item: PublicBookQuote = {
        id,
        userId: record.userId,
        username: record.username.toLowerCase(),
        workId: record.workId,
        quoteText: record.quoteText.trim(),
        pageNumber: record.pageNumber,
        spoiler: record.spoiler,
        likesCount: 0,
        createdAt: new Date().toISOString(),
      };
      quotes.set(id, item);
      return item;
    },
    async find(quoteId) {
      return quotes.get(quoteId) ?? null;
    },
    async remove(quoteId) {
      return quotes.delete(quoteId);
    },
  };
}

export const mongoQuoteStore: QuoteStore = {
  async listByWork(workId, limit = 50) {
    if (!isDatabaseConfigured) return [];
    await connectDatabase();
    const docs = await BookQuote.find({ workId })
      .sort({ createdAt: -1 })
      .limit(limit);
    return docs.map(toPublicBookQuote);
  },
  async insert(record) {
    await connectDatabase();
    const doc = await BookQuote.create(record);
    return toPublicBookQuote(doc);
  },
  async find(quoteId) {
    if (!isDatabaseConfigured) return null;
    await connectDatabase();
    const doc = await BookQuote.findById(quoteId);
    return doc ? toPublicBookQuote(doc) : null;
  },
  async remove(quoteId) {
    if (!isDatabaseConfigured) return false;
    await connectDatabase();
    const res = await BookQuote.deleteOne({ _id: quoteId });
    return res.deletedCount > 0;
  },
};

export async function listQuotesForWork(
  workId: string,
  store: QuoteStore = mongoQuoteStore,
): Promise<PublicBookQuote[]> {
  return store.listByWork(workId, 50);
}

export async function createBookQuote(
  user: { id: string; username: string },
  workId: string,
  input: CreateQuoteInput,
  store: QuoteStore = mongoQuoteStore,
): Promise<PublicBookQuote> {
  return store.insert({
    userId: user.id,
    username: user.username,
    workId,
    quoteText: input.quoteText,
    pageNumber: input.pageNumber ?? null,
    spoiler: Boolean(input.spoiler),
  });
}

export async function deleteBookQuote(
  userId: string,
  quoteId: string,
  store: QuoteStore = mongoQuoteStore,
): Promise<void> {
  const existing = await store.find(quoteId);
  if (!existing) throw new ApiError("NOT_FOUND", "Quote not found");
  if (existing.userId !== userId) {
    throw new ApiError("FORBIDDEN", "Not your quote");
  }
  await store.remove(quoteId);
}
