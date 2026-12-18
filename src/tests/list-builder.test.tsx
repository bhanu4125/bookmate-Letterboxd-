import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import {
  ListBuilder,
  applyWorkOrder,
  moveEntry,
  orderPayload,
} from "@/components/list/ListBuilder";
import type { PublicListEntry } from "@/lib/db/models/readingList";

function entry(workId: string, title = workId): PublicListEntry {
  return {
    workId,
    title,
    authors: ["An Author"],
    coverId: null,
    coverImageUrl: null,
    firstPublishYear: 2000,
    note: "",
    addedAt: "2026-01-15T12:00:00.000Z",
  };
}

const ENTRIES = [entry("OL1W", "First"), entry("OL2W", "Second"), entry("OL3W", "Third")];

describe("reorder math", () => {
  it("moves entries in both directions without mutating", () => {
    expect(moveEntry(ENTRIES, 0, 2).map((e) => e.workId)).toEqual(["OL2W", "OL3W", "OL1W"]);
    expect(moveEntry(ENTRIES, 2, 0).map((e) => e.workId)).toEqual(["OL3W", "OL1W", "OL2W"]);
    expect(moveEntry(ENTRIES, 1, 1)).toEqual(ENTRIES);
    expect(ENTRIES[0]?.workId).toBe("OL1W");
  });

  it("ignores out-of-range moves", () => {
    expect(moveEntry(ENTRIES, -1, 0)).toEqual(ENTRIES);
    expect(moveEntry(ENTRIES, 0, 99)).toEqual(ENTRIES);
  });

  it("applies only full permutations", () => {
    expect(applyWorkOrder(ENTRIES, ["OL2W", "OL1W", "OL3W"])?.map((e) => e.workId)).toEqual([
      "OL2W",
      "OL1W",
      "OL3W",
    ]);
    expect(applyWorkOrder(ENTRIES, ["OL1W"])).toBeNull();
    expect(applyWorkOrder(ENTRIES, ["OL1W", "OL1W", "OL3W"])).toBeNull();
    expect(applyWorkOrder(ENTRIES, ["OL1W", "OL2W", "OL9W"])).toBeNull();
  });

  it("builds the reorder payload", () => {
    expect(orderPayload(ENTRIES)).toEqual(["OL1W", "OL2W", "OL3W"]);
  });
});

describe("ListBuilder", () => {
  it("renders ranked draggable rows with move buttons and notes", () => {
    const html = renderToStaticMarkup(
      <ListBuilder entries={ENTRIES} onReorder={vi.fn()} onRemove={vi.fn()} />,
    );
    expect(html).toContain("First");
    expect(html).toContain("1.");
    expect(html).toContain("Move First up");
    expect(html).toContain("Move Third down");
    expect(html).toContain("Remove Second");
    expect(html).toContain('id="note-OL2W"');
    expect(html).toContain("draggable");
  });

  it("disables edge move buttons", () => {
    const html = renderToStaticMarkup(<ListBuilder entries={ENTRIES} onReorder={vi.fn()} />);
    // First row up + last row down are disabled.
    expect(html.match(/disabled/g)?.length ?? 0).toBeGreaterThanOrEqual(2);
  });

  it("renders unranked rows without numerals and an empty state", () => {
    const unranked = renderToStaticMarkup(
      <ListBuilder entries={ENTRIES} ranked={false} />,
    );
    expect(unranked).not.toContain(">1.</span>");
    const empty = renderToStaticMarkup(<ListBuilder entries={[]} />);
    expect(empty).toContain("No books yet");
  });
});
