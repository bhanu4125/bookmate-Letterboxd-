import type { Metadata } from "next";
import { notFound } from "next/navigation";

import {
  bookJsonLd,
  buildBookMetadata,
  serializeJsonLd,
} from "@/lib/books/bookMetadata";
import { OpenLibraryError } from "@/lib/books/openlibrary/client";
import { getSessionOrNull } from "@/lib/auth/guards";
import { BookDetailHero } from "@/components/book/BookDetailHero";
import { EditionSelector } from "@/components/book/EditionSelector";
import { FriendsRatings } from "@/components/book/FriendsRatings";
import { RatingHistogram } from "@/components/book/RatingHistogram";
import { fetchBookDetail } from "@/lib/services/bookDetailService";

export const runtime = "nodejs";

/** Aggregated live on each request (cache-backed) — never prerendered. */
export const dynamic = "force-dynamic";

interface BookPageProps {
  params: { workId: string };
}

const WORK_ID_RE = /^OL\d+W$/;

export async function generateMetadata({
  params,
}: BookPageProps): Promise<Metadata> {
  if (!WORK_ID_RE.test(params.workId)) {
    return { title: "Book not found" };
  }
  try {
    const { book, stats } = await fetchBookDetail(params.workId);
    return buildBookMetadata(book, {
      averageRating: stats.ratingsCount > 0 ? stats.averageRating : null,
      ratingsCount: stats.ratingsCount > 0 ? stats.ratingsCount : null,
    });
  } catch {
    return { title: "Book" };
  }
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 border-b border-hairline py-2.5 last:border-b-0">
      <dt className="micro-label">{label}</dt>
      <dd className="font-sans text-sm text-ink-body">{children}</dd>
    </div>
  );
}

export default async function BookPage({ params }: BookPageProps) {
  if (!WORK_ID_RE.test(params.workId)) {
    notFound();
  }

  const session = await getSessionOrNull();

  let detail;
  try {
    detail = await fetchBookDetail(params.workId, {
      editionLimit: 20,
      viewerUserId: session?.user?.id ?? null,
    });
  } catch (error) {
    if (error instanceof OpenLibraryError && error.failure === "not-found") {
      notFound();
    }
    throw error;
  }
  const { book, stats, editions, friendsRatings } = detail;

  const isbnList = [...book.isbn13, ...book.isbn10];

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            bookJsonLd(book, {
              averageRating:
                stats.ratingsCount > 0 ? stats.averageRating : null,
              ratingsCount:
                stats.ratingsCount > 0 ? stats.ratingsCount : null,
            }),
          ),
        }}
      />
      <BookDetailHero
        book={book}
        averageRating={stats.ratingsCount > 0 ? stats.averageRating : null}
        ratingsCount={stats.ratingsCount > 0 ? stats.ratingsCount : null}
      />

      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section aria-labelledby="about-heading" className="flex flex-col gap-4">
          <h2 id="about-heading" className="micro-label text-accent-blue">
            About
          </h2>
          {book.description !== null ? (
            <div className="prose-body flex flex-col gap-3 whitespace-pre-line text-ink-body">
              {book.description}
            </div>
          ) : (
            <p className="prose-body text-ink-muted">
              No description available yet — it will appear here once a
              provider supplies one.
            </p>
          )}

          <h2 className="micro-label mt-4 text-accent-blue">Details</h2>
          <dl>
            <DetailRow label="First published">
              {book.firstPublishDate ?? "Unknown"}
            </DetailRow>
            <DetailRow label="Publishers">
              {book.publishers.length > 0
                ? book.publishers.join(", ")
                : "Unknown"}
            </DetailRow>
            <DetailRow label="Page count">
              {book.pageCount !== null
                ? book.pageCount.toLocaleString()
                : "Unknown"}
            </DetailRow>
            <DetailRow label="ISBN">
              {isbnList.length > 0 ? isbnList.join(", ") : "Unknown"}
            </DetailRow>
            <DetailRow label="Languages">
              {book.languageCodes.length > 0
                ? book.languageCodes.map((code) => code.toUpperCase()).join(", ")
                : "Unknown"}
            </DetailRow>
            <DetailRow label="Subjects">
              {book.subjects.length > 0
                ? book.subjects.join(", ")
                : "None recorded"}
            </DetailRow>
            <DetailRow label="External">
              <span className="flex flex-wrap gap-x-4 gap-y-1">
                <a
                  href={book.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-accent-blue hover:underline"
                >
                  Open Library
                </a>
                {book.googleUrl !== null ? (
                  <a
                    href={book.googleUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-accent-blue hover:underline"
                  >
                    Google Books
                  </a>
                ) : null}
              </span>
            </DetailRow>
          </dl>
        </section>

        <aside aria-labelledby="ratings-heading" className="flex flex-col gap-4">
          <h2 id="ratings-heading" className="micro-label text-accent-blue">
            Ratings
          </h2>
          <div className="rounded-md border border-hairline bg-surface p-4">
            <RatingHistogram
              histogram={stats.histogram}
              averageRating={stats.averageRating}
              ratingsCount={stats.ratingsCount}
            />
            {stats.logsCount > 0 || stats.watchlistCount > 0 ? (
              <p className="tabular mt-4 border-t border-hairline pt-3 font-sans text-xs text-ink-muted">
                {[
                  stats.logsCount > 0
                    ? `${stats.logsCount.toLocaleString()} logs`
                    : null,
                  stats.watchlistCount > 0
                    ? `${stats.watchlistCount.toLocaleString()} watchlists`
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            ) : null}
          </div>
        </aside>
      </div>

      <section aria-labelledby="editions-heading" className="mt-10 flex flex-col gap-3">
        <h2 id="editions-heading" className="micro-label text-accent-blue">
          Editions
        </h2>
        <EditionSelector
          editions={editions?.editions ?? []}
          totalEditions={editions?.total ?? null}
        />
      </section>

      <section aria-label="Friends ratings" className="mt-10">
        <FriendsRatings ratings={friendsRatings} />
      </section>
    </main>
  );
}
