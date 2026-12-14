import { describe, expect, it } from "vitest";

import {
  OpenLibraryClient,
  OpenLibraryError,
} from "@/lib/books/openlibrary";
import {
  NormalizeError,
  normalizeEdition,
  normalizeEditionPage,
  normalizeWork,
  parseText,
  parseYear,
} from "@/lib/books/openlibrary";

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

/** Shape captured from the live `GET /works/OL27482W.json`. */
const RAW_WORK = {
  key: "/works/OL27482W",
  title: "The Hobbit",
  description: { type: "/type/text", value: "A tale of high adventure." },
  first_sentence: { type: "/type/text", value: "In a hole in the ground…" },
  covers: [14627509, 0, -4, 14627509],
  first_publish_date: "January 1938",
  subjects: ["Fantasy", "hobbits", "Fantasy"],
  subject_places: ["Middle-earth"],
  subject_times: ["Third Age"],
  genres: ["Fantasy"],
  authors: [{ author: { key: "/authors/OL26320A" } }],
};

describe("parseText", () => {
  it("accepts plain strings", () => {
    expect(parseText("  A story.  ")).toBe("A story.");
  });

  it("unwraps typed objects", () => {
    expect(parseText({ type: "/type/text", value: " Typed " })).toBe("Typed");
  });

  it("returns null for empty, null, and malformed values", () => {
    expect(parseText("")).toBeNull();
    expect(parseText("   ")).toBeNull();
    expect(parseText(null)).toBeNull();
    expect(parseText({ type: "/type/text" })).toBeNull();
    expect(parseText(undefined as unknown as string)).toBeNull();
  });
});

describe("parseYear", () => {
  it("extracts four-digit years from free-form dates", () => {
    expect(parseYear("January 1938")).toBe(1938);
    expect(parseYear("2005-05-02")).toBe(2005);
    expect(parseYear("September 2005")).toBe(2005);
    expect(parseYear("1969")).toBe(1969);
  });

  it("returns null when there is no plausible year", () => {
    expect(parseYear(null)).toBeNull();
    expect(parseYear(undefined)).toBeNull();
    expect(parseYear("n.d.")).toBeNull();
    expect(parseYear("0084")).toBeNull();
  });
});

describe("normalizeWork", () => {
  it("normalizes a full work payload", () => {
    const work = normalizeWork(RAW_WORK, "OL27482W");

    expect(work).toEqual({
      workId: "OL27482W",
      title: "The Hobbit",
      subtitle: null,
      description: "A tale of high adventure.",
      firstSentence: "In a hole in the ground…",
      coverIds: [14627509],
      firstPublishDate: "January 1938",
      firstPublishYear: 1938,
      subjects: ["Fantasy", "hobbits"],
      subjectPlaces: ["Middle-earth"],
      subjectTimes: ["Third Age"],
      genres: ["Fantasy"],
      authorIds: ["OL26320A"],
      url: "https://openlibrary.org/works/OL27482W",
    });
  });

  it("survives a payload with almost nothing in it", () => {
    const work = normalizeWork({ title: "Sparse" }, "OL1W");

    expect(work.title).toBe("Sparse");
    expect(work.description).toBeNull();
    expect(work.firstPublishYear).toBeNull();
    expect(work.coverIds).toEqual([]);
    expect(work.subjects).toEqual([]);
    expect(work.authorIds).toEqual([]);
  });

  it("rejects a missing title", () => {
    expect(() => normalizeWork({}, "OL1W")).toThrow(NormalizeError);
    expect(() => normalizeWork({ title: "   " }, "OL1W")).toThrow(NormalizeError);
  });

  it("rejects an id that is not a work id", () => {
    expect(() => normalizeWork(RAW_WORK, "OL63861672M")).toThrow(NormalizeError);
    expect(() => normalizeWork(RAW_WORK, "1984")).toThrow(NormalizeError);
  });
});

