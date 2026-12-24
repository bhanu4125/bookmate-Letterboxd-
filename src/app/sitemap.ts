import type { MetadataRoute } from "next";

import { SEED_CATALOG } from "@/lib/db/seedCatalog";
import { resolveSiteOrigin } from "@/lib/seo/structuredData";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = resolveSiteOrigin();
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${origin}/`, lastModified: now, changeFrequency: "daily", priority: 1.0 },
    { url: `${origin}/books`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${origin}/lists`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${origin}/members`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
  ];

  const bookRoutes: MetadataRoute.Sitemap = SEED_CATALOG.map((book) => ({
    url: `${origin}/book/${book.workId}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  return [...staticRoutes, ...bookRoutes];
}
