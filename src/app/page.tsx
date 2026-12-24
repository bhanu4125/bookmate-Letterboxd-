import Link from "next/link";

import { BecauseYouReadShelves } from "@/components/book/RecommendationShelf";
import { ActivityFeedList } from "@/components/social/ActivityFeedItem";
import {
  ActivityTicker,
  PopularThisWeek,
} from "@/components/social/PopularThisWeek";
import { getPopularThisWeek } from "@/lib/services/popularService";
import { getSessionOrNull } from "@/lib/auth/guards";
import { toSessionUser } from "@/lib/auth/sessionUser";
import {
  feedCursorHref,
  getFeedForUser,
  getGlobalFeed,
  parseFeedCursorParam,
} from "@/lib/services/feedService";
import { listLogsForUser } from "@/lib/services/readingLogService";
import {
  buildBecauseYouReadShelves,
  computeRecommendations,
} from "@/lib/services/recommendationEngine";
import { getSettingsForUser } from "@/lib/services/settingsService";
import { mongoWatchlistStore } from "@/lib/services/watchlistService";

/**
 * Home page — the personalized timeline.
 *
 * Signed-in members see activity from people they follow (plus
 * their own); anonymous visitors see the global recent-activity
 * stream. Pagination is cursor-based via `?cursor=` (the client
 * infinite-scroll hook lands in PR #096). With no database or a
 * quiet graph the feed column shows its honest empty state under
 * the Bookmate hero.
 */

export const dynamic = "force-dynamic";

interface HomePageProps {
  searchParams?: { cursor?: string | string[] };
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const viewer = toSessionUser(await getSessionOrNull());
  const cursor = parseFeedCursorParam(searchParams?.cursor);

  const page =
    viewer !== null
      ? await getFeedForUser(viewer.id, {
          limit: 20,
          ...(cursor !== undefined ? { cursor } : {}),
        })
      : await getGlobalFeed({
          limit: 20,
          ...(cursor !== undefined ? { cursor } : {}),
        });

  const popular = await getPopularThisWeek(10);
  const ticker = cursor === undefined ? await getGlobalFeed({ limit: 8 }) : null;

  let recommendations = computeRecommendations({ userLogs: [], limit: 6 });
  let shelves: ReturnType<typeof buildBecauseYouReadShelves> = [];
  if (viewer !== null) {
    const [logs, watchlist, settings] = await Promise.all([
      listLogsForUser(viewer.id, { limit: 200 }),
      mongoWatchlistStore.listByUser(viewer.id, 200),
      getSettingsForUser(viewer.id),
    ]);
    const watchlistWorkIds = watchlist.map((w) => w.workId);
    recommendations = computeRecommendations({
      userLogs: logs,
      favoriteGenres: settings?.favoriteGenres ?? [],
      watchlistWorkIds,
      limit: 6,
    });
    shelves = buildBecauseYouReadShelves({
      userLogs: logs,
      watchlistWorkIds,
      maxShelves: 1,
      perShelf: 6,
    });
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6">
      <section className="border-b border-hairline pb-6 text-center">
        <p className="micro-label text-ink-muted">Letterboxd for books</p>
        <h1 className="display mt-2 text-5xl font-semibold text-ink">Bookmate</h1>
        <p className="prose-body mx-auto mt-3 max-w-md text-ink-body">
          Catalog what you read, keep a reading diary, write reviews, and
          discover your next favorite book.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link
            href="/books"
            className="rounded bg-accent-green px-4 py-2 text-sm font-semibold text-[#14181C] transition hover:brightness-110"
          >
            Browse books
          </Link>
          {viewer === null ? (
            <Link
              href="/register"
              className="rounded border border-hairline bg-surface px-4 py-2 text-sm font-semibold text-ink transition hover:bg-surface-hover"
            >
              Create account
            </Link>
          ) : (
            <Link
              href={`/${viewer.username}`}
              className="rounded border border-hairline bg-surface px-4 py-2 text-sm font-semibold text-ink transition hover:bg-surface-hover"
            >
              Your profile
            </Link>
          )}
        </div>
      </section>

      <PopularThisWeek books={popular} className="mt-8" />

      <BecauseYouReadShelves
        recommendations={recommendations}
        shelves={shelves}
        signedIn={viewer !== null}
      />

      <section aria-labelledby="home-feed-heading" className="mx-auto mt-6 max-w-2xl">
        <h2 id="home-feed-heading" className="micro-label text-ink-muted">
          {viewer !== null ? "From your circle" : "Recent activity"}
        </h2>
        <div className="mt-3">
          <ActivityFeedList
            events={page.events}
            currentUserId={viewer?.id ?? null}
            emptyTitle={
              viewer !== null ? "Your timeline is quiet" : "No activity yet"
            }
            emptyBody={
              viewer !== null
                ? "Follow members to fill this feed with their logs, reviews, and likes. Their next great read becomes your next great read."
                : "Bookmate activity — diary logs, reviews, and likes from across the community — will appear here."
            }
          />
        </div>
        {page.nextCursor !== null ? (
          <div className="mt-4 text-center">
            <Link
              href={feedCursorHref(page.nextCursor)}
              className="micro-label rounded border border-hairline px-4 py-2 text-ink-muted transition-colors duration-fast hover:border-accent-green hover:text-accent-green"
            >
              Load more
            </Link>
          </div>
        ) : null}
      </section>

      {ticker !== null && ticker.events.length > 0 ? (
        <ActivityTicker events={ticker.events} className="mt-10 border-t border-hairline pt-5" />
      ) : null}
    </main>
  );
}
