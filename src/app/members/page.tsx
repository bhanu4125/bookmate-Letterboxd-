import type { Metadata } from "next";
import Link from "next/link";

import { FollowButton } from "@/components/social/FollowButton";
import { Avatar } from "@/components/ui/Avatar";
import { getSessionOrNull } from "@/lib/auth/guards";
import { toSessionUser } from "@/lib/auth/sessionUser";
import {
  getFeaturedReviewers,
  getRankedMembers,
  memberMetricLinks,
  parseMemberMetric,
  type MemberSummary,
} from "@/lib/services/membersService";

/**
 * Members page — `/members`.
 *
 * Featured reviewers rail (most-liked review authors) plus the
 * full leaderboard with metric tabs. Follow buttons wire straight
 * to the follow API for signed-in viewers.
 */

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Members",
  description:
    "Featured reviewers and the Bookmate leaderboard — the members with the most-liked reviews, most followers, and biggest reading diaries.",
  openGraph: {
    title: "Members | Bookmate",
    description: "Featured reviewers and community leaderboard.",
    type: "website",
  },
};

interface MembersPageProps {
  searchParams?: { metric?: string | string[] };
}

function MemberRow({
  member,
  rank,
  viewerId,
}: {
  member: MemberSummary;
  rank: number;
  viewerId: string | null;
}) {
  return (
    <li className="flex items-center gap-3 border-b border-hairline py-3">
      <span className="w-8 shrink-0 text-right font-display text-lg tabular-nums text-ink-muted">
        {rank}
      </span>
      <Avatar name={member.username} size="md" />
      <div className="min-w-0 flex-1">
        <Link href={`/${member.username}`} className="font-serif text-base text-ink hover:text-accent-blue">
          {member.name || member.username}
        </Link>
        <p className="truncate text-xs text-ink-muted">
          @{member.username}
          {member.favoriteGenres.length > 0
            ? ` · ${member.favoriteGenres.slice(0, 3).join(", ")}`
            : ""}
        </p>
      </div>
      <span className="hidden gap-4 text-center text-xs tabular-nums text-ink-muted sm:flex">
        <span>
          <strong className="block text-sm text-ink">{member.reviewsWritten}</strong>
          reviews
        </span>
        <span>
          <strong className="block text-sm text-ink">{member.likesReceived}</strong>
          likes
        </span>
        <span>
          <strong className="block text-sm text-ink">{member.followers}</strong>
          followers
        </span>
        <span>
          <strong className="block text-sm text-ink">{member.booksRead}</strong>
          read
        </span>
      </span>
      {viewerId !== null && viewerId !== member.id ? (
        <FollowButton username={member.username} userId={member.id} currentUserId={viewerId} />
      ) : null}
    </li>
  );
}

export default async function MembersPage({ searchParams }: MembersPageProps) {
  const metric = parseMemberMetric(searchParams?.metric);
  const viewer = toSessionUser(await getSessionOrNull());
  const [featured, ranked] = await Promise.all([
    getFeaturedReviewers(6),
    getRankedMembers(metric, 25),
  ]);
  const metricLinks = memberMetricLinks(metric);

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-6">
      <header className="border-b border-hairline pb-4">
        <p className="micro-label text-ink-muted">Community</p>
        <h1 className="mt-1 font-display text-3xl font-semibold text-ink">Members</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Featured reviewers and the members shaping the conversation.
        </p>
      </header>

      {ranked.length === 0 ? (
        <div className="mt-8 rounded border border-hairline bg-surface p-10 text-center">
          <p className="font-serif text-xl text-ink">No members to rank yet</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
            As readers join, write reviews, and gather followers, the
            leaderboard will fill in here.
          </p>
        </div>
      ) : (
        <>
          {featured.length > 0 ? (
            <section aria-labelledby="featured-heading" className="mt-8">
              <h2 id="featured-heading" className="micro-label text-ink-muted">
                Featured reviewers
              </h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {featured.map((member) => (
                  <article
                    key={member.id}
                    className="rounded border border-hairline bg-surface p-4 text-center"
                  >
                    <div className="flex justify-center">
                      <Avatar name={member.username} size="lg" />
                    </div>
                    <Link
                      href={`/${member.username}`}
                      className="mt-2 block font-serif text-lg text-ink hover:text-accent-blue"
                    >
                      {member.name || member.username}
                    </Link>
                    <p className="text-xs text-ink-muted">
                      @{member.username} · {member.reviewsWritten} reviews ·{" "}
                      {member.likesReceived} likes
                    </p>
                    {viewer !== null && viewer.id !== member.id ? (
                      <div className="mt-3 flex justify-center">
                        <FollowButton
                          username={member.username}
                          userId={member.id}
                          currentUserId={viewer.id}
                        />
                      </div>
                    ) : null}
                  </article>
                ))}
              </div>
            </section>
          ) : null}

          <section aria-labelledby="leaderboard-heading" className="mt-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="leaderboard-heading" className="micro-label text-ink-muted">
                Leaderboard
              </h2>
              <nav aria-label="Leaderboard metric" className="flex flex-wrap gap-1">
                {metricLinks.map((link) => (
                  <Link
                    key={link.metric}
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
            </div>
            <ol className="mt-2">
              {ranked.map((member, i) => (
                <MemberRow key={member.id} member={member} rank={i + 1} viewerId={viewer?.id ?? null} />
              ))}
            </ol>
          </section>
        </>
      )}
    </main>
  );
}
