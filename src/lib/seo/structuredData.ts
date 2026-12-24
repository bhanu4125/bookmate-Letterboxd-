/**
 * Script-safe JSON-LD structured data builders for Bookmate SEO.
 */

export function resolveSiteOrigin(siteUrl?: string | null): string {
  const raw =
    siteUrl ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    process.env.AUTH_URL ??
    "https://bookmate.app";
  return raw.replace(/\/+$/, "");
}

/** Escapes `<` so inline `<script type="application/ld+json">` never breaks out. */
export function safeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

export function websiteJsonLd(siteUrl?: string | null) {
  const origin = resolveSiteOrigin(siteUrl);
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Bookmate",
    url: origin,
    potentialAction: {
      "@type": "SearchAction",
      target: `${origin}/books?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };
}

export function personJsonLd(
  username: string,
  name: string,
  bio: string,
  siteUrl?: string | null,
) {
  const origin = resolveSiteOrigin(siteUrl);
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: name.trim() || username,
    alternateName: `@${username}`,
    description: bio.trim() || undefined,
    url: `${origin}/${username}`,
  };
}

export function listJsonLd(
  title: string,
  slug: string,
  items: readonly { workId: string; title: string }[],
  siteUrl?: string | null,
) {
  const origin = resolveSiteOrigin(siteUrl);
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: title,
    url: `${origin}/list/${slug}`,
    numberOfItems: items.length,
    itemListElement: items.slice(0, 50).map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.title,
      url: `${origin}/book/${item.workId}`,
    })),
  };
}