describe("normalizeEdition", () => {
  it("normalizes a full edition payload", () => {
    const edition = normalizeEdition(
      {
        key: "/books/OL63861672M",
        title: "Su Hobbit",
        covers: [15767655],
        isbn_13: ["9791280385130"],
        isbn_10: ["123456789X"],
        publish_date: "2026",
        publishers: ["Archivi del Sud"],
        number_of_pages: "320",
        languages: [{ key: "/languages/srd" }, { key: "/languages/eng" }],
        works: [{ key: "/works/OL27482W" }],
        physical_format: "Paperback",
      },
      "OL63861672M",
    );

    expect(edition).toMatchObject({
      editionId: "OL63861672M",
      workId: "OL27482W",
      title: "Su Hobbit",
      coverIds: [15767655],
      isbn13: ["9791280385130"],
      isbn10: ["123456789X"],
      publishDate: "2026",
      publishYear: 2026,
      publishers: ["Archivi del Sud"],
      pageCount: 320,
      languageCodes: ["srd", "eng"],
      format: "Paperback",
      url: "https://openlibrary.org/books/OL63861672M",
    });
  });

  it("rejects a missing title and a non-edition id", () => {
    expect(() => normalizeEdition({ key: "/books/OL1M" }, "OL1M")).toThrow(
      NormalizeError,
    );
    expect(() => normalizeEdition({ title: "x" }, "OL1W")).toThrow(NormalizeError);
  });

  it("degrades missing fields to nulls and empties", () => {
    const edition = normalizeEdition({ title: "Bare" }, "OL1M");

    expect(edition.workId).toBeNull();
    expect(edition.publishYear).toBeNull();
    expect(edition.pageCount).toBeNull();
    expect(edition.isbn13).toEqual([]);
    expect(edition.languageCodes).toEqual([]);
  });
});

describe("normalizeEditionPage", () => {
  it("normalizes entries and computes the next offset", () => {
    const page = normalizeEditionPage(
      {
        size: 483,
        entries: [
          { key: "/books/OL63861672M", title: "Su Hobbit" },
          { key: "/books/OL123M", title: "Another copy" },
        ],
      },
      "OL27482W",
      0,
    );

    expect(page.total).toBe(483);
    expect(page.editions).toHaveLength(2);
    expect(page.nextOffset).toBe(2);
  });

  it("returns a null next offset on the last page", () => {
    const page = normalizeEditionPage(
      { size: 2, entries: [{ key: "/books/OL1M", title: "A" }] },
      "OL27482W",
      1,
    );

    expect(page.nextOffset).toBeNull();
  });

  it("skips entries without a usable edition id or title", () => {
    const page = normalizeEditionPage(
      {
        size: 5,
        entries: [
          { title: "No key" },
          { key: "/works/OL27482W", title: "Wrong kind" },
          { key: "/books/OL9M" },
          { key: "/books/OL10M", title: "Kept" },
        ],
      },
      "OL27482W",
      0,
    );

    expect(page.editions.map((edition) => edition.editionId)).toEqual(["OL10M"]);
    // 4 raw entries fetched, 1 kept — the cursor still advances past all 4.
    expect(page.nextOffset).toBe(4);
  });

  it("handles an envelope with no entries at all", () => {
    const page = normalizeEditionPage({}, "OL1W", 0);

    expect(page.editions).toEqual([]);
    expect(page.total).toBe(0);
    expect(page.nextOffset).toBeNull();
  });
});

