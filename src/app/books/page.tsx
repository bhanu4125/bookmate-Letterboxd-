import type { Metadata } from "next";
import Link from "next/link";

import { resolveCover } from "@/lib/books/coverResolver";
import { MOODS } from "@/lib/catalog/moods";
import { GENRE_FILTER_OPTIONS, browseBooks, parseBrowseFilters } from "@/lib/services/browseService";
import { BookPosterCardInteractive } from "@/components/book/BookPosterCardInteractive";

export const runtime = "nodejs";

/** Filter combinations are unbounded — always rendered per request. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Browse books",
  description:
    "Browse the Bookmate catalog by decade, genre, mood, and community rating.",
};

interface BrowsePageProps {
  searchParams: Record<string, string | string[] | undefined>;
}

const selectClass =
  "w-full rounded border border-hairline bg-surface px-2.5 py-2 font-sans text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-blue";

function FilterField({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="micro-label">{label}</span>
      {children}
    </label>
  );
}

export default async function BrowsePage({ searchParams }: BrowsePageProps) {
  const filters = parseBrowseFilters(searchParams);
  const result = await browseBooks(filters);
  const { books, decades, activeFilterCount } = result;

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="display text-4xl font-semibold">Browse books</h1>
          <p className="micro-label tabular mt-2">
            {books.length} {books.length === 1 ? "book" : "books"}
            {activeFilterCount > 0 ? ` · ${activeFilterCount} filters` : ""}
          </p>
        </div>
        {activeFilterCount > 0 ? (
          <Link
            href="/books"
            className="micro-label text-accent-orange transition-colors duration-fast ease-bm hover:text-ink"
          >
            Clear all filters
          </Link>
        ) : null}
      </header>

      <form
        method="get"
        action="/books"
        className="mt-6 grid grid-cols-2 gap-3 rounded-md border border-hairline bg-surface p-4 sm:grid-cols-3 lg:grid-cols-6"
      >
        <FilterField label="Search">
          <input
            type="search"
            name="q"
            defaultValue={filters.query}
            placeholder="Title or author"
            className={selectClass}
          />
        </FilterField>

        <FilterField label="Genre">
          <select name="genre" defaultValue={filters.genre ?? ""} className={selectClass}>
            <option value="">All genres</option>
            {GENRE_FILTER_OPTIONS.map((genre) => (
              <option key={genre.slug} value={genre.slug}>
                {genre.label}
              </option>
            ))}
          </select>
        </FilterField>

        <FilterField label="Decade">
          <select name="decade" defaultValue={filters.decade ?? ""} className={selectClass}>
            <option value="">Any decade</option>
            {decades.map((decade) => (
              <option key={decade} value={decade}>
                {decade}s
              </option>
            ))}
          </select>
        </FilterField>

        <FilterField label="Mood">
          <select name="mood" defaultValue={filters.mood ?? ""} className={selectClass}>
            <option value="">Any mood</option>
            {MOODS.map((mood) => (
              <option key={mood.slug} value={mood.slug}>
                {mood.label}
              </option>
            ))}
          </select>
        </FilterField>

        <FilterField label="Min rating">
          <select
            name="minRating"
            defaultValue={filters.minRating > 0 ? String(filters.minRating) : ""}
            className={selectClass}
          >
            <option value="">Any rating</option>
            <option value="3.5">3.5★ &amp; up</option>
            <option value="4">4.0★ &amp; up</option>
            <option value="4.5">4.5★ &amp; up</option>
          </select>
        </FilterField>

        <FilterField label="Sort">
          <select name="sort" defaultValue={filters.sort} className={selectClass}>
            <option value="title">Title A–Z</option>
            <option value="year-desc">Newest first</option>
            <option value="year-asc">Oldest first</option>
            <option value="rating-desc">Top rated</option>
          </select>
        </FilterField>

        <div className="col-span-full flex items-center gap-3 sm:col-span-1 lg:col-span-6">
          <button
            type="submit"
            className="rounded bg-accent-green px-4 py-2 font-sans text-sm font-semibold text-[#14181C] transition-opacity duration-fast ease-bm hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-blue"
          >
            Apply filters
          </button>
          {activeFilterCount > 0 ? (
            <span className="micro-label">
              Tip: combine decade + genre to narrow the shelves
            </span>
          ) : null}
        </div>
      </form>

      {books.length === 0 ? (
        <div className="mt-10 rounded-md border border-dashed border-hairline px-4 py-14 text-center">
          <p className="display text-xl font-medium text-ink">
            Nothing on this shelf matches
          </p>
          <p className="prose-body mx-auto mt-2 max-w-md text-ink-muted">
            Try a different decade, genre, or mood — or clear the filters to
            see the whole catalog again.
          </p>
          <Link
            href="/books"
            className="micro-label mt-4 inline-block text-accent-blue hover:text-ink"
          >
            Clear all filters
          </Link>
        </div>
      ) : (
        <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {books.map((book) => {
            const cover = resolveCover(
              {
                coverIds: book.coverIds,
                thumbnailUrl: book.googleThumbnailUrl ?? book.coverImageUrl,
                isbn13: book.isbn13,
                isbn10: book.isbn10,
              },
              "M",
            ).url;
            return (
              <li key={book.workId}>
                <BookPosterCardInteractive
                  workId={book.workId}
                  title={book.title}
                  author={book.authors[0] ?? null}
                  coverUrl={cover}
                  year={book.firstPublishYear}
                  rating={book.ratingsCount > 0 ? book.averageRating : null}
                />
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
