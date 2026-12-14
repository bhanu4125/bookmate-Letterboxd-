import { Inter, Newsreader } from "next/font/google";

/**
 * Geometric sans for UI chrome, labels, and metadata.
 */
export const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
  weight: ["400", "500", "600", "700"],
});

/**
 * High-contrast serif for book titles, editorial review headers, and pull quotes.
 */
export const newsreader = Newsreader({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-newsreader",
  style: ["normal", "italic"],
  weight: ["400", "500", "600", "700"],
});

/** Combined font variable string for the root element. */
export const fontVariables = `${inter.variable} ${newsreader.variable}`;
