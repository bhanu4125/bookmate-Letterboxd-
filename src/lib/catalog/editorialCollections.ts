import type { UnifiedBook } from "@/lib/books/types";
import { SEED_CATALOG } from "@/lib/db/seedCatalog";

export interface EditorialCollection {
  slug: string;
  title: string;
  subtitle: string;
  books: UnifiedBook[];
}

interface CollectionDef {
  slug: string;
  title: string;
  subtitle: string;
  workIds: string[];
}

const DEFINITIONS: readonly CollectionDef[] = [
  {
    slug: "essential-sci-fi",
    title: "Essential Science Fiction",
    subtitle: "World-spanning classics from Arrakis to deep space.",
    workIds: ["OL893414W", "OL1168083W", "OL64365W", "OL103123W", "OL21745884W"],
  },
  {
    slug: "timeless-classics",
    title: "Timeless Classics",
    subtitle: "Enduring nineteenth- and twentieth-century masterworks.",
    workIds: ["OL66554W", "OL3140822W", "OL468431W", "OL1095427W", "OL102749W"],
  },
  {
    slug: "page-turning-mysteries",
    title: "Page-Turning Mysteries & Thrillers",
    subtitle: "Unreliable narrators and taut late-night reads.",
    workIds: ["OL16239762W", "OL19096402W", "OL18766691W"],
  },
];

export function getEditorialCollections(
  catalog: readonly UnifiedBook[] = SEED_CATALOG,
): EditorialCollection[] {
  const byWork = new Map<string, UnifiedBook>();
  for (const book of catalog) byWork.set(book.workId, book);

  return DEFINITIONS.map((def) => ({
    slug: def.slug,
    title: def.title,
    subtitle: def.subtitle,
    books: def.workIds
      .map((id) => byWork.get(id))
      .filter((b): b is UnifiedBook => b !== undefined),
  }));
}

export function getEditorialCollectionBySlug(
  slug: string,
  catalog: readonly UnifiedBook[] = SEED_CATALOG,
): EditorialCollection | null {
  const norm = slug.trim().toLowerCase();
  return getEditorialCollections(catalog).find((c) => c.slug === norm) ?? null;
}
