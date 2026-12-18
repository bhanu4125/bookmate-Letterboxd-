import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ListCard } from "@/components/list/ListCard";
import { getSessionOrNull } from "@/lib/auth/guards";
import { toSessionUser } from "@/lib/auth/sessionUser";
import { isDatabaseConfigured } from "@/lib/db/config";
import { isValidDiaryUsername } from "@/lib/services/diaryService";
import {
  getUserListsPageData,
  parseUserListsTab,
} from "@/lib/services/userListsService";

/**
 * User lists page — `/[username]/lists` with Created / Liked tabs.
 * Private lists are visible only on the owner's own page; unknown
 * handles 404 when a database is configured.
 */

export const dynamic = "force-dynamic";

interface UserListsPageProps {
  params: { username: string };
  searchParams?: { tab?: string | string[] };
}

export async function generateMetadata({ params }: UserListsPageProps): Promise<Metadata> {
  return {
    title: `${params.username}'s Lists`,
    description: `Book lists created and liked by ${params.username} on Bookmate.`,
  };
}

export default async function UserListsPage({ params, searchParams }: UserListsPageProps) {
  const username = params.username;
  if (!isValidDiaryUsername(username)) {
    notFound();
  }

  const viewer = toSessionUser(await getSessionOrNull());
  const tab = parseUserListsTab(searchParams?.tab);
  const data = await getUserListsPageData(username, viewer, { tab });

  if (!data.userFound && isDatabaseConfigured) {
    notFound();
  }

  const activeLists = tab === "liked" ? data.liked : data.created;

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6">
      <header className="border-b border-hairline pb-4">
        <p className="micro-label text-ink-muted">
          <Link href={`/${username}`} className="hover:text-accent-blue">
            {username}
          </Link>{" "}
          / Lists
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold text-ink">
          {username}&rsquo;s Lists
        </h1>
        <nav aria-label="List tabs" className="mt-4 flex gap-1">
          <Link
            href={`/${username}/lists`}
            aria-current={tab === "created" ? "page" : undefined}
            className={`micro-label rounded px-3 py-1.5 transition-colors duration-fast ${
              tab === "created" ? "bg-surface-hover text-accent-blue" : "text-ink-muted hover:text-ink"
            }`}
          >
            Created ({data.created.length})
          </Link>
          <Link
            href={`/${username}/lists?tab=liked`}
            aria-current={tab === "liked" ? "page" : undefined}
            className={`micro-label rounded px-3 py-1.5 transition-colors duration-fast ${
              tab === "liked" ? "bg-surface-hover text-accent-blue" : "text-ink-muted hover:text-ink"
            }`}
          >
            Liked ({data.liked.length})
          </Link>
        </nav>
      </header>

      {activeLists.length === 0 ? (
        <div className="mt-8 rounded border border-hairline bg-surface p-10 text-center">
          <p className="font-serif text-xl text-ink">
            {tab === "liked" ? "No liked lists yet" : "No lists yet"}
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
            {tab === "liked"
              ? "Lists this member hearts will appear here."
              : data.isSelf
                ? "Curate your first shelf — ranked, annotated, or both."
                : "This member hasn't published a list yet."}
          </p>
          {data.isSelf && tab === "created" ? (
            <Link
              href="/list/new"
              className="mt-5 inline-block rounded bg-accent-green px-4 py-2 text-sm font-semibold text-[#14181C] transition hover:brightness-110"
            >
              Create a list
            </Link>
          ) : null}
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {activeLists.map((list) => (
            <ListCard key={list.id} list={list} />
          ))}
        </div>
      )}
    </main>
  );
}
