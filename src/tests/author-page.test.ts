import { describe, expect, it } from "vitest";

import {
  authorSlug,
  getAuthorPageData,
  listAuthorsFromCatalog,
} from "@/lib/services/authorService";

describe("authorService", () => {
  it("lists unique authors from catalog and computes reader completion", () => {
    const authors = listAuthorsFromCatalog();
    expect(authors.length).toBeGreaterThan(10);
    expect(authorSlug("J.R.R. Tolkien")).toBe("j-r-r-tolkien");

    const tolkien = getAuthorPageData(
      "j-r-r-tolkien",
      new Set(["OL27482W"]),
    );
    expect(tolkien.author?.name).toBe("J.R.R. Tolkien");
    expect(tolkien.author?.booksCount).toBe(2);
    expect(tolkien.readCount).toBe(1);
    expect(tolkien.completionPercent).toBe(50);

    expect(getAuthorPageData("unknown-author-xyz").author).toBeNull();
  });
});
