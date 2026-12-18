import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { BookPosterCard } from "@/components/book/BookPosterCard";
import { FollowButton } from "@/components/social/FollowButton";
import { FourFavorites } from "@/components/social/FourFavorites";
import { ActivityFeedList } from "@/components/social/ActivityFeedItem";
import { Avatar } from "@/components/ui/Avatar";
import { getSessionOrNull } from "@/lib/auth/guards";
import { toSessionUser } from "@/lib/auth/sessionUser";
import { isDatabaseConfigured } from "@/lib/db/config";
import { isValidDiaryUsername } from "@/lib/services/diaryService";
import {
  getProfilePageData,
  profileBackdropUrl,
  type ProfileStats,
} from "@/lib/services/profileService";

/**
 * Profile page — `/[username]`.
 *
 * Letterboxd-style member header: blurred cover backdrop fading
 * into the canvas, avatar + bio, Four Favorites (PR #069 renders
 * the pinned grid below this header), a derived stats bar, recent
 * logs, and recent activity. Private-diary members still show the
 * header; their diary content is gated by the diary page itself.
 */

export const dynamic = "force-dynamic";

interface ProfilePageProps {
  params: { username: string };
}

export async function generateMetadata({ params }: ProfilePageProps): Promise<Metadata> {
  return {
    title: params.username,
    description: `The Bookmate profile of ${params.username} — reading diary, reviews, lists, and stats.`,
    openGraph: {
      title: `${params.username} | Bookmate`,
      description: `Reading diary, reviews, and lists by ${params.username}.`,
      type: "profile",
    },
  };
}

const PROFILE_TABS = [
  { label: "Profile", segment: "" },
  { label: "Books", segment: "/books" },
  { label: "Diary", segment: "/diary" },
  { label: "Reviews", segment: "/reviews" },
  { label: "Lists", segment: "/lists" },
  { label: "Watchlist", segment: "/watchlist" },
  { label: "Stats", segment: "/stats" },
  { label: "Network", segment: "/network" },
] as const;

function StatsBar({ stats, username }: { stats: ProfileStats; username: string }) {
  const items: { label: string; value: number | string; href: string }[] = [
    { label: "Books read", value: stats.booksRead, href: `/${username}/books` },
    { label: "Ratings", value: stats.ratingsGiven, href: `/${username}/books` },
    { label: "Reviews", value: stats.reviewsWritten, href: `/${username}/reviews` },
    { label: "Lists", value: stats.listsCreated, href: `/${username}/lists` },
    { label: "Followers", value: stats.followers, href: `/${username}/network` },
    { label: "Following", value: stats.following, href: `/${username}/network?tab=following` },
  ];
  return (
    <dl aria-label="Profile statistics" className="mt-5 flex flex-wrap gap-x-6 gap-y-3 border-y border-hairline py-3">
      {items.map((item) => (
        <div key={item.label} className="text-center">
          <dt className="sr-only">{item.label}</dt>
          <dd>
            <Link href={item.href} className="group">
              <span className="block font-display text-xl font-semibold tabular-nums text-ink group-hover:text-accent-green">
                {item.value}
              </span>
              <span className="micro-label text-ink-muted group-hover:text-accent-green">
                {item.label}
              </span>
            </Link>
          </dd>
        </div>
      ))}
      {stats.averageGiven !== null ? (
        <div className="text-center">
          <dt className="sr-only">Average rating given</dt>
          <dd className="font-display text-xl font-semibold tabular-nums text-ink">
            {stats.averageGiven.toFixed(1)}
            <span className="micro-label ml-1 text-ink-muted">avg given</span>
          </dd>
        </div>
      ) : null}
    </dl>
  );
}

