import type { MetadataRoute } from "next";

import { resolveSiteOrigin } from "@/lib/seo/structuredData";

export default function robots(): MetadataRoute.Robots {
  const origin = resolveSiteOrigin();
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/settings",
          "/import",
          "/onboarding",
          "/challenges",
          "/list/new",
        ],
      },
    ],
    sitemap: `${origin}/sitemap.xml`,
  };
}
