import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { InfiniteScrollSentinel } from "@/components/ui/InfiniteScrollSentinel";
import { mergeCursorPage } from "@/hooks/useInfiniteCursor";

describe("useInfiniteCursor helpers & InfiniteScrollSentinel", () => {
  it("deduplicates incoming cursor pages by id while preserving order", () => {
    const merged = mergeCursorPage(
      [
        { id: "a", title: "First" },
        { id: "b", title: "Second" },
      ],
      [
        { id: "b", title: "Second duplicate" },
        { id: "c", title: "Third" },
      ],
      (item) => item.id,
    );
    expect(merged.map((i) => i.id)).toEqual(["a", "b", "c"]);
  });

  it("renders Load more button when hasMore is true and hides when finished", () => {
    const activeHtml = renderToStaticMarkup(
      <InfiniteScrollSentinel
        hasMore
        loading={false}
        onLoadMore={() => undefined}
      />,
    );
    expect(activeHtml).toContain("Load more");

    const doneHtml = renderToStaticMarkup(
      <InfiniteScrollSentinel
        hasMore={false}
        loading={false}
        onLoadMore={() => undefined}
      />,
    );
    expect(doneHtml).toBe("");
  });
});
