/**
 * Canonical Letterboxd theme tokens as plain values, for use outside CSS
 * (canvas painting, OG image generation, charts, tests).
 *
 * Keep in sync with the CSS custom properties in `src/app/globals.css`.
 */
export const themeColors = {
  /** Primary canvas background — deep charcoal slate. */
  canvas: "#14181C",
  /** Elevated surface / cards / modals. */
  surface: "#1F262E",
  /** Raised surface (headers, nested cards). */
  surfaceRaised: "#2C3440",
  /** Hover / active surface. */
  surfaceHover: "#384250",

  /** Signature green — read status, primary CTAs, half-star highlights. */
  green: "#00E054",
  /** Warm orange — likes, warm badges. */
  orange: "#FF8000",
  /** Sky blue — links, list highlights, active tabs. */
  blue: "#40BCF4",

  /** Headings. */
  ink: "#FFFFFF",
  /** Body / review copy. */
  inkBody: "#99AABB",
  /** Metadata, timestamps, section headers. */
  inkMuted: "#678899",

  /** Hairline border color. */
  hairline: "#2C3440",
} as const;

export type ThemeColorName = keyof typeof themeColors;

/** All color values, in declaration order. */
export const themeColorValues: readonly (typeof themeColors)[ThemeColorName][] =
  Object.values(themeColors);
