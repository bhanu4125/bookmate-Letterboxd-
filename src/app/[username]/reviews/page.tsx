import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ReviewCard } from "@/components/log/ReviewCard";
import { getSessionOrNull } from "@/lib/auth/guards";
import { toSessionUser } from "@/lib/auth/sessionUser";
import { isDatabaseConfigured } from "@/lib/db/config";
import { isValidDiaryUsername } from "@/lib/services/diaryService";
import {
  getProfileReviewsPageData,
  parseProfileReviewsSort,
} from "@/lib/services/profileReviewsService";

/**
 * Profile reviews page — `/[username]/reviews`.
 *
 * All of a member's written reviews as cards, sortable recent /
 * most-liked, behind spoiler shields. Honors the owner's
 * `showReviews` privacy switch.
 */

export const dynamic = "force-dynamic";

interface ProfileReviewsPageProps {
  params: { username: string };
  searchParams?: { sort?: string | string[] };
}

export async function generateMetadata({ params }: ProfileReviewsPageProps): Promise<Metadata> {
  return {
    title: `${params.username}'s Reviews`,
    description: `Reviews written by ${params.username} on Bookmate.`,
  };
}

export default async function ProfileReviewsPage({ params, searchParams }: ProfileReviewsPageProps) {
  const username = params.username;
  if (!isValidDiaryUsername(username)) {
    notFound();
  }

  const viewer = toSessionUser(await getSessionOrNull());
  const sort = parseProfileReviewsSort(searchParams?.sort);
  const data = await getProfileReviewsPageData(username, viewer, { sort });

  if (!data.userFound && isDatabaseConfigured) {
    notFound();
  }

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6">
      <header className="border-b border-hairline pb-4">
        <p className="micro-label text-ink-muted">
          <Link href={`/${username}`} className="hover:text-accent-blue">
            {username}
          </Link>{" "}
          / Reviews
        </p>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="mt-1 font-display text-3xl font-semibold text-ink">
            {username}&rsquo;s Reviews
          </h1>
          {!data.hidden ? (
            <nav aria-label="Sort reviews" className="flex gap-1">
              <Link
                href={`/${username}/reviews`}
                aria-current={sort === "recent" ? "page" : undefined}
                className={`micro-label rounded px-2.5 py-1.5 transition-colors duration-fast ${
                  sort === "recent" ? "bg-surface-hover text-accent-blue" : "text-ink-muted hover:text-ink"
                }`}
              >
                Recent
              </Link>
              <Link
                href={`/${username}/reviews?sort=popular`}
                aria-current={sort === "popular" ? "page" : undefined}
                className={`micro-label rounded px-2.5 py-1.5 transition-colors duration-fast ${
                  sort === "popular" ? "bg-surface-hover text-accent-blue" : "text-ink-muted hover:text-ink"
                }`}
              >
                Most liked
              </Link>
            </nav>
          ) : null}
        </div>
      </header>

      {data.hidden ? (
        <div className="mt-8 rounded border border-hairline bg-surface p-10 text-center">
          <p className="font-serif text-xl text-ink">Reviews are private</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
            {username} has chosen to keep their reviews to themselves.
          </p>
        </div>
      ) : data.reviews.length === 0 ? (
        <div className="mt-8 rounded border border-hairline bg-surface p-10 text-center">
          <p className="font-serif text-xl text-ink">No reviews yet</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
            {data.isSelf
              ? "Write a review from the log modal and it will live here."
              : `${username} hasn't written a review yet.`}
          </p>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {data.reviews.map((review) => (
            <ReviewCard key={review.id} review={review} />
          ))}
        </div>
      )}
    </main>
  );
}
