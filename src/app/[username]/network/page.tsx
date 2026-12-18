import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { FollowButton } from "@/components/social/FollowButton";
import { Avatar } from "@/components/ui/Avatar";
import { getSessionOrNull } from "@/lib/auth/guards";
import { toSessionUser } from "@/lib/auth/sessionUser";
import { isDatabaseConfigured } from "@/lib/db/config";
import { isValidDiaryUsername } from "@/lib/services/diaryService";
import type { PublicFollow } from "@/lib/db/models/follow";
import {
  getNetworkPageData,
  parseNetworkTab,
} from "@/lib/services/networkService";

/**
 * Network page — `/[username]/network`.
 *
 * Followers/following lists (tabbed) with follow buttons for the
 * viewer, plus the viewer's taste-match score against this member
 * when signed in. Unknown handles 404 with a database configured.
 */

export const dynamic = "force-dynamic";

interface NetworkPageProps {
  params: { username: string };
  searchParams?: { tab?: string | string[] };
}

export async function generateMetadata({ params }: NetworkPageProps): Promise<Metadata> {
  return {
    title: `${params.username}'s Network`,
    description: `Followers and following of ${params.username} on Bookmate.`,
  };
}

function FollowRow({
  edge,
  viewerId,
  kind,
}: {
  edge: PublicFollow;
  viewerId: string | null;
  kind: "follower" | "following";
}) {
  const username = kind === "follower" ? edge.followerUsername : edge.followingUsername;
  const userId = kind === "follower" ? edge.followerId : edge.followingId;
  return (
    <li className="flex items-center gap-3 border-b border-hairline py-3">
      <Avatar name={username} size="md" />
      <Link href={`/${username}`} className="min-w-0 flex-1 truncate font-serif text-base text-ink hover:text-accent-blue">
        {username}
      </Link>
      {viewerId !== null && viewerId !== userId ? (
        <FollowButton username={username} userId={userId} currentUserId={viewerId} />
      ) : null}
    </li>
  );
}

export default async function NetworkPage({ params, searchParams }: NetworkPageProps) {
  const username = params.username;
  if (!isValidDiaryUsername(username)) {
    notFound();
  }

  const viewer = toSessionUser(await getSessionOrNull());
  const tab = parseNetworkTab(searchParams?.tab);
  const data = await getNetworkPageData(username, viewer, { tab });

  if (!data.userFound && isDatabaseConfigured) {
    notFound();
  }

  const rows = tab === "followers" ? data.followers : data.following;
  const taste = data.tasteMatch;

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6">
      <header className="border-b border-hairline pb-4">
        <p className="micro-label text-ink-muted">
          <Link href={`/${username}`} className="hover:text-accent-blue">
            {username}
          </Link>{" "}
          / Network
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold text-ink">
          {username}&rsquo;s Network
        </h1>
        {taste !== null ? (
          <p className="mt-3 inline-flex flex-wrap items-center gap-2 rounded border border-hairline bg-surface px-3 py-2 text-sm text-ink-body">
            <span className="micro-label text-ink-muted">Your taste match</span>
            {taste.score !== null ? (
              <>
                <strong className="tabular-nums text-accent-green">{taste.score}%</strong>
                <span>{taste.tier}</span>
                <span className="text-ink-muted">
                  ({taste.commonBooks} books in common)
                </span>
              </>
            ) : (
              <span className="text-ink-muted">
                Not enough overlap yet — rate a few more of the same books.
              </span>
            )}
          </p>
        ) : null}
        <nav aria-label="Network tabs" className="mt-4 flex gap-1">
          <Link
            href={`/${username}/network`}
            aria-current={tab === "followers" ? "page" : undefined}
            className={`micro-label rounded px-3 py-1.5 transition-colors duration-fast ${
              tab === "followers" ? "bg-surface-hover text-accent-blue" : "text-ink-muted hover:text-ink"
            }`}
          >
            Followers ({data.followersCount})
          </Link>
          <Link
            href={`/${username}/network?tab=following`}
            aria-current={tab === "following" ? "page" : undefined}
            className={`micro-label rounded px-3 py-1.5 transition-colors duration-fast ${
              tab === "following" ? "bg-surface-hover text-accent-blue" : "text-ink-muted hover:text-ink"
            }`}
          >
            Following ({data.followingCount})
          </Link>
        </nav>
      </header>

      {rows.length === 0 ? (
        <div className="mt-8 rounded border border-hairline bg-surface p-10 text-center">
          <p className="font-serif text-xl text-ink">
            {tab === "followers" ? "No followers yet" : "Not following anyone yet"}
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
            {tab === "followers"
              ? "When members follow this reader, they'll appear here."
              : "This reader's followed members will appear here."}
          </p>
        </div>
      ) : (
        <ol>
          {rows.map((edge) => (
            <FollowRow
              key={edge.id}
              edge={edge}
              viewerId={viewer?.id ?? null}
              kind={tab === "followers" ? "follower" : "following"}
            />
          ))}
        </ol>
      )}
    </main>
  );
}
