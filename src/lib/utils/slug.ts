import { normalizeUsername } from "@/lib/services/authService";

/**
 * Derives a provisional username from an OAuth display name or email
 * local-part.
 *
 * Strips everything outside `[a-z0-9_]`, caps at the 24-char username limit,
 * and falls back to a stable prefixed handle when the input is too short —
 * so Google and GitHub sign-ins always produce a valid, claimable handle.
 */
export function slugifyHandle(raw: string | null | undefined): string {
  const slug = normalizeUsername(raw ?? "")
    .replace(/[^a-z0-9_]+/g, "")
    .slice(0, 24);

  if (slug.length >= 3) {
    return slug;
  }

  const fallback = `reader_${slug}`.slice(0, 24);
  return fallback.length >= 3 ? fallback : "reader_user";
}

/**
 * Derives a URL slug from a list title: lowercase kebab-case, accents
 * folded via NFD decomposition, punctuation dropped, capped at 60
 * characters. Falls back to `"list"` for empty results.
 */
export function slugifyTitle(raw: string): string {
  const slug = raw
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  return slug === "" ? "list" : slug;
}
