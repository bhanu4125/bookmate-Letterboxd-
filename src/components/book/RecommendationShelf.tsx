import Link from "next/link";

import { BookPosterCard } from "@/components/book/BookPosterCard";
import type {
  BecauseYouReadShelf,
  RecommendationItem,
} from "@/lib/services/recommendationEngine";
import { coverUrl } from "@/lib/utils/coverUrl";

export interface RecommendationShelfProps {
  title: string;
  items: readonly RecommendationItem[];
  subtitle?: string;
}

/**
 * Horizontal poster rail displaying recommended books with reason labels.
 */
export function RecommendationShelf({
  title,
  items,
  subtitle,
}: RecommendationShelfProps) {
  if (items.length === 0) return null;

  return (
    <section className="space-y-3 border-t border-hairline pt-6">
      <div className="flex items-baseline justify-between gap-2">
        <div>
          <h2 className="font-display text-xl font-semibold text-ink">
            {title}
          </h2>
          {subtitle ? (
            <p className="text-xs text-ink-muted">{subtitle}</p>
          ) : null}
        </div>
        <Link
          href="/books"
          className="micro-label text-accent-blue hover:underline"
        >
          Browse all
        </Link>
      </div>

      <ol className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
        {items.slice(0, 6).map((item) => (
          <li key={item.workId} className="flex flex-col">
            <BookPosterCard
              workId={item.workId}
              title={item.title}
              author={item.authors[0] ?? null}
              coverUrl={item.coverImageUrl ?? coverUrl(item.coverId, "M")}
              year={item.firstPublishYear}
            />
            <p className="mt-1 line-clamp-1 text-[11px] text-ink-faint" title={item.reason}>
              {item.reason}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export interface BecauseYouReadShelvesProps {
  recommendations: readonly RecommendationItem[];
  shelves: readonly BecauseYouReadShelf[];
  signedIn: boolean;
}

export function BecauseYouReadShelves({
  recommendations,
  shelves,
  signedIn,
}: BecauseYouReadShelvesProps) {
  return (
    <div className="mt-8 space-y-6">
      <RecommendationShelf
        title={signedIn ? "Recommended for You" : "Curated Starter Picks"}
        subtitle={
          signedIn
            ? "Based on your reading diary, favourite genres, and watchlist"
            : "Popular classics and modern favorites from the Bookmate catalog"
        }
        items={recommendations}
      />
      {shelves.map((shelf) => (
        <RecommendationShelf
          key={shelf.anchorWorkId}
          title={`Because you read ${shelf.anchorTitle}`}
          items={shelf.items}
        />
      ))}
    </div>
  );
}
