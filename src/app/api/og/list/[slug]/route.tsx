import { ImageResponse } from "next/og";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: { params: { slug: string } },
) {
  const { slug } = context.params;
  const url = new URL(request.url);
  const title =
    url.searchParams.get("title") ??
    slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  const owner = url.searchParams.get("owner") ?? "Bookmate Member";
  const count = url.searchParams.get("count");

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
          borderTop: "6px solid #40BCF4",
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
          <span>BOOKMATE LIST</span>
          <span>{count ? `${count} BOOKS` : "CURATED"}</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            style={{
              fontSize: "60px",
              fontWeight: 700,
              lineHeight: 1.12,
              color: "#FFFFFF",
            }}
          >
            {title.slice(0, 80)}
          </div>
          <div style={{ fontSize: "28px", color: "#40BCF4" }}>
            Curated by @{owner}
          </div>
        </div>

        <div style={{ fontSize: "22px", color: "#99AABB" }}>
          Discover community book lists on Bookmate
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
