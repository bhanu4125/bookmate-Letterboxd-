import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { BookPosterCard } from "@/components/book/BookPosterCard";
import { getSessionOrNull } from "@/lib/auth/guards";
import { toSessionUser } from "@/lib/auth/sessionUser";
import { getAuthorPageData } from "@/lib/services/authorService";
import { listLogsForUser } from "@/lib/services/readingLogService";
import { coverUrl } from "@/lib/utils/coverUrl";

export const dynamic = "force-dynamic";

interface AuthorPageProps {
  params: { slug: string };
}

export async function generateMetadata({
  params,
}: AuthorPageProps): Promise<Metadata> {
  const { author } = getAuthorPageData(params.slug);
  if (!author) return { title: "Author Not Found" };
  return {
    title: author.name,
    description: `Explore ${author.booksCount} catalog works by ${author.name} on Bookmate.`,
  };
}

export default async function AuthorDetailPage({ params }: AuthorPageProps) {
  const viewer = toSessionUser(await getSessionOrNull());
  const readIds = new Set<string>();
  if (viewer) {
    const logs = await listLogsForUser(viewer.id, { limit: 1000 });
    for (const log of logs) readIds.add(log.workId);
  }

  const { author, readCount, completionPercent } = getAuthorPageData(
    params.slug,
    readIds,
  );
  if (!author) {
    notFound();
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8">
      <header className="border-b border-hairline pb-5">
        <p className="micro-label text-ink-muted">
          <Link href="/books" className="hover:text-accent-blue">
            Catalog
          </Link>{" "}
          / Author
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold text-ink">
          {author.name}
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          {author.booksCount} {author.booksCount === 1 ? "work" : "works"} in catalog
          {viewer ? ` · You've read ${readCount} (${completionPercent}%)` : ""}
        </p>
        {author.genres.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {author.genres.map((genre) => (
              <Link
                key={genre}
                href={`/books?genre=${encodeURIComponent(genre)}`}
                className="micro-label rounded border border-hairline bg-surface px-2.5 py-1 capitalize text-ink-muted hover:text-accent-blue"
              >
                {genre.replace(/-/g, " ")}
              </Link>
            ))}
          </div>
        ) : null}
      </header>

      <ol className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6">
        {author.works.map((book) => (
          <li key={book.workId}>
            <BookPosterCard
              workId={book.workId}
              title={book.title}
              author={author.name}
              coverUrl={book.coverImageUrl ?? coverUrl(book.coverIds[0] ?? null, "M")}
              year={book.firstPublishYear}
              watched={readIds.has(book.workId)}
            />
          </li>
        ))}
      </ol>
    </main>
  );
}
