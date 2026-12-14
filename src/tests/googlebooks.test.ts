import { describe, expect, it } from "vitest";

import {
  GoogleBooksClient,
  GoogleBooksError,
  GoogleNormalizeError,
  normalizeVolume,
  normalizeVolumeList,
  stripHtml,
} from "@/lib/books/googlebooks";

/** Builds a fetch stub that records its calls and returns a canned response. */
function stubFetch(
  handler: (url: string) => Response | Promise<Response>,
): { fetchImpl: typeof fetch; urls: string[] } {
  const urls: string[] = [];
  const fetchImpl = (async (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : input.toString();
    urls.push(url);
    return handler(url);
  }) as typeof fetch;
  return { fetchImpl, urls };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Shape modelled on a real Hobbit volume payload. */
const RAW_VOLUME = {
  id: "zyTCAlFPjgYC",
  volumeInfo: {
    title: "The Hobbit",
    subtitle: "Or There and Back Again",
    authors: ["J.R.R. Tolkien"],
    publisher: "Houghton Mifflin Harcourt",
    publishedDate: "1937",
    description:
      "<p>In a hole in the ground there lived a <b>hobbit</b>.</p>",
    pageCount: 310,
    categories: ["Fiction", "Fantasy"],
    language: "en",
    industryIdentifiers: [
      { type: "ISBN_13", identifier: "978-0-261-10221-7" },
      { type: "ISBN_10", identifier: "0261102214" },
      { type: "OTHER", identifier: "UOM:39015000000000" },
    ],
    imageLinks: {
      smallThumbnail:
        "http://books.google.com/books/publisher/content?id=zyTCAlFPjgYC&printsec=frontcover&img=1&zoom=5",
      thumbnail:
        "http://books.google.com/books/publisher/content?id=zyTCAlFPjgYC&printsec=frontcover&img=1&zoom=1",
    },
  },
};

describe("stripHtml", () => {
  it("strips tags and collapses whitespace", () => {
    expect(stripHtml("<p>A <b>bold</b>   move.</p>")).toBe("A bold move.");
  });

  it("decodes the entities Google sends", () => {
    expect(stripHtml("Tom &amp; Jerry &quot;forever&#39;s&quot;")).toBe(
      'Tom & Jerry "forever\'s"',
    );
  });

  it("returns null for empty input", () => {
    expect(stripHtml("")).toBeNull();
    expect(stripHtml("   ")).toBeNull();
    expect(stripHtml(undefined)).toBeNull();
    expect(stripHtml(null)).toBeNull();
  });
});

describe("normalizeVolume", () => {
  it("normalizes a full volume payload", () => {
    const book = normalizeVolume(RAW_VOLUME);

    expect(book).toMatchObject({
      googleId: "zyTCAlFPjgYC",
      title: "The Hobbit",
      subtitle: "Or There and Back Again",
      authors: ["J.R.R. Tolkien"],
      publisher: "Houghton Mifflin Harcourt",
      publishedDate: "1937",
      publishYear: 1937,
      description: "In a hole in the ground there lived a hobbit.",
      pageCount: 310,
      categories: ["Fiction", "Fantasy"],
      language: "en",
      isbn13: ["9780261102217"],
      isbn10: ["0261102214"],
      url: "https://books.google.com/books?id=zyTCAlFPjgYC",
    });
    expect(book.thumbnailUrl?.startsWith("https://")).toBe(true);
    expect(book.smallThumbnailUrl?.startsWith("https://")).toBe(true);
  });

  it("degrades missing fields to nulls and empties", () => {
    const book = normalizeVolume({ id: "abc", volumeInfo: { title: "Sparse" } });

    expect(book.description).toBeNull();
    expect(book.pageCount).toBeNull();
    expect(book.publishYear).toBeNull();
    expect(book.thumbnailUrl).toBeNull();
    expect(book.authors).toEqual([]);
    expect(book.isbn13).toEqual([]);
  });

  it("rejects volumes without an id or title", () => {
    expect(() => normalizeVolume({ volumeInfo: { title: "X" } })).toThrow(
      GoogleNormalizeError,
    );
    expect(() => normalizeVolume({ id: "x", volumeInfo: {} })).toThrow(
      GoogleNormalizeError,
    );
  });

  it("skips unusable entries in a list", () => {
    const books = normalizeVolumeList({
      totalItems: 3,
      items: [
        { volumeInfo: { title: "No id" } },
        { id: "ok", volumeInfo: { title: "Kept" } },
        { id: "notitle", volumeInfo: {} },
      ],
    });

    expect(books.map((book) => book.googleId)).toEqual(["ok"]);
  });
});

describe("GoogleBooksClient", () => {
  it("fetches and normalizes a single volume", async () => {
    const { fetchImpl, urls } = stubFetch(() => jsonResponse(RAW_VOLUME));
    const client = new GoogleBooksClient({ fetchImpl, apiKey: "" });

    const book = await client.getVolume("zyTCAlFPjgYC");

    expect(book.title).toBe("The Hobbit");
    expect(urls).toEqual([
      "https://www.googleapis.com/books/v1/volumes/zyTCAlFPjgYC",
    ]);
  });

  it("appends the API key when configured", async () => {
    const { fetchImpl, urls } = stubFetch(() => jsonResponse(RAW_VOLUME));
    const client = new GoogleBooksClient({ fetchImpl, apiKey: "test-key-123" });

    await client.getVolume("zyTCAlFPjgYC");

    expect(urls[0]).toContain("key=test-key-123");
  });

  it("searches with clamped pagination", async () => {
    const { fetchImpl, urls } = stubFetch(() =>
      jsonResponse({ totalItems: 1, items: [RAW_VOLUME] }),
    );
    const client = new GoogleBooksClient({ fetchImpl, apiKey: "" });

    const page = await client.searchVolumes("the hobbit", {
      maxResults: 999,
      startIndex: -5,
    });

    expect(page.totalItems).toBe(1);
    expect(page.books).toHaveLength(1);
    expect(urls[0]).toContain("q=the+hobbit");
    expect(urls[0]).toContain("maxResults=40");
    expect(urls[0]).toContain("startIndex=0");
  });

  it("looks up volumes by ISBN", async () => {
    const { fetchImpl, urls } = stubFetch(() =>
      jsonResponse({ totalItems: 1, items: [RAW_VOLUME] }),
    );
    const client = new GoogleBooksClient({ fetchImpl, apiKey: "" });

    const book = await client.getByIsbn("978-0-261-10221-7");

    expect(book?.googleId).toBe("zyTCAlFPjgYC");
    expect(urls[0]).toContain("isbn%3A9780261102217");
  });

  it("returns null for an unusable ISBN without fetching", async () => {
    const { fetchImpl, urls } = stubFetch(() => jsonResponse({}));
    const client = new GoogleBooksClient({ fetchImpl, apiKey: "" });

    expect(await client.getByIsbn("---")).toBeNull();
    expect(urls).toEqual([]);
  });

  it("maps 404 onto not-found and 429 onto rate-limited", async () => {
    const notFound = new GoogleBooksClient({
      fetchImpl: stubFetch(() => new Response("no", { status: 404 })).fetchImpl,
      apiKey: "",
    });
    const limited = new GoogleBooksClient({
      fetchImpl: stubFetch(() => new Response("slow", { status: 429 })).fetchImpl,
      apiKey: "",
    });

    const nf = await notFound.getVolume("x").catch((caught: unknown) => caught);
    const rl = await limited.getVolume("x").catch((caught: unknown) => caught);

    expect(nf).toBeInstanceOf(GoogleBooksError);
    expect((nf as GoogleBooksError).failure).toBe("not-found");
    expect((rl as GoogleBooksError).failure).toBe("rate-limited");
    expect((rl as GoogleBooksError).status).toBe(429);
  });

  it("maps other failures onto http / network / invalid-response", async () => {
    const httpClient = new GoogleBooksClient({
      fetchImpl: stubFetch(() => new Response("err", { status: 500 })).fetchImpl,
      apiKey: "",
    });
    const networkClient = new GoogleBooksClient({
      fetchImpl: (async () => {
        throw new TypeError("fetch failed");
      }) as typeof fetch,
      apiKey: "",
    });
    const badJson = new GoogleBooksClient({
      fetchImpl: stubFetch(() => new Response("<html>", { status: 200 })).fetchImpl,
      apiKey: "",
    });

    const httpError = await httpClient
      .getVolume("x")
      .catch((caught: unknown) => caught);
    const networkError = await networkClient
      .getVolume("x")
      .catch((caught: unknown) => caught);
    const invalidError = await badJson
      .getVolume("x")
      .catch((caught: unknown) => caught);

    expect((httpError as GoogleBooksError).failure).toBe("http");
    expect((networkError as GoogleBooksError).failure).toBe("network");
    expect((invalidError as GoogleBooksError).failure).toBe("invalid-response");
  });

  it("rejects an empty search query and volume id", async () => {
    const client = new GoogleBooksClient({
      fetchImpl: stubFetch(() => jsonResponse({})).fetchImpl,
      apiKey: "",
    });

    await expect(client.searchVolumes("   ")).rejects.toMatchObject({
      failure: "invalid-response",
    });
    await expect(client.getVolume("  ")).rejects.toMatchObject({
      failure: "invalid-response",
    });
  });
});
