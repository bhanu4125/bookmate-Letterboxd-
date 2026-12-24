import { describe, expect, it } from "vitest";

import { GET } from "@/app/api/tags/[tag]/route";
import {
  getTagBrowseData,
  isValidTagSlug,
  normalizeTagSlug,
} from "@/lib/services/tagService";

describe("tagService & /api/tags/[tag]", () => {
  it("normalizes and validates tag slugs and queries catalog books", async () => {
    expect(normalizeTagSlug("Science Fiction")).toBe("science-fiction");
    expect(isValidTagSlug("science-fiction")).toBe(true);
    expect(isValidTagSlug("bad!tag")).toBe(false);

    const data = await getTagBrowseData("science-fiction");
    expect(data.books.length).toBeGreaterThanOrEqual(4);
  });

  it("returns 400 for invalid tags and 200 for valid tags", async () => {
    const bad = await GET(
      new Request("https://bookmate.example/api/tags/bad!tag"),
      { params: { tag: "bad!tag" } },
    );
    expect(bad.status).toBe(400);

    const good = await GET(
      new Request("https://bookmate.example/api/tags/fantasy"),
      { params: { tag: "fantasy" } },
    );
    expect(good.status).toBe(200);
    const body = (await good.json()) as {
      data: { tag: string; booksCount: number };
    };
    expect(body.data.tag).toBe("fantasy");
    expect(body.data.booksCount).toBeGreaterThan(0);
  });
});
