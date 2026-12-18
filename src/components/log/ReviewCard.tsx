"use client";

import Link from "next/link";

import { RatingStars } from "@/components/book/RatingStars";
import { Avatar } from "@/components/ui/Avatar";
import { readingTimeMinutes } from "@/lib/utils/text";
import { SpoilerShield } from "./SpoilerShield";
import type { PublicReview } from "@/lib/db/models/review";

/**
 * ReviewCard — one member's review as it appears in feeds, book-page
 * rails, and profile review lists.
 *
 * Layout mirrors Letterboxd: poster thumb, author line with stars and
 * heart, serif body (behind `SpoilerShield` when flagged), tags, and
 * like/comment counters. Pure presentation — like/comment actions are
 * optional callbacks the host wires to the social APIs (#046/#047).
 */

export interface ReviewCardProps {
  review: PublicReview;
  /** Thin/divider presentation for dense rails. */
  compact?: boolean;
  /** Whether the current viewer liked this review (heart state). */
  likedByViewer?: boolean;
  onLike?: (review: PublicReview) => void;
  onComment?: (review: PublicReview) => void;
  className?: string;
}

/** First-paragraph teaser used above a spoiler shield. */
export function spoilerTeaser(body: string): string | null {
  const first = body.trim().split(/\n+/)[0]?.trim() ?? "";
  if (first === "") return null;
  return first.length > 140 ? `${first.slice(0, 137).trimEnd()}…` : first;
}

/** Splits a review body into paragraphs for serif rendering. */
export function reviewParagraphs(body: string): string[] {
  return body
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p !== "");
}

/** Relative-ish date label (`Jan 15, 2026`) for the byline. */
export function formatReviewDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function ReviewCard({
  review,
  compact = false,
  likedByViewer = false,
  onLike,
  onComment,
  className = "",
}: ReviewCardProps) {
  const minutes = readingTimeMinutes(review.wordCount);
  const paragraphs = reviewParagraphs(review.body);

  return (
    <article
      aria-label={`Review of ${review.title} by ${review.username}`}
      className={`rounded border border-hairline bg-surface p-4 ${className}`}
    >
      <div className="flex items-start gap-3">
        <Link
          href={review.bookUrl}
          aria-label={`View ${review.title}`}
          className="hidden shrink-0 sm:block"
        >
          {review.coverImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={review.coverImageUrl}
              alt=""
              className="aspect-[2/3] w-10 rounded-sm border border-white/10 object-cover"
              loading="lazy"
            />
          ) : (
            <span
              aria-hidden="true"
              className="flex aspect-[2/3] w-10 items-center justify-center rounded-sm border border-white/10 bg-canvas font-serif text-xs text-ink-muted"
            >
              {review.title.slice(0, 1)}
            </span>
          )}
        </Link>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Avatar name={review.username} size="sm" />
            <Link
              href={review.profileUrl}
              className="micro-label text-accent-blue hover:text-ink"
            >
              {review.username}
            </Link>
            <span className="text-xs text-ink-muted">
              on{" "}
              <Link href={review.bookUrl} className="font-serif text-sm text-ink hover:text-accent-blue">
                {review.title}
              </Link>
            </span>
            {review.rating !== null ? (
              <RatingStars value={review.rating} readOnly size="sm" label={`Rated ${review.rating} stars`} />
            ) : null}
            {review.liked ? (
              <span aria-label="Liked the book" className="text-accent-orange" title="Liked">
                ♥
              </span>
            ) : null}
          </div>

          <SpoilerShield
            containsSpoiler={review.containsSpoiler}
            teaser={compact ? null : spoilerTeaser(review.body)}
            className="mt-3"
          >
            <div className="space-y-3">
              {(compact ? paragraphs.slice(0, 1) : paragraphs).map((paragraph, i) => (
                <p
                  key={i}
                  className={`leading-relaxed text-ink-body ${compact ? "line-clamp-3 text-sm" : "font-serif text-[15px]"}`}
                >
                  {paragraph}
                </p>
              ))}
            </div>
          </SpoilerShield>

          {!compact && review.tags.length > 0 ? (
            <ul aria-label="Review tags" className="mt-3 flex flex-wrap gap-1.5">
              {review.tags.map((tag) => (
                <li key={tag}>
                  <Link
                    href={`/tag/${encodeURIComponent(tag)}`}
                    className="rounded-full border border-hairline px-2 py-0.5 text-[11px] text-ink-muted transition-colors duration-fast hover:border-accent-blue hover:text-accent-blue"
                  >
                    {tag}
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}

          <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-ink-muted">
            <span>{formatReviewDate(review.createdAt)}</span>
            {minutes > 0 ? <span>{minutes} min read</span> : null}
            <span className="tabular-nums">{review.wordCount} words</span>
            <span className="ml-auto flex items-center gap-3">
              <button
                type="button"
                aria-pressed={onLike !== undefined ? likedByViewer : undefined}
                aria-label={likedByViewer ? "Unlike this review" : "Like this review"}
                disabled={onLike === undefined}
                onClick={() => onLike?.(review)}
                className={`inline-flex items-center gap-1 transition-colors duration-fast ${
                  likedByViewer ? "text-accent-orange" : "hover:text-accent-orange"
                } disabled:cursor-default`}
              >
                <span aria-hidden="true">{likedByViewer ? "♥" : "♡"}</span>
                <span className="tabular-nums">{review.likesCount}</span>
              </button>
              <button
                type="button"
                aria-label={`${review.commentsCount} comments`}
                disabled={onComment === undefined}
                onClick={() => onComment?.(review)}
                className="inline-flex items-center gap-1 transition-colors duration-fast hover:text-accent-blue disabled:cursor-default"
              >
                <span aria-hidden="true">💬</span>
                <span className="tabular-nums">{review.commentsCount}</span>
              </button>
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}
