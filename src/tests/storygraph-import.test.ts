import { describe, expect, it } from "vitest";

import {
  mapStoryGraphRows,
  roundStoryGraphRating,
} from "@/lib/services/importers/storygraph";

describe("StoryGraph CSV mapper", () => {
  it("rounds quarter-star ratings onto the half-star grid", () => {
    expect(roundStoryGraphRating("3.75")).toBe(4);
    expect(roundStoryGraphRating("3.25")).toBe(3.5);
    expect(roundStoryGraphRating("0")).toBeNull();
    expect(roundStoryGraphRating("")).toBeNull();
  });

  it("maps StoryGraph rows with spoiler flags, moods, tags, and dates", () => {
    const rows = mapStoryGraphRows([
      {
        Title: "The Left Hand of Darkness",
        Authors: "Ursula K. Le Guin",
        "ISBN/UID": "9780441478125",
        "Read Status": "read",
        "Last Date Read": "2026/05/03",
        "Star Rating": "4.75",
        Review: "Ending stays with you forever.",
        "Contains Spoilers": "Yes",
        Moods: "reflective, atmospheric",
        Tags: "sci-fi, winter",
      },
      {
        Title: "A Wizard of Earthsea",
        Authors: "Ursula K. Le Guin",
        "ISBN/UID": "0547773749",
        "Read Status": "to-read",
      },
    ]);

    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      source: "storygraph",
      isbn13: "9780441478125",
      rating: 5,
      readDate: "2026-05-03",
      shelf: "read",
      containsSpoiler: true,
      tags: ["reflective", "atmospheric", "sci-fi", "winter"],
    });
    expect(rows[1]).toMatchObject({
      isbn10: "0547773749",
      shelf: "to-read",
      rating: null,
      containsSpoiler: false,
    });
  });
});
