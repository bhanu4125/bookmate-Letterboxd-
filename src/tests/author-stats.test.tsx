import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  PersonalRatingStats,
  ratingTendencyLabel,
} from "@/components/stats/PersonalRatingStats";
import { TopAuthorsWidget } from "@/components/stats/TopAuthorsWidget";

describe("PersonalRatingStats & TopAuthorsWidget", () => {
  it("classifies rating tendency labels accurately", () => {
    expect(ratingTendencyLabel(null)).toBe("Unrated");
    expect(ratingTendencyLabel(4.2)).toBe("Generous");
    expect(ratingTendencyLabel(3.5)).toBe("Balanced");
    expect(ratingTendencyLabel(2.4)).toBe("Tough critic");
  });

  it("renders rating distribution and top authors widgets", () => {
    const ratingHtml = renderToStaticMarkup(
      <PersonalRatingStats
        histogram={[0, 0, 0, 0, 0, 1, 0, 2, 1, 3]}
        averageRating={4.4}
        medianRating={4.5}
        ratingsCount={7}
      />,
    );
    expect(ratingHtml).toContain("Rating Distribution");
    expect(ratingHtml).toContain("Median 4.5★");
    expect(ratingHtml).toContain("Generous");

    const authorsHtml = renderToStaticMarkup(
      <TopAuthorsWidget
        authors={[
          {
            author: "Ursula K. Le Guin",
            count: 4,
            avgRating: 4.8,
            titles: ["The Dispossessed", "Earthsea"],
          },
        ]}
      />,
    );
    expect(authorsHtml).toContain("Ursula K. Le Guin");
    expect(authorsHtml).toContain("4 reads · ★ 4.8");
  });
});
