import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { BookPosterCard } from "@/components/book/BookPosterCard";
import { RatingStars } from "@/components/book/RatingStars";
import { getSessionOrNull } from "@/lib/auth/guards";
import { toSessionUser } from "@/lib/auth/sessionUser";
import { isDatabaseConfigured } from "@/lib/db/config";
import { isValidDiaryUsername } from "@/lib/services/diaryService";
import {
  getLibraryPageData,
  librarySortLinks,
  parseLibrarySort,
  parseMinRating,
} from "@/lib/services/libraryService";

/**
 * Profile library page — `/[username]/books`.
 *
 * Every distinct work the member has read, collapsed from their
 * diary (re-reads count once, with a ×N badge), sortable by recency,
 * title, rating, or year, with a minimum-rating filter.
 */

export const dynamic = "force-dynamic";

interface LibraryPageProps {
  params: { username: string };
  searchParams?: {
    sort?: string | string[];
    minRating?: string | string[];
    q?: string | string[];
  };
}

export async function generateMetadata({ params }: LibraryPageProps): Promise<Metadata> {
  return {
    title: `${params.username}'s Books`,
    description: `Every book ${params.username} has read and rated on Bookmate.`,
  };
}

const firstParam = (v: string | string[] | undefined) =>
  Array.isArray(v) ? v[0] : v;

export default async function LibraryPage({ params, searchParams }: LibraryPageProps) {
  const username = params.username;
  if (!isValidDiaryUsername(username)) {
    notFound();
  }

  const viewer = toSessionUser(await getSessionOrNull());
  const sort = parseLibrarySort(searchParams?.sort);
  const minRating = parseMinRating(searchParams?.minRating);
  const query = firstParam(searchParams?.q) ?? "";

  const data = await getLibraryPageData(username, viewer, { sort, minRating, query });

  if (!data.userFound && isDatabaseConfigured) {
    notFound();
  }

  const sortLinks = librarySortLinks(username, sort, minRating);
  const hasFilters = minRating > 0 || query.trim() !== "";

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6">
      <header className="border-b border-hairline pb-4">
        <p className="micro-label text-ink-muted">
          <Link href={`/${username}`} className="hover:text-accent-blue">
            {username}
          </Link>{" "}
          / Books
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold text-ink">
          {username}&rsquo;s Library
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          {data.totalWorks} {data.totalWorks === 1 ? "book" : "books"} · {data.totalReads}{" "}
          {data.totalReads === 1 ? "read" : "reads"}
          {hasFilters ? ` · showing ${data.entries.length}` : ""}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <nav aria-label="Sort library" className="flex flex-wrap gap-1">
            {sortLinks.map((link) => (
              <Link
                key={link.sort}
                href={link.href}
                aria-current={link.active ? "page" : undefined}
                className={`micro-label rounded px-2.5 py-1.5 transition-colors duration-fast ${
                  link.active
                    ? "bg-surface-hover text-accent-blue"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <span className="ml-auto flex items-center gap-1" aria-label="Minimum rating filter">
            {[0, 3, 4, 4.5].map((value) => {
              const href =
                value === 0
                  ? `/${username}/books?sort=${sort}`
                  : `/${username}/books?sort=${sort}&minRating=${value}`;
              const active = minRating === value;
              return (
                <Link
                  key={value}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`rounded border px-2 py-1 text-xs tabular-nums transition-colors duration-fast ${
                    active
                      ? "border-accent-green text-accent-green"
                      : "border-hairline text-ink-muted hover:text-ink"
                  }`}
                >
                  {value === 0 ? "Any rating" : `${value}★+`}
                </Link>
              );
            })}
          </span>
        </div>
      </header>

      {data.entries.length === 0 ? (
        <div className="mt-8 rounded border border-hairline bg-surface p-10 text-center">
          <p className="font-serif text-xl text-ink">
            {hasFilters ? "No books match those filters" : "No books logged yet"}
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
            {hasFilters
              ? "Try a different rating floor or clear the search."
              : "Books this member logs in their diary will gather here."}
          </p>
          {hasFilters ? (
            <Link
              href={`/${username}/books`}
              className="mt-4 inline-block micro-label text-accent-blue hover:text-ink"
            >
              Clear filters
            </Link>
          ) : null}
        </div>
      ) : (
        <ol className="mt-6 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {data.entries.map((entry) => (
            <li key={entry.workId}>
              <BookPosterCard
                workId={entry.workId}
                title={entry.title}
                author={entry.authors[0] ?? null}
                coverUrl={entry.coverImageUrl}
                year={entry.firstPublishYear}
                rating={entry.rating}
                badge={
                  entry.readCount > 1 ? (
                    <span className="rounded-sm bg-canvas/85 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-accent-blue">
                      ×{entry.readCount}
                    </span>
                  ) : entry.liked ? (
                    <span aria-label="Liked" className="text-accent-orange">♥</span>
                  ) : undefined
                }
              />
              {entry.rating !== null ? (
                <span className="mt-1 block">
                  <RatingStars value={entry.rating} readOnly size="sm" label={`Rated ${entry.rating} stars`} />
                </span>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </main>
  );
}
