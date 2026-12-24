import { describe, expect, it } from "vitest";

import {
  cleanGoodreadsIsbn,
  mapGoodreadsRows,
  parseGoodreadsDate,
} from "@/lib/services/importers/goodreads";

describe("Goodreads CSV mapper", () => {
  it("strips Excel ISBN wrappers and parses Goodreads dates", () => {
    expect(cleanGoodreadsIsbn('="0441172717"')).toBe("0441172717");
    expect(cleanGoodreadsIsbn('="9780441172719"')).toBe("9780441172719");
    expect(cleanGoodreadsIsbn('=""')).toBeNull();
    expect(parseGoodreadsDate("2026/3/9")).toBe("2026-03-09");
    expect(parseGoodreadsDate("invalid")).toBeNull();
  });

  it("maps read, to-read, ratings, tags, and reviews cleanly", () => {
    const mapped = mapGoodreadsRows([
      {
        Title: "Dune",
        Author: "Frank Herbert",
        ISBN: '="0441172717"',
        ISBN13: '="9780441172719"',
        "My Rating": "5",
        "Date Read": "2026/02/14",
        "Exclusive Shelf": "read",
        Bookshelves: "sci-fi, favorites, read",
        "My Review": "Timeless desert epic.",
        "Read Count": "2",
      },
      {
        Title: "Piranesi",
        Author: "Susanna Clarke",
        "My Rating": "0",
        "Date Added": "2026/03/01",
        "Exclusive Shelf": "to-read",
      },
    ]);

    expect(mapped).toHaveLength(2);
    expect(mapped[0]).toMatchObject({
      source: "goodreads",
      title: "Dune",
      isbn13: "9780441172719",
      isbn10: "0441172717",
      rating: 5,
      readDate: "2026-02-14",
      shelf: "read",
      tags: ["sci-fi", "favorites"],
      review: "Timeless desert epic.",
      isRewatch: true,
    });
    expect(mapped[1]).toMatchObject({
      title: "Piranesi",
      rating: null,
      shelf: "to-read",
      readDate: "2026-03-01",
      isRewatch: false,
    });
  });
});
