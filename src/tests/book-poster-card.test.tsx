import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { BookPosterCard, posterHref } from "@/components/book/BookPosterCard";

describe("posterHref", () => {
  it("builds canonical book links", () => {
    expect(posterHref("OL27482W")).toBe("/book/OL27482W");
  });
});

describe("BookPosterCard rendering", () => {
  it("renders the cover image, title link, author, and year", () => {
    const html = renderToStaticMarkup(
      <BookPosterCard
        workId="OL27482W"
        title="The Hobbit"
        author="J.R.R. Tolkien"
        year={1937}
        coverUrl="https://covers.openlibrary.org/b/id/14627509-M.jpg"
      />,
    );

    expect(html).toContain('src="https://covers.openlibrary.org/b/id/14627509-M.jpg"');
    expect(html).toContain('href="/book/OL27482W"');
    expect(html).toContain("The Hobbit");
    expect(html).toContain("J.R.R. Tolkien");
    expect(html).toContain("1937");
    expect(html).toContain("aspect-[2/3]");
  });

  it("falls back to a typographic cover when no artwork exists", () => {
    const html = renderToStaticMarkup(
      <BookPosterCard title="Obscure Book" author="N. Obody" />,
    );

    expect(html).toContain("Obscure");
    expect(html).toContain('aria-label="Cover of Obscure Book"');
    expect(html).not.toContain("<img");
  });

  it("shows the tabular average rating when provided", () => {
    const html = renderToStaticMarkup(
      <BookPosterCard title="Dune" rating={4.3} />,
    );

    expect(html).toContain("4.3★");
    expect(html).toContain("Rated 4.3 out of 5");
  });

  it("omits the rating and metadata line when absent", () => {
    const html = renderToStaticMarkup(<BookPosterCard title="Dune" />);

    expect(html).not.toContain("★");
    expect(html).not.toContain("out of 5");
  });

  it("renders the quick-action overlay only with a handler", () => {
    const withHandler = renderToStaticMarkup(
      <BookPosterCard title="Dune" onQuickAction={vi.fn()} />,
    );
    const without = renderToStaticMarkup(<BookPosterCard title="Dune" />);

    for (const label of [
      "Mark as read: Dune",
      "Like: Dune",
      "Add to watchlist: Dune",
      "More actions: Dune",
    ]) {
      expect(withHandler).toContain(`aria-label="${label}"`);
    }
    expect(without).not.toContain("Mark as read");
  });

  it("honors an explicit href override and badge slot", () => {
    const html = renderToStaticMarkup(
      <BookPosterCard
        title="Dune"
        href="/custom/dune"
        badge={<span>★ Top</span>}
      />,
    );

    expect(html).toContain('href="/custom/dune"');
    expect(html).toContain("Top");
  });
});
