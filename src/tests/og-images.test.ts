import { describe, expect, it } from "vitest";

import { GET as GET_BOOK_OG } from "@/app/api/og/book/[workId]/route";
import { GET as GET_LIST_OG } from "@/app/api/og/list/[slug]/route";
import {
  bookOgImagePath,
  listOgImagePath,
  resolveOgUrl,
} from "@/lib/seo/ogUrls";

describe("dynamic OG image routes", () => {
  it("builds safe relative and absolute OG image URLs", () => {
    expect(bookOgImagePath("OL893414W")).toBe("/api/og/book/OL893414W");
    expect(listOgImagePath("essential sci fi")).toBe(
      "/api/og/list/essential%20sci%20fi",
    );
    expect(
      resolveOgUrl("/api/og/book/OL893414W", "https://bookmate.example/"),
    ).toBe("https://bookmate.example/api/og/book/OL893414W");
  });

  it("renders PNG ImageResponse cards for books and lists", async () => {
    const bookRes = await GET_BOOK_OG(
      new Request("https://bookmate.example/api/og/book/OL893414W"),
      { params: { workId: "OL893414W" } },
    );
    expect(bookRes.status).toBe(200);
    expect(bookRes.headers.get("content-type")).toContain("image/png");

    const listRes = await GET_LIST_OG(
      new Request(
        "https://bookmate.example/api/og/list/top-scifi?owner=bhanu&count=10",
      ),
      { params: { slug: "top-scifi" } },
    );
    expect(listRes.status).toBe(200);
    expect(listRes.headers.get("content-type")).toContain("image/png");
  });
});
