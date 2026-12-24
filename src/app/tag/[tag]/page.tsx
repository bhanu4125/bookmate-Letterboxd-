import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { BookPosterCard } from "@/components/book/BookPosterCard";
import { ReviewCard } from "@/components/log/ReviewCard";
import {
  getTagBrowseData,
  isValidTagSlug,
  normalizeTagSlug,
} from "@/lib/services/tagService";
import { coverUrl } from "@/lib/utils/coverUrl";

export const dynamic = "force-dynamic";

interface TagPageProps {
  params: { tag: string };
}

export async function generateMetadata({
  params,
}: TagPageProps): Promise<Metadata> {
  const tag = normalizeTagSlug(params.tag);
  return {
    title: `#${tag}`,
    description: `Books and reviews tagged #${tag} on Bookmate.`,
  };
}

export default async function TagPage({ params }: TagPageProps) {
  const tag = normalizeTagSlug(params.tag);
  if (!isValidTagSlug(tag)) {
    notFound();
  }

  const data = await getTagBrowseData(tag);

  return (
    <main className="mx-auto w-full max-w-6xl space-y-8 px-4 py-8">
      <header className="border-b border-hairline pb-4">
        <p className="micro-label text-ink-muted">
          <Link href="/books" className="hover:text-accent-blue">
            Browse
          </Link>{" "}
          / Tag
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold text-ink">
          #{data.tag}
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          {data.books.length} catalog {data.books.length === 1 ? "book" : "books"} ·{" "}
          {data.reviews.length} {data.reviews.length === 1 ? "review" : "reviews"}
        </p>
      </header>

      {data.books.length > 0 ? (
        <section className="space-y-3">
          <h2 className="micro-label text-ink-muted">Catalog Books</h2>
          <ol className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
            {data.books.map((book) => (
              <li key={book.workId}>
                <BookPosterCard
                  workId={book.workId}
                  title={book.title}
                  author={book.authors[0] ?? null}
                  coverUrl={book.coverImageUrl ?? coverUrl(book.coverIds[0] ?? null, "M")}
                  year={book.firstPublishYear}
                />
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {data.reviews.length > 0 ? (
        <section className="space-y-3">
          <h2 className="micro-label text-ink-muted">Tagged Reviews</h2>
          <div className="space-y-4">
            {data.reviews.map((review) => (
              <ReviewCard key={review.id} review={review} />
            ))}
          </div>
        </section>
      ) : null}

      {data.books.length === 0 && data.reviews.length === 0 ? (
        <div className="rounded border border-hairline bg-surface p-10 text-center">
          <p className="font-serif text-xl text-ink">
            No books or reviews tagged #{data.tag} yet
          </p>
          <Link
            href="/books"
            className="micro-label mt-4 inline-block text-accent-blue hover:underline"
          >
            Explore the catalog →
          </Link>
        </div>
      ) : null}
    </main>
  );
}
