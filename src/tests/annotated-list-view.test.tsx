import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  AnnotatedListView,
  annotatedEntries,
  annotationCoverage,
  annotationStatLine,
} from "@/components/list/AnnotatedListView";
import type { PublicListEntry, PublicReadingList } from "@/lib/db/models/readingList";

function entry(n: number, note = ""): PublicListEntry {
  return {
    workId: `OL${n}W`,
    title: `Book ${n}`,
    authors: ["An Author"],
    coverId: null,
    coverImageUrl: null,
    firstPublishYear: 2000 + n,
    note,
    addedAt: "2026-01-15T12:00:00.000Z",
  };
}

function list(entries: PublicListEntry[], ranked = true): PublicReadingList {
  return {
    id: "list-1",
    ownerId: "user-1",
    ownerUsername: "bhanu4125",
    title: "Best Fantasy",
    slug: "best-fantasy",
    description: "",
    visibility: "public",
    entries,
    tags: [],
    likesCount: 0,
    clonesCount: 0,
    sourceListId: null,
    ranked,
    entryCount: entries.length,
    listUrl: "/list/best-fantasy",
    profileUrl: "/bhanu4125",
    createdAt: "2026-01-15T12:00:00.000Z",
    updatedAt: "2026-01-15T12:00:00.000Z",
  };
}

describe("annotation helpers", () => {
  it("filters annotated entries preserving order", () => {
    const entries = [entry(1, "First note"), entry(2), entry(3, "  Third note  ")];
    expect(annotatedEntries(entries).map((e) => e.workId)).toEqual(["OL1W", "OL3W"]);
  });

  it("computes coverage with one-decimal percent", () => {
    expect(annotationCoverage([entry(1, "x"), entry(2)])).toEqual({
      annotated: 1,
      total: 2,
      percent: 50,
    });
    expect(annotationCoverage([])).toEqual({ annotated: 0, total: 0, percent: 0 });
    expect(annotationCoverage([entry(1, "x"), entry(2), entry(3)]).percent).toBe(33.3);
  });

  it("writes the stat line", () => {
    expect(annotationStatLine(list([entry(1, "x"), entry(2)]))).toBe("1 of 2 annotated (50%)");
    expect(annotationStatLine(list([]))).toBe("No entries yet");
  });
});

describe("AnnotatedListView", () => {
  it("renders numbered editorial rows with pull-quote notes", () => {
    const html = renderToStaticMarkup(
      <AnnotatedListView list={list([entry(1, "A warm quest."), entry(2, "Dark and sharp.")])} />,
    );
    expect(html).toContain("1.");
    expect(html).toContain("2.");
    expect(html).toContain("Book 1");
    expect(html).toContain("A warm quest.");
    expect(html).toContain("Dark and sharp.");
    expect(html).toContain("/book/OL1W");
    expect(html).toContain("blockquote");
  });

  it("hides numerals for unranked lists", () => {
    const html = renderToStaticMarkup(
      <AnnotatedListView list={list([entry(1, "Note.")], false)} />,
    );
    expect(html).not.toContain(">1.</span>");
    expect(html).toContain("Note.");
  });

  it("shows owner vs visitor placeholders for missing notes", () => {
    const visitor = renderToStaticMarkup(<AnnotatedListView list={list([entry(1)])} />);
    expect(visitor).toContain("No annotation yet.");
    const owner = renderToStaticMarkup(<AnnotatedListView list={list([entry(1)])} isOwner />);
    expect(owner).toContain("Add a note for this book");
  });

  it("renders an empty state", () => {
    const html = renderToStaticMarkup(<AnnotatedListView list={list([])} isOwner />);
    expect(html).toContain("This list has no books yet");
    expect(html).toContain("make your argument");
  });
});