export default async function ProfilePage({ params }: ProfilePageProps) {
  const username = params.username;
  if (!isValidDiaryUsername(username)) {
    notFound();
  }
  if (!isDatabaseConfigured) {
    notFound();
  }

  const viewer = toSessionUser(await getSessionOrNull());
  const data = await getProfilePageData(username, viewer);
  if (!data.userFound || data.user === null || data.stats === null) {
    notFound();
  }

  const user = data.user;
  const backdrop = profileBackdropUrl(user, data.recentLogs);

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6">
      <header className="relative overflow-hidden rounded border border-hairline">
        {backdrop !== null ? (
          <div aria-hidden="true" className="absolute inset-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={backdrop}
              alt=""
              className="h-full w-full scale-110 object-cover opacity-40 blur-2xl"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-canvas/30 via-canvas/60 to-canvas" />
          </div>
        ) : null}
        <div className="relative px-5 pb-5 pt-10">
          <div className="flex flex-wrap items-end gap-4">
            <Avatar name={user.username} src={user.image} size="lg" />
            <div className="min-w-0 flex-1">
              <h1 className="font-display text-3xl font-semibold text-ink">
                {user.name || user.username}
              </h1>
              <p className="micro-label mt-0.5 text-ink-muted">@{user.username}</p>
              {user.bio ? (
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-body">{user.bio}</p>
              ) : null}
              {user.favoriteGenres.length > 0 ? (
                <p className="mt-2 flex flex-wrap gap-1.5" aria-label="Favorite genres">
                  {user.favoriteGenres.slice(0, 6).map((genre) => (
                    <Link
                      key={genre}
                      href={`/books?genre=${encodeURIComponent(genre)}`}
                      className="rounded-full border border-hairline bg-canvas/70 px-2 py-0.5 text-[11px] text-ink-muted transition-colors duration-fast hover:border-accent-blue hover:text-accent-blue"
                    >
                      {genre}
                    </Link>
                  ))}
                </p>
              ) : null}
            </div>
            <div className="flex items-center gap-2">
              {data.isSelf ? (
                <Link
                  href="/settings"
                  className="micro-label rounded border border-hairline bg-canvas/70 px-3 py-2 text-ink-muted transition-colors duration-fast hover:border-accent-green hover:text-accent-green"
                >
                  Edit profile
                </Link>
              ) : viewer !== null ? (
                <FollowButton
                  username={user.username}
                  userId={user.id}
                  currentUserId={viewer.id}
                  initialFollowing={data.viewerFollows ?? false}
                />
              ) : null}
            </div>
          </div>
        </div>
      </header>

      <nav aria-label={`${username} profile sections`} className="mt-1 flex flex-wrap gap-1 border-b border-hairline">
        {PROFILE_TABS.map((tab) => {
          const active = tab.segment === "";
          return (
            <Link
              key={tab.label}
              href={`/${username}${tab.segment}`}
              aria-current={active ? "page" : undefined}
              className={`micro-label px-3 py-2 transition-colors duration-fast ${
                active
                  ? "border-b-2 border-accent-blue text-accent-blue"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>

      <FourFavorites
        favorites={user.favoriteBooks}
        isOwner={data.isSelf}
        username={username}
        className="mt-6"
      />

      <StatsBar stats={data.stats} username={username} />

      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_320px]">
        <section aria-labelledby="recent-logs-heading">
          <h2 id="recent-logs-heading" className="micro-label text-ink-muted">
            Recent reads
          </h2>
          {data.recentLogs.length === 0 ? (
            <p className="mt-3 text-sm text-ink-muted">
              {data.isSelf
                ? "Log your first book and it will appear here."
                : "This member hasn't logged any books yet."}
            </p>
          ) : (
            <ol className="mt-3 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-5">
              {data.recentLogs.map((log) => (
                <li key={log.id}>
                  <BookPosterCard
                    workId={log.workId}
                    title={log.title}
                    author={log.authors[0] ?? null}
                    coverUrl={log.coverImageUrl}
                    year={log.firstPublishYear}
                    rating={log.rating}
                  />
                </li>
              ))}
            </ol>
          )}
          <p className="mt-4">
            <Link href={`/${username}/diary`} className="micro-label text-accent-blue hover:text-ink">
              Full diary →
            </Link>
          </p>
        </section>

        <aside aria-labelledby="recent-activity-heading">
          <h2 id="recent-activity-heading" className="micro-label text-ink-muted">
            Recent activity
          </h2>
          <ActivityFeedList
            events={data.recentActivity}
            currentUserId={viewer?.id ?? null}
            emptyTitle="No activity yet"
            emptyBody="Logs, reviews, likes, and follows will appear here."
            className="mt-1"
          />
        </aside>
      </div>
    </main>
  );
}
