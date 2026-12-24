import { ImageResponse } from "next/og";

import { SEED_CATALOG } from "@/lib/db/seedCatalog";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: { params: { workId: string } },
) {
  const { workId } = context.params;
  const seed = SEED_CATALOG.find((b) => b.workId === workId);
  const url = new URL(request.url);
  const title = url.searchParams.get("title") ?? seed?.title ?? workId;
  const author =
    url.searchParams.get("author") ??
    seed?.authors.join(", ") ??
    "Bookmate Catalog";
  const year =
    url.searchParams.get("year") ??
    (seed?.firstPublishYear ? String(seed.firstPublishYear) : "");

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#14181C",
          color: "#FFFFFF",
          padding: "56px 64px",
          borderTop: "6px solid #00E054",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            color: "#99AABB",
            fontSize: "20px",
            letterSpacing: "0.14em",
            textTransform: "uppercase",
          }}
        >
          <span>BOOKMATE</span>
          <span>{workId}</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div
            style={{
              fontSize: "64px",
              fontWeight: 700,
              lineHeight: 1.1,
              color: "#FFFFFF",
            }}
          >
            {title.slice(0, 80)}
          </div>
          <div style={{ fontSize: "30px", color: "#99AABB" }}>
            {author}
            {year ? ` · ${year}` : ""}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            fontSize: "22px",
            color: "#00E054",
          }}
        >
          <span>●</span>
          <span>Log, rate, and review on Bookmate</span>
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
