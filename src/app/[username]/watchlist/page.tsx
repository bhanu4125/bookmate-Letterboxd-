import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { WatchlistClient } from "@/components/book/WatchlistClient";
import { getSessionOrNull } from "@/lib/auth/guards";
import { toSessionUser } from "@/lib/auth/sessionUser";
import { isDatabaseConfigured } from "@/lib/db/config";
import { isValidDiaryUsername } from "@/lib/services/diaryService";
import {
  getWatchlistPageData,
  parseWatchlistSort,
  watchlistSortLinks,
} from "@/lib/services/watchlistService";

/**
 * Profile Watchlist (Want-to-Read) page — `/[username]/watchlist`.
 */

export const dynamic = "force-dynamic";

interface WatchlistPageProps {
  params: { username: string };
  searchParams?: {
    sort?: string | string[];
    q?: string | string[];
  };
}

export async function generateMetadata({
  params,
}: WatchlistPageProps): Promise<Metadata> {
  return {
    title: `${params.username}'s Watchlist`,
    description: `Books ${params.username} wants to read on Bookmate.`,
  };
}

const firstParam = (v: string | string[] | undefined) =>
  Array.isArray(v) ? v[0] : v;

export default async function WatchlistPage({
  params,
  searchParams,
}: WatchlistPageProps) {
  const username = params.username;
  if (!isValidDiaryUsername(username)) {
    notFound();
  }

  const viewer = toSessionUser(await getSessionOrNull());
  const sort = parseWatchlistSort(searchParams?.sort);
  const query = firstParam(searchParams?.q) ?? "";

  const data = await getWatchlistPageData(username, viewer, { sort, query });

  if (!data.userFound && isDatabaseConfigured) {
    notFound();
  }

  const sortLinks = watchlistSortLinks(username, sort);
  const hasFilter = query.trim() !== "";

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6">
      <header className="border-b border-hairline pb-4">
        <p className="micro-label text-ink-muted">
          <Link href={`/${username}`} className="hover:text-accent-blue">
            {username}
          </Link>{" "}
          / Watchlist
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold text-ink">
          {username}&rsquo;s Watchlist
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          {data.totalCount} {data.totalCount === 1 ? "book" : "books"} to read
          {hasFilter ? ` · showing ${data.items.length}` : ""}
        </p>

        {!data.isPrivate ? (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <nav aria-label="Sort watchlist" className="flex flex-wrap gap-1">
              {sortLinks.map((link) => (
                <Link
                  key={link.sort}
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
            <form
              action={`/${username}/watchlist`}
              method="get"
              className="ml-auto flex items-center gap-2"
            >
              <input type="hidden" name="sort" value={sort} />
              <label htmlFor="watchlist-search" className="sr-only">
                Filter watchlist
              </label>
              <input
                id="watchlist-search"
                type="search"
                name="q"
                defaultValue={query}
                placeholder="Filter title or author..."
                className="rounded border border-hairline bg-surface px-3 py-1.5 text-xs text-ink placeholder:text-ink-faint focus:border-accent-blue focus:outline-none"
              />
            </form>
          </div>
        ) : null}
      </header>

      {data.isPrivate ? (
        <div className="mt-8 rounded border border-hairline bg-surface p-10 text-center">
          <p className="font-serif text-xl text-ink">This watchlist is private</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
            {username} keeps their Want-to-Read shelf visible only to themselves.
          </p>
        </div>
      ) : (
        <WatchlistClient
          initialItems={data.items}
          isSelf={data.isSelf}
          username={username}
          hasFilter={hasFilter}
        />
      )}
    </main>
  );
}
