import { beforeEach, describe, expect, it, vi } from "vitest";

import { OpenLibraryError } from "@/lib/books/openlibrary/client";
import type { UnifiedBook } from "@/lib/books/types";

/** Hoisted mocks for the aggregator — routes never touch the network. */
const mocks = vi.hoisted(() => ({
  getBook: vi.fn(),
  getEditions: vi.fn(),
  searchBooks: vi.fn(),
}));

vi.mock("@/lib/books/aggregator", () => ({
  bookAggregator: {
    getBook: mocks.getBook,
    getEditions: mocks.getEditions,
    searchBooks: mocks.searchBooks,
  },
  titleKey: (title: string) =>
    title
      .toLowerCase()
      .replace(/^(?:the|a|an)\s+/, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim(),
}));

import { GET as searchBooks } from "@/app/api/books/search/route";
import { GET as getBook } from "@/app/api/books/[workId]/route";
import { GET as getEditions } from "@/app/api/books/[workId]/editions/route";

let ipCounter = 0;

/** Builds a request with a fresh caller IP (isolates rate-limit windows). */
function request(path: string, init: RequestInit = {}): Request {
  ipCounter += 1;
  return new Request(`https://bookmate.example${path}`, {
    ...init,
    headers: {
      "x-forwarded-for": `10.0.${ipCounter}.1`,
      ...init.headers,
    },
  });
}

const UNIFIED: UnifiedBook = {
  workId: "OL27482W",
  title: "The Hobbit",
  subtitle: null,
  description: "A tale of high adventure.",
  firstSentence: "In a hole in the ground…",
  authors: ["J.R.R. Tolkien"],
  authorIds: ["OL26320A"],
  coverIds: [14627509],
  coverImageUrl: "https://covers.openlibrary.org/b/id/14627509-L.jpg",
  googleId: null,
  googleThumbnailUrl: null,
  firstPublishDate: "January 1938",
  firstPublishYear: 1938,
  subjects: ["Fantasy"],
  categories: ["Fantasy"],
  genres: ["Fantasy"],
  publishers: [],
  pageCount: 310,
  isbn13: ["9780261102217"],
  isbn10: [],
  languageCodes: ["eng"],
  editionCount: 483,
  url: "https://openlibrary.org/works/OL27482W",
  googleUrl: null,
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/books/search", () => {
  it("returns ranked hits in the standard envelope with rate headers", async () => {
    mocks.searchBooks.mockResolvedValue({
      query: "hobbit",
      total: 1,
      hits: [
        {
          workId: "OL27482W",
          googleId: null,
          title: "The Hobbit",
          authors: ["J.R.R. Tolkien"],
          coverId: 14627509,
          thumbnailUrl: null,
          firstPublishYear: 1937,
          editionCount: 483,
          description: null,
          categories: ["Fantasy"],
        },
      ],
    });

    const response = await searchBooks(request("/api/books/search?q=hobbit"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.hits).toHaveLength(1);
    expect(body.data.hits[0].title).toBe("The Hobbit");
    expect(response.headers.get("X-RateLimit-Limit")).toBe("30");
    expect(mocks.searchBooks).toHaveBeenCalledWith("hobbit", {
      limit: 20,
      offset: 0,
    });
  });

  it("rejects missing queries and inverted year ranges", async () => {
    const missing = await searchBooks(request("/api/books/search"));
    expect(missing.status).toBe(400);
    expect((await missing.json()).error.code).toBe("BAD_REQUEST");

    const inverted = await searchBooks(
      request("/api/books/search?q=dune&yearFrom=2000&yearTo=1960"),
    );
    expect(inverted.status).toBe(400);
    expect(mocks.searchBooks).not.toHaveBeenCalled();
  });

  it("maps upstream failures onto INTERNAL", async () => {
    mocks.searchBooks.mockRejectedValue(
      new OpenLibraryError("network", "unreachable"),
    );

    const response = await searchBooks(request("/api/books/search?q=dune"));
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error.code).toBe("INTERNAL");
  });
});

describe("GET /api/books/[workId]", () => {
  it("returns the merged record and caches repeat reads", async () => {
    mocks.getBook.mockResolvedValue(UNIFIED);

    const first = await getBook(request("/api/books/OL27482W"), {
      params: { workId: "OL27482W" },
    });
    const second = await getBook(request("/api/books/OL27482W"), {
      params: { workId: "OL27482W" },
    });
    const body = await first.json();

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(body.data.title).toBe("The Hobbit");
    expect(body.data.workId).toBe("OL27482W");
    expect(mocks.getBook).toHaveBeenCalledTimes(1);
    expect(first.headers.get("Cache-Control")).toContain("s-maxage=300");
  });

  it("rejects malformed work ids before calling upstream", async () => {
    const response = await getBook(request("/api/books/nope"), {
      params: { workId: "nope" },
    });
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error.code).toBe("BAD_REQUEST");
    expect(mocks.getBook).not.toHaveBeenCalled();
  });

  it("maps upstream not-found onto NOT_FOUND", async () => {
    mocks.getBook.mockRejectedValue(
      new OpenLibraryError("not-found", "Open Library has no record for OL404W", 404),
    );

    const response = await getBook(request("/api/books/OL404W"), {
      params: { workId: "OL404W" },
    });
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.error.code).toBe("NOT_FOUND");
  });
});

describe("GET /api/books/[workId]/editions", () => {
  it("returns a paginated edition page", async () => {
    mocks.getEditions.mockResolvedValue({
      workId: "OL27482W",
      total: 483,
      nextOffset: 20,
      editions: [],
    });

    const response = await getEditions(
      request("/api/books/OL27482W/editions?limit=20&offset=0"),
      { params: { workId: "OL27482W" } },
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.total).toBe(483);
    expect(body.data.nextOffset).toBe(20);
  });

  it("rejects negative offsets", async () => {
    const response = await getEditions(
      request("/api/books/OL27482W/editions?offset=-1"),
      { params: { workId: "OL27482W" } },
    );

    expect(response.status).toBe(400);
    expect(mocks.getEditions).not.toHaveBeenCalled();
  });
});

describe("rate limiting", () => {
  it("eventually answers 429 for a caller that ignores the limit", async () => {
    mocks.searchBooks.mockResolvedValue({ query: "dune", total: 0, hits: [] });
    const headers = { "x-forwarded-for": "203.0.113.99" };

    let lastStatus = 0;
    for (let attempt = 0; attempt < 40 && lastStatus !== 429; attempt += 1) {
      const response = await searchBooks(
        new Request("https://bookmate.example/api/books/search?q=dune", {
          headers,
        }),
      );
      lastStatus = response.status;
      if (lastStatus === 429) {
        const body = await response.json();
        expect(body.error.code).toBe("RATE_LIMITED");
        expect(response.headers.get("Retry-After")).not.toBeNull();
      }
    }

    expect(lastStatus).toBe(429);
  });
});
