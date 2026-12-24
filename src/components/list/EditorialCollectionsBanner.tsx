import Link from "next/link";

import { BookPosterCard } from "@/components/book/BookPosterCard";
import type { EditorialCollection } from "@/lib/catalog/editorialCollections";
import { coverUrl } from "@/lib/utils/coverUrl";

export interface EditorialCollectionsBannerProps {
  collections: readonly EditorialCollection[];
}

/**
 * Curated Bookmate editorial collections showcase.
 */
export function EditorialCollectionsBanner({
  collections,
}: EditorialCollectionsBannerProps) {
  if (collections.length === 0) return null;

  return (
    <section
      aria-labelledby="editorial-collections-heading"
      className="space-y-6 rounded border border-hairline bg-surface p-6"
    >
      <div>
        <p className="micro-label text-accent-green">Curated by Bookmate</p>
        <h2
          id="editorial-collections-heading"
          className="mt-0.5 font-display text-2xl font-semibold text-ink"
        >
          Editorial Collections
        </h2>
      </div>

      <div className="space-y-6">
        {collections.map((col) => (
          <div key={col.slug} className="space-y-3 border-t border-hairline pt-4 first:border-t-0 first:pt-0">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-semibold text-ink">
                  {col.title}
                </h3>
                <p className="text-xs text-ink-muted">{col.subtitle}</p>
              </div>
              <Link
                href="/lists"
                className="micro-label text-accent-blue hover:underline"
              >
                {col.books.length} books
              </Link>
            </div>
            <ol className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {col.books.slice(0, 5).map((book) => (
                <li key={book.workId}>
                  <BookPosterCard
                    workId={book.workId}
                    title={book.title}
                    author={book.authors[0] ?? null}
                    coverUrl={
                      book.coverImageUrl ?? coverUrl(book.coverIds[0] ?? null, "M")
                    }
                    year={book.firstPublishYear}
                  />
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </section>
  );
}
