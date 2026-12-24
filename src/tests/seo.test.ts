import { describe, expect, it } from "vitest";

import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import {
  listJsonLd,
  personJsonLd,
  safeJsonLd,
  websiteJsonLd,
} from "@/lib/seo/structuredData";

describe("SEO sitemap, robots, and structured data", () => {
  it("escapes < in JSON-LD payloads and builds valid schema.org nodes", () => {
    const escaped = safeJsonLd({ name: "</script><script>alert(1)</script>" });
    expect(escaped).not.toContain("</script>");
    expect(escaped).toContain("\\u003c/script>");

    const site = websiteJsonLd("https://bookmate.test/");
    expect(site["@type"]).toBe("WebSite");
    expect(site.potentialAction.target).toBe(
      "https://bookmate.test/books?q={search_term_string}",
    );

    const person = personJsonLd("bhanu", "Bhanu", "Sci-fi fan", "https://bookmate.test");
    expect(person["@type"]).toBe("Person");
    expect(person.url).toBe("https://bookmate.test/bhanu");

    const list = listJsonLd(
      "Favorites",
      "favorites",
      [{ workId: "OL893414W", title: "Dune" }],
      "https://bookmate.test",
    );
    expect(list["@type"]).toBe("ItemList");
    expect(list.numberOfItems).toBe(1);
  });

  it("generates sitemap URLs and robots rules", () => {
    const entries = sitemap();
    expect(entries.some((e) => e.url.endsWith("/books"))).toBe(true);
    expect(entries.some((e) => e.url.endsWith("/book/OL893414W"))).toBe(true);

    const robotsConfig = robots();
    expect(robotsConfig.sitemap).toContain("/sitemap.xml");
    const rule = Array.isArray(robotsConfig.rules)
      ? robotsConfig.rules[0]
      : robotsConfig.rules;
    expect(rule?.disallow).toContain("/api/");
    expect(rule?.disallow).toContain("/settings");
  });
});
