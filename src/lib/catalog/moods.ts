/**
 * Mood vocabulary for browse filters.
 *
 * A mood matches a book when any of its genres appears in the book's
 * genres/subjects, or any keyword appears in its subjects — the same
 * normalized comparison the browse service uses for genre filters.
 */

export interface Mood {
  slug: string;
  label: string;
  blurb: string;
  /** Genre slugs (from the shared vocabulary) that signal this mood. */
  genres: string[];
  /** Subject keywords that also signal this mood. */
  keywords: string[];
}

export const MOODS: Mood[] = [
  {
    slug: "uplifting",
    label: "Uplifting",
    blurb: "Warm, hopeful reads",
    genres: ["contemporary", "romance", "young-adult"],
    keywords: ["friendship", "hope", "family"],
  },
  {
    slug: "dark",
    label: "Dark",
    blurb: "Bleak and unsettling",
    genres: ["horror", "thriller", "true-crime"],
    keywords: ["death", "murder", "war", "dark"],
  },
  {
    slug: "thought-provoking",
    label: "Thought-Provoking",
    blurb: "Ideas to sit with",
    genres: ["philosophy", "literary-fiction", "science-fiction", "history"],
    keywords: ["existential", "society", "politics", "religion"],
  },
  {
    slug: "fast-paced",
    label: "Fast-Paced",
    blurb: "Page-turners",
    genres: ["thriller", "adventure", "mystery"],
    keywords: ["quest", "escape", "chase", "spy"],
  },
  {
    slug: "emotional",
    label: "Emotional",
    blurb: "Bring tissues",
    genres: ["romance", "literary-fiction", "memoir"],
    keywords: ["love", "loss", "grief", "family"],
  },
  {
    slug: "magical",
    label: "Magical",
    blurb: "Otherworldly escapes",
    genres: ["fantasy", "young-adult"],
    keywords: ["magic", "wizards", "dragons", "supernatural"],
  },
];

const MOOD_BY_SLUG = new Map(MOODS.map((mood) => [mood.slug, mood]));

/** Looks up a mood by slug, or `undefined` when unknown. */
export function moodBySlug(slug: string): Mood | undefined {
  return MOOD_BY_SLUG.get(slug);
}

/** Normalizes a genre/subject string for comparison. */
export function filterKey(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * True when a book's genre/subject keys intersect the mood's signals.
 * `values` is the union of the book's genres, categories, and subjects.
 */
export function moodMatchesBook(
  mood: Mood,
  values: readonly string[],
): boolean {
  const keys = new Set(values.map(filterKey));
  return (
    mood.genres.some((genre) => keys.has(filterKey(genre))) ||
    mood.keywords.some((keyword) => keys.has(filterKey(keyword)))
  );
}
