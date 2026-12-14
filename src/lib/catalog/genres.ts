/**
 * The genre vocabulary shared by onboarding, browse filters, and taste
 * matching. Slugs are the stored value; labels are what members read.
 */

export interface Genre {
  slug: string;
  label: string;
}

/** Most genres a single member may follow. */
export const MAX_GENRES = 10;

export const GENRES: Genre[] = [
  { slug: "fiction", label: "Fiction" },
  { slug: "literary-fiction", label: "Literary Fiction" },
  { slug: "fantasy", label: "Fantasy" },
  { slug: "science-fiction", label: "Science Fiction" },
  { slug: "mystery", label: "Mystery" },
  { slug: "thriller", label: "Thriller" },
  { slug: "horror", label: "Horror" },
  { slug: "romance", label: "Romance" },
  { slug: "historical-fiction", label: "Historical Fiction" },
  { slug: "adventure", label: "Adventure" },
  { slug: "classics", label: "Classics" },
  { slug: "contemporary", label: "Contemporary" },
  { slug: "young-adult", label: "Young Adult" },
  { slug: "middle-grade", label: "Middle Grade" },
  { slug: "childrens", label: "Children's" },
  { slug: "graphic-novels", label: "Graphic Novels" },
  { slug: "poetry", label: "Poetry" },
  { slug: "essays", label: "Essays" },
  { slug: "biography", label: "Biography" },
  { slug: "memoir", label: "Memoir" },
  { slug: "history", label: "History" },
  { slug: "science", label: "Science" },
  { slug: "nature", label: "Nature" },
  { slug: "philosophy", label: "Philosophy" },
  { slug: "psychology", label: "Psychology" },
  { slug: "self-help", label: "Self Help" },
  { slug: "business", label: "Business" },
  { slug: "politics", label: "Politics" },
  { slug: "religion", label: "Religion" },
  { slug: "true-crime", label: "True Crime" },
  { slug: "travel", label: "Travel" },
  { slug: "food", label: "Food" },
  { slug: "sports", label: "Sports" },
  { slug: "art", label: "Art" },
  { slug: "music", label: "Music" },
  { slug: "technology", label: "Technology" },
];

/** Every valid genre slug, for validation and lookups. */
export const GENRE_SLUGS: readonly string[] = GENRES.map((genre) => genre.slug);

const LABEL_BY_SLUG = new Map(GENRES.map((genre) => [genre.slug, genre.label]));

/** Display label for a stored slug, falling back to the raw slug. */
export function genreLabel(slug: string): string {
  return LABEL_BY_SLUG.get(slug) ?? slug;
}

/** True when `slug` is part of the genre vocabulary. */
export function isGenreSlug(slug: string): boolean {
  return LABEL_BY_SLUG.has(slug);
}
