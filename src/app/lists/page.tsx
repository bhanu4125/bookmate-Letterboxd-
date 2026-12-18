import type { Metadata } from "next";
import Link from "next/link";

import { ListCard } from "@/components/list/ListCard";
import {
  getListsPageData,
  listsSortLinks,
  parseListsSort,
} from "@/lib/services/listsBrowseService";

/**
 * Lists browse page — `/lists`.
 *
 * Popular and curated public lists as poster-stack cards, with
 * sort tabs (popular / recent / title / most cloned). Renders an
 * honest empty state until members publish lists.
 */

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Lists",
  description:
    "Popular and curated book lists from the Bookmate community — ranked shelves, reading challenges, and editorials.",
  openGraph: {
    title: "Lists | Bookmate",
    description: "Popular and curated community book lists.",
    type: "website",
  },
};

interface ListsPageProps {
  searchParams?: { sort?: string | string[] };
}

export default async function ListsPage({ searchParams }: ListsPageProps) {
  const sort = parseListsSort(searchParams?.sort);
  const data = await getListsPageData(sort);
  const sortLinks = listsSortLinks(sort);

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-hairline pb-4">
        <div>
          <p className="micro-label text-ink-muted">Community shelves</p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-ink">Lists</h1>
        </div>
        <nav aria-label="Sort lists" className="flex flex-wrap gap-1">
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
      </header>

      {data.lists.length === 0 ? (
        <div className="mt-10 rounded border border-hairline bg-surface p-10 text-center">
          <p className="font-serif text-xl text-ink">No public lists yet</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
            Lists are how members curate the perfect shelf. When the
            first public list lands, it will appear here.
          </p>
          <Link
            href="/list/new"
            className="mt-5 inline-block rounded bg-accent-green px-4 py-2 text-sm font-semibold text-[#14181C] transition hover:brightness-110"
          >
            Create the first list
          </Link>
        </div>
      ) : (
        <>
          {data.curated.length > 0 && sort === "popular" ? (
            <section aria-labelledby="curated-heading" className="mt-8">
              <h2 id="curated-heading" className="micro-label text-ink-muted">
                Curated picks
              </h2>
              <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {data.curated.map((list) => (
                  <ListCard key={list.id} list={list} />
                ))}
              </div>
            </section>
          ) : null}

          <section aria-label="All lists" className="mt-8">
            <h2 className="micro-label text-ink-muted">
              {sort === "popular" ? "Popular lists" : "All lists"}
              <span className="ml-2 tabular-nums text-ink-muted">({data.total})</span>
            </h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.lists.map((list) => (
                <ListCard key={list.id} list={list} />
              ))}
            </div>
          </section>
        </>
      )}
    </main>
  );
}
