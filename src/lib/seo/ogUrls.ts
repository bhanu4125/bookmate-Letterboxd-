/**
 * Dynamic Open Graph image URL helpers for books and curated lists.
 */

export function bookOgImagePath(workId: string): string {
  return `/api/og/book/${encodeURIComponent(workId)}`;
}

export function listOgImagePath(slug: string): string {
  return `/api/og/list/${encodeURIComponent(slug)}`;
}

export function resolveOgUrl(
  relativePath: string,
  siteUrl?: string | null,
): string {
  const raw =
    siteUrl ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    process.env.AUTH_URL ??
    null;
  if (!raw || raw.trim() === "") return relativePath;
  return `${raw.replace(/\/+$/, "")}${relativePath}`;
}
