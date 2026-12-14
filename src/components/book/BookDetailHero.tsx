import Link from "next/link";

import { resolveCover } from "@/lib/books/coverResolver";
import type { UnifiedBook } from "@/lib/books/types";
import { formatAverageRating } from "@/lib/utils/rating";
import { BookPosterCard } from "./BookPosterCard";
import { RatingStars } from "./RatingStars";

export interface BookDetailHeroProps {
  book: UnifiedBook;
  /** Community average (0–5); the poster card shows it as `4.3★`. */
  averageRating?: number | null;
  ratingsCount?: number | null;
}

/** URL slug for a display category, for browse-filter links. */
export function slugifyCategory(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Backdrop hero for the book detail page, Letterboxd-style: the cover
 * blown up and blurred behind a gradient that falls into the canvas,
 * poster at left, serif title and metadata at right.
 */
export function BookDetailHero({
  book,
  averageRating,
  ratingsCount,
}: BookDetailHeroProps) {
  const cover = resolveCover(
    {
      coverIds: book.coverIds,
      thumbnailUrl: book.googleThumbnailUrl ?? book.coverImageUrl,
      isbn13: book.isbn13,
      isbn10: book.isbn10,
    },
    "L",
  ).url;

  const metaBits = [
    book.firstPublishYear !== null ? String(book.firstPublishYear) : null,
    book.pageCount !== null ? `${book.pageCount.toLocaleString()} pages` : null,
    book.editionCount !== null
      ? `${book.editionCount.toLocaleString()} editions`
      : null,
  ].filter((bit): bit is string => bit !== null);

  return (
    <section className="relative overflow-hidden rounded-md">
      {cover !== null ? (
        <div aria-hidden="true" className="absolute inset-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={cover}
            alt=""
            className="h-full w-full scale-110 object-cover opacity-45 blur-md"
          />
          <span
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(to bottom, rgba(20,24,28,0.35) 0%, rgba(20,24,28,0.72) 55%, #14181C 96%)",
            }}
          />
        </div>
      ) : (
        <div aria-hidden="true" className="absolute inset-0 bg-surface" />
      )}

      <div className="relative flex flex-col gap-6 p-5 sm:flex-row sm:p-8">
        <div className="w-40 shrink-0 sm:w-52">
          <BookPosterCard
            workId={book.workId}
            title={book.title}
            author={book.authors[0] ?? null}
            coverUrl={cover}
            rating={averageRating ?? null}
          />
        </div>

        <div className="flex min-w-0 flex-1 flex-col justify-end gap-3">
          <p className="micro-label text-accent-blue">Book</p>

          <h1 className="display text-4xl font-semibold leading-tight text-ink sm:text-5xl">
            {book.title}
          </h1>

          {book.subtitle !== null ? (
            <p className="font-display text-lg italic text-ink-muted">
              {book.subtitle}
            </p>
          ) : null}

          {book.authors.length > 0 ? (
            <p className="prose-body text-ink-body">
              by{" "}
              {book.authors.map((author, index) => (
                <span key={author}>
                  {index > 0 ? ", " : ""}
                  <span className="font-semibold text-accent-blue">
                    {author}
                  </span>
                </span>
              ))}
            </p>
          ) : null}

          {metaBits.length > 0 ? (
            <p className="micro-label tabular">{metaBits.join(" · ")}</p>
          ) : null}

          {averageRating !== null && averageRating !== undefined ? (
            <p className="flex items-center gap-2">
              <RatingStars value={averageRating} readOnly size="sm" />
              <span className="tabular font-sans text-sm font-semibold text-accent-green">
                {formatAverageRating(averageRating)}
              </span>
              {ratingsCount !== null && ratingsCount !== undefined ? (
                <span className="tabular font-sans text-xs text-ink-muted">
                  {ratingsCount.toLocaleString()}{" "}
                  {ratingsCount === 1 ? "rating" : "ratings"}
                </span>
              ) : null}
            </p>
          ) : null}

          {book.firstSentence !== null ? (
            <blockquote className="border-l-2 border-accent-green pl-3 font-display text-base italic text-ink-body">
              “{book.firstSentence}”
            </blockquote>
          ) : null}

          {book.categories.length > 0 ? (
            <ul aria-label="Genres and subjects" className="flex flex-wrap gap-1.5">
              {book.categories.slice(0, 6).map((category) => (
                <li key={category}>
                  <Link
                    href={`/books?genre=${encodeURIComponent(slugifyCategory(category))}`}
                    className="inline-block rounded-full border border-hairline bg-canvas/70 px-2.5 py-1 font-sans text-[11px] font-medium text-ink-body transition-colors duration-fast ease-bm hover:border-accent-blue hover:text-accent-blue"
                  >
                    {category}
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </section>
  );
}