describe("OpenLibraryClient", () => {
  it("fetches and normalizes a work", async () => {
    const { fetchImpl, urls } = stubFetch(() => jsonResponse(RAW_WORK));
    const client = new OpenLibraryClient({ fetchImpl });

    const work = await client.getWork("OL27482W");

    expect(work.title).toBe("The Hobbit");
    expect(work.firstPublishYear).toBe(1938);
    expect(urls).toEqual(["https://openlibrary.org/works/OL27482W.json"]);
  });

  it("refuses malformed ids before hitting the network", async () => {
    const { fetchImpl, urls } = stubFetch(() => jsonResponse({}));
    const client = new OpenLibraryClient({ fetchImpl });

    await expect(client.getWork("nope")).rejects.toMatchObject({
      name: "OpenLibraryError",
      failure: "invalid-response",
    });
    await expect(client.getEdition("OL1W")).rejects.toBeInstanceOf(
      OpenLibraryError,
    );
    expect(urls).toEqual([]);
  });

  it("sends limit and offset for editions", async () => {
    const { fetchImpl, urls } = stubFetch(() =>
      jsonResponse({ size: 10, entries: [] }),
    );
    const client = new OpenLibraryClient({ fetchImpl });

    await client.getEditions("OL27482W", { limit: 9999, offset: 40 });

    expect(urls[0]).toContain("/works/OL27482W/editions.json?limit=500&offset=40");
  });

  it("maps 404 onto not-found", async () => {
    const { fetchImpl } = stubFetch(() => new Response("gone", { status: 404 }));
    const client = new OpenLibraryClient({ fetchImpl });

    const error = await client.getWork("OL1W").catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(OpenLibraryError);
    expect((error as OpenLibraryError).failure).toBe("not-found");
    expect((error as OpenLibraryError).status).toBe(404);
  });

  it("maps other non-2xx statuses onto http", async () => {
    const { fetchImpl } = stubFetch(() => new Response("oops", { status: 503 }));
    const client = new OpenLibraryClient({ fetchImpl });

    const error = await client.getWork("OL1W").catch((caught: unknown) => caught);

    expect((error as OpenLibraryError).failure).toBe("http");
    expect((error as OpenLibraryError).status).toBe(503);
  });

  it("maps transport failures onto network", async () => {
    const fetchImpl = (async () => {
      throw new TypeError("fetch failed");
    }) as typeof fetch;
    const client = new OpenLibraryClient({ fetchImpl });

    const error = await client.getWork("OL1W").catch((caught: unknown) => caught);

    expect((error as OpenLibraryError).failure).toBe("network");
  });

  it("maps malformed JSON onto invalid-response", async () => {
    const { fetchImpl } = stubFetch(
      () => new Response("<html>nope</html>", { status: 200 }),
    );
    const client = new OpenLibraryClient({ fetchImpl });

    const error = await client.getWork("OL1W").catch((caught: unknown) => caught);

    expect((error as OpenLibraryError).failure).toBe("invalid-response");
  });

  it("maps a title-less payload onto invalid-response", async () => {
    const { fetchImpl } = stubFetch(() => jsonResponse({ key: "/works/OL1W" }));
    const client = new OpenLibraryClient({ fetchImpl });

    const error = await client.getWork("OL1W").catch((caught: unknown) => caught);

    expect((error as OpenLibraryError).failure).toBe("invalid-response");
  });

  it("respects a custom base url", async () => {
    const { fetchImpl, urls } = stubFetch(() => jsonResponse(RAW_WORK));
    const client = new OpenLibraryClient({
      fetchImpl,
      baseUrl: "http://localhost:8080/",
    });

    await client.getWork("OL27482W");

    expect(urls[0]).toBe("http://localhost:8080/works/OL27482W.json");
  });

  it("builds cover urls through the shared helper", () => {
    const client = new OpenLibraryClient({ fetchImpl: stubFetch(() => jsonResponse({})).fetchImpl });

    expect(client.cover(14627509, "L")).toBe(
      "https://covers.openlibrary.org/b/id/14627509-L.jpg",
    );
    expect(client.cover(null)).toBeNull();
  });

  it("searches works and normalizes hits, skipping unusable docs", async () => {
    const { fetchImpl, urls } = stubFetch(() =>
      jsonResponse({
        numFound: 469,
        start: 0,
        docs: [
          {
            key: "/works/OL27482W",
            title: "The Hobbit",
            author_name: ["J.R.R. Tolkien"],
            cover_i: 14627509,
            first_publish_year: 1937,
            edition_count: 483,
            subject: ["Fantasy", "Hobbits"],
          },
          { title: "No key — skipped" },
          { key: "/works/OL219602W", title: "The Hobbit (adaptation)" },
        ],
      }),
    );
    const client = new OpenLibraryClient({ fetchImpl });

    const page = await client.searchWorks("the hobbit", { limit: 999 });

    expect(page.total).toBe(469);
    expect(page.hits).toHaveLength(2);
    expect(page.hits[0]).toMatchObject({
      workId: "OL27482W",
      authors: ["J.R.R. Tolkien"],
      coverId: 14627509,
      firstPublishYear: 1937,
      editionCount: 483,
    });
    expect(page.hits[1]?.coverId).toBeNull();
    expect(urls[0]).toContain("/search.json?q=the+hobbit");
    expect(urls[0]).toContain("limit=100"); // clamped to the OL cap
    expect(urls[0]).toContain("fields=key%2Ctitle");
  });

  it("rejects an empty search query", async () => {
    const client = new OpenLibraryClient({
      fetchImpl: stubFetch(() => jsonResponse({})).fetchImpl,
    });

    await expect(client.searchWorks("   ")).rejects.toMatchObject({
      failure: "invalid-response",
    });
  });

  it("resolves author display names and rejects bad ids", async () => {
    const { fetchImpl, urls } = stubFetch(() =>
      jsonResponse({ key: "/authors/OL26320A", name: "J.R.R. Tolkien" }),
    );
    const client = new OpenLibraryClient({ fetchImpl });

    const author = await client.getAuthor("OL26320A");

    expect(author).toEqual({ authorId: "OL26320A", name: "J.R.R. Tolkien" });
    expect(urls).toEqual(["https://openlibrary.org/authors/OL26320A.json"]);

    await expect(client.getAuthor("OL27482W")).rejects.toMatchObject({
      failure: "invalid-response",
    });
  });
});
