import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  user: {
    id: "64b7f0d2c2a4a1b8c3d4e5f6",
    username: "bhanu4125",
    name: "Bhanu",
    email: "bhanu@example.com",
    image: null,
  },
  signedIn: true,
}));

vi.mock("@/lib/auth/guards", () => ({
  requireApiUser: async () => {
    if (!mocks.signedIn) {
      const { ApiError } = await import("@/lib/api");
      throw new ApiError("UNAUTHORIZED", "Sign in to continue");
    }
    return mocks.user;
  },
}));

vi.mock("@/lib/services/quoteService", async (importOriginal) => {
  const actual = await importOriginal<
    typeof import("@/lib/services/quoteService")
  >();
  const store = actual.createInMemoryQuoteStore();
  return {
    ...actual,
    listQuotesForWork: (workId: string) =>
      actual.listQuotesForWork(workId, store),
    createBookQuote: (
      user: { id: string; username: string },
      workId: string,
      input: Parameters<typeof actual.createBookQuote>[2],
    ) => actual.createBookQuote(user, workId, input, store),
    deleteBookQuote: (userId: string, quoteId: string) =>
      actual.deleteBookQuote(userId, quoteId, store),
  };
});

import { GET, POST } from "@/app/api/books/[workId]/quotes/route";
import { BookQuoteCard } from "@/components/book/BookQuoteCard";
import {
  createBookQuote,
  createInMemoryQuoteStore,
  deleteBookQuote,
} from "@/lib/services/quoteService";

describe("quoteService, /api/books/[workId]/quotes, and BookQuoteCard", () => {
  beforeEach(() => {
    mocks.signedIn = true;
  });

  it("enforces ownership on quote deletion", async () => {
    const store = createInMemoryQuoteStore();
    const quote = await createBookQuote(
      { id: "u1", username: "alice" },
      "OL893414W",
      { quoteText: "Fear is the mind-killer.", pageNumber: 12, spoiler: false },
      store,
    );
    await expect(deleteBookQuote("u2", quote.id, store)).rejects.toThrow(
      /Not your quote/,
    );
    await deleteBookQuote("u1", quote.id, store);
    expect(await store.find(quote.id)).toBeNull();
  });

  it("creates, lists, and renders book quotes", async () => {
    const postRes = await POST(
      new Request("https://bookmate.example/api/books/OL893414W/quotes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          quoteText: "I must not fear. Fear is the mind-killer.",
          pageNumber: 8,
          spoiler: false,
        }),
      }),
      { params: { workId: "OL893414W" } },
    );
    expect(postRes.status).toBe(201);

    const getRes = await GET(
      new Request("https://bookmate.example/api/books/OL893414W/quotes"),
      { params: { workId: "OL893414W" } },
    );
    expect(getRes.status).toBe(200);
    const body = (await getRes.json()) as {
      data: { quotes: Parameters<typeof BookQuoteCard>[0]["quote"][] };
    };
    expect(body.data.quotes).toHaveLength(1);

    const html = renderToStaticMarkup(
      <BookQuoteCard quote={body.data.quotes[0]!} />,
    );
    expect(html).toContain("Fear is the mind-killer");
    expect(html).toContain("p. 8");
  });
});
