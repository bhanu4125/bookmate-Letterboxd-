import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ListCard, collageEntries, listMetaLine } from "@/components/list/ListCard";
import type { PublicListEntry, PublicReadingList } from "@/lib/db/models/readingList";

function entry(n: number): PublicListEntry {
  return {
    workId: `OL${n}W`,
    title: `Book ${n}`,
    authors: ["An Author"],
    coverId: null,
    coverImageUrl: n % 2 === 0 ? `https://covers.example/${n}.jpg` : null,
    firstPublishYear: 2000 + n,
    note: "",
    addedAt: "2026-01-15T12:00:00.000Z",
  };
}

function list(overrides: Partial<PublicReadingList> = {}): PublicReadingList {
  const entries = [entry(1), entry(2), entry(3), entry(4), entry(5)];
  return {
    id: "list-1",
    ownerId: "user-1",
    ownerUsername: "bhanu4125",
    title: "Best Fantasy",
    slug: "best-fantasy",
    description: "The essential shelf.",
    visibility: "public",
    entries,
    tags: ["fantasy"],
    likesCount: 42,
    clonesCount: 3,
    sourceListId: null,
    ranked: true,
    entryCount: entries.length,
    listUrl: "/list/best-fantasy",
    profileUrl: "/bhanu4125",
    createdAt: "2026-01-15T12:00:00.000Z",
    updatedAt: "2026-01-15T12:00:00.000Z",
    ...overrides,
  };
}

describe("list card helpers", () => {
  it("takes the first four entries for the collage", () => {
    expect(collageEntries(list().entries).map((e) => e.workId)).toEqual([
      "OL1W",
      "OL2W",
      "OL3W",
      "OL4W",
    ]);
    expect(collageEntries([])).toEqual([]);
  });

  it("builds the meta line with singular/plural books", () => {
    expect(listMetaLine(list())).toBe("by bhanu4125 · 5 books");
    expect(listMetaLine(list({ entryCount: 1 }))).toBe("by bhanu4125 · 1 book");
    expect(listMetaLine(list({ entryCount: 0 }))).toBe("by bhanu4125 · 0 books");
  });
});

describe("ListCard", () => {
  it("renders the poster stack, title, owner and likes", () => {
    const html = renderToStaticMarkup(<ListCard list={list()} />);
    expect(html).toContain("Best Fantasy");
    expect(html).toContain("/list/best-fantasy");
    expect(html).toContain("bhanu4125");
    expect(html).toContain("5 books");
    expect(html).toContain("42");
    expect(html).toContain("Ranked");
    expect(html).toContain("The essential shelf.");
    // Cover image for even entries, typographic tile for odd ones.
    expect(html).toContain("covers.example/2.jpg");
    expect(html).toContain("Book 1");
  });

  it("pads short collages with dashed placeholders", () => {
    const html = renderToStaticMarkup(<ListCard list={list({ entries: [entry(1)], entryCount: 1 })} />);
    expect(html).toContain("border-dashed");
    expect(html).toContain("1 book");
  });

  it("labels unranked lists with their count and hides meta on request", () => {
    const html = renderToStaticMarkup(
      <ListCard list={list({ ranked: false })} showMeta={false} />,
    );
    expect(html).toContain("5 books");
    expect(html).not.toContain("42");
  });
});
