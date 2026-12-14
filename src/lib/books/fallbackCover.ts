/**
 * Typographic fallback covers for books with no artwork in any source.
 *
 * Deterministic by title: the same book always renders the same cover, so
 * a shelf of cover-less books still reads as a designed set rather than a
 * grid of grey boxes. Pure logic here; rendering lives in
 * `src/components/book/FallbackCover.tsx`.
 */

/** Dark editorial palettes drawn strictly from the Letterboxd tokens. */
export interface FallbackPalette {
  background: string;
  surface: string;
  accent: string;
  text: string;
  muted: string;
}

export const FALLBACK_PALETTES: FallbackPalette[] = [
  { background: "#1F262E", surface: "#2C3440", accent: "#00E054", text: "#FFFFFF", muted: "#99AABB" },
  { background: "#232A33", surface: "#2C3440", accent: "#FF8000", text: "#FFFFFF", muted: "#99AABB" },
  { background: "#1B2430", surface: "#2C3440", accent: "#40BCF4", text: "#FFFFFF", muted: "#99AABB" },
  { background: "#2C3440", surface: "#384250", accent: "#00E054", text: "#FFFFFF", muted: "#99AABB" },
  { background: "#1F262E", surface: "#384250", accent: "#FF8000", text: "#FFFFFF", muted: "#99AABB" },
  { background: "#14181C", surface: "#1F262E", accent: "#40BCF4", text: "#FFFFFF", muted: "#99AABB" },
];

/** Everything the fallback renderer needs, derived from title + author. */
export interface FallbackCoverSpec {
  title: string;
  author: string | null;
  /** Balanced title lines wrapped to the poster width. */
  titleLines: string[];
  palette: FallbackPalette;
  paletteIndex: number;
}

/** FNV-1a hash — tiny, deterministic, no dependencies. */
export function hashString(value: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

/**
 * Greedy word wrap for poster titles.
 *
 * Words longer than a line are hard-split so a single long word (looking
 * at you, *Supercalifragilistic*) can never overflow the 2:3 frame.
 */
export function wrapTitle(title: string, maxCharsPerLine = 12): string[] {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return ["Untitled"];
  }

  const lines: string[] = [];
  let current = "";

  const pushLongWord = (word: string): void => {
    let rest = word;
    while (rest.length > maxCharsPerLine) {
      lines.push(rest.slice(0, maxCharsPerLine));
      rest = rest.slice(maxCharsPerLine);
    }
    current = rest;
  };

  for (const word of words) {
    if (word.length > maxCharsPerLine) {
      if (current !== "") {
        lines.push(current);
        current = "";
      }
      pushLongWord(word);
      continue;
    }
    const candidate = current === "" ? word : `${current} ${word}`;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current !== "") {
    lines.push(current);
  }

  return lines.length > 0 ? lines : ["Untitled"];
}

/** Builds the deterministic fallback spec for a title/author pair. */
export function fallbackCoverSpec(
  title: string,
  author: string | null | undefined,
): FallbackCoverSpec {
  const cleanTitle = title.trim() === "" ? "Untitled" : title.trim();
  const cleanAuthor =
    typeof author === "string" && author.trim() !== "" ? author.trim() : null;
  const paletteIndex =
    hashString(`${cleanTitle}|${cleanAuthor ?? ""}`) % FALLBACK_PALETTES.length;
  const palette = FALLBACK_PALETTES[paletteIndex] ?? FALLBACK_PALETTES[0];

  return {
    title: cleanTitle,
    author: cleanAuthor,
    titleLines: wrapTitle(cleanTitle),
    palette: palette as FallbackPalette,
    paletteIndex,
  };
}
