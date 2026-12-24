/**
 * Standardized HTTP Cache-Control headers for Bookmate routes.
 */

export const CACHE_CONTROL_PRESETS = {
  catalog: "public, max-age=300, stale-while-revalidate=600",
  short: "public, max-age=60, stale-while-revalidate=120",
  privateNoStore: "private, no-store, max-age=0",
} as const;

export type CachePreset = keyof typeof CACHE_CONTROL_PRESETS;

export function cacheControlHeaders(preset: CachePreset): Record<string, string> {
  return {
    "Cache-Control": CACHE_CONTROL_PRESETS[preset],
  };
}
