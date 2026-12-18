import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { BookPosterCard } from "@/components/book/BookPosterCard";
import { Avatar } from "@/components/ui/Avatar";
import { getSessionOrNull } from "@/lib/auth/guards";
import { toSessionUser } from "@/lib/auth/sessionUser";
import { isDatabaseConfigured } from "@/lib/db/config";
import { mongoReadingLogStore } from "@/lib/services/readingLogService";
import {
  completionCopy,
  getListDetailData,
  rankLabel,
} from "@/lib/services/listDetailService";
import { ApiError } from "@/lib/api";

/**
 * List detail page — `/list/[slug]`, grid view.
 *
 * Editorial header (serif title, owner byline, description, meta),
 * then the ranked poster grid. Owners get an Edit link (builder in
 * PR #055); signed-in readers see list completion. Private lists
 * and unknown slugs 404 for everyone except the owner.
 */

export const dynamic = "force-dynamic";

interface ListDetailPageProps {
  params: { slug: string };
  searchParams?: { view?: string | string[] };
}

export async function generateMetadata({ params }: ListDetailPageProps): Promise<Metadata> {
  return {
    title: params.slug.replace(/-/g, " "),
    description: "A curated book list on Bookmate.",
  };
}

export default async function ListDetailPage({ params, searchParams }: ListDetailPageProps) {
  const slug = params.slug;
  const view = Array.isArray(searchParams?.view) ? searchParams?.view[0] : searchParams?.view;

  if (!isDatabaseConfigured) {
    notFound();
  }

  const viewer = toSessionUser(await getSessionOrNull());

  let data;
  try {
    data = await getListDetailData(slug, viewer, {
      logStore: viewer !== null ? mongoReadingLogStore : undefined,
    });
  } catch (error) {
    if (error instanceof ApiError && error.code === "NOT_FOUND") {
      notFound();
    }
    throw error;
  }

  const { list, completion, isOwner } = data;
  const annotated = view === "annotated";

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6">
      <header className="border-b border-hairline pb-5">
        <p className="micro-label text-ink-muted">
          <Link href="/lists" className="hover:text-accent-blue">
            Lists
          </Link>{" "}
          / {list.ownerUsername}
        </p>
        <h1 className="mt-2 max-w-3xl font-display text-4xl font-semibold leading-tight text-ink">
          {list.title}
        </h1>
        {list.description ? (
          <p className="mt-3 max-w-2xl font-serif text-lg leading-relaxed text-ink-body">
            {list.description}
          </p>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-ink-muted">
          <span className="inline-flex items-center gap-2">
            <Avatar name={list.ownerUsername} size="sm" />
            <Link href={list.profileUrl} className="text-accent-blue hover:text-ink">
              {list.ownerUsername}
            </Link>
          </span>
          <span className="tabular-nums">
            {list.entryCount} {list.entryCount === 1 ? "book" : "books"}
          </span>
          <span className="tabular-nums" aria-label={`${list.likesCount} likes`}>
            ♥ {list.likesCount}
          </span>
          {list.ranked ? <span>Ranked</span> : <span>Unranked</span>}
          {completion !== null ? (
            <span className="text-accent-green">{completionCopy(completion)}</span>
          ) : null}
        </div>

        {completion !== null && completion.total > 0 ? (
          <div
            className="mt-3 h-1.5 w-56 overflow-hidden rounded-full bg-surface-hover"
            role="progressbar"
            aria-valuenow={Math.round(completion.percent)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`List completion ${completion.percent}%`}
          >
            <div
              className="h-full bg-accent-green transition-all duration-fast"
              style={{ width: `${completion.percent}%` }}
            />
          </div>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <nav aria-label="List view" className="flex gap-1">
            <Link
              href={`/list/${list.slug}`}
              aria-current={!annotated ? "page" : undefined}
              className={`micro-label rounded px-2.5 py-1.5 transition-colors duration-fast ${
                !annotated ? "bg-surface-hover text-accent-blue" : "text-ink-muted hover:text-ink"
              }`}
            >
              Grid
            </Link>
            <Link
              href={`/list/${list.slug}?view=annotated`}
              aria-current={annotated ? "page" : undefined}
              className={`micro-label rounded px-2.5 py-1.5 transition-colors duration-fast ${
                annotated ? "bg-surface-hover text-accent-blue" : "text-ink-muted hover:text-ink"
              }`}
            >
              Annotated
            </Link>
          </nav>
          {isOwner ? (
            <Link
              href={`/list/${list.slug}/edit`}
              className="micro-label rounded border border-hairline px-2.5 py-1.5 text-ink-muted transition-colors duration-fast hover:border-accent-green hover:text-accent-green"
            >
              Edit list
            </Link>
          ) : null}
          {list.sourceListId !== null ? (
            <span className="text-xs text-ink-muted">
              Cloned from another list · {list.clonesCount} clones
            </span>
          ) : null}
        </div>
      </header>

      {annotated ? (
        <AnnotatedList list={list} ranked={list.ranked} />
      ) : (
        <section aria-label="Books in this list" className="mt-6">
          {list.entries.length === 0 ? (
            <div className="rounded border border-hairline bg-surface p-10 text-center">
              <p className="font-serif text-xl text-ink">This list is empty</p>
              <p className="mt-2 text-sm text-ink-muted">
                {isOwner
                  ? "Add books from the list builder to get started."
                  : "The owner hasn't added any books yet."}
              </p>
            </div>
          ) : (
            <ol className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {list.entries.map((entry, index) => (
                <li key={entry.workId}>
                  <BookPosterCard
                    workId={entry.workId}
                    title={entry.title}
                    author={entry.authors[0] ?? null}
                    coverUrl={entry.coverImageUrl}
                    year={entry.firstPublishYear}
                    badge={
                      rankLabel(index, list.ranked) !== null ? (
                        <span className="rounded-sm bg-canvas/85 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-accent-green">
                          {rankLabel(index, list.ranked)}
                        </span>
                      ) : undefined
                    }
                  />
                </li>
              ))}
            </ol>
          )}
        </section>
      )}
    </main>
  );
}

/** Annotated editorial view (full treatment in PR #054). */
function AnnotatedList({
  list,
  ranked,
}: {
  list: Awaited<ReturnType<typeof getListDetailData>>["list"];
  ranked: boolean;
}) {
  if (list.entries.length === 0) {
    return (
      <p className="mt-8 text-sm text-ink-muted">This list has no books yet.</p>
    );
  }
  return (
    <ol className="mt-6 space-y-6">
      {list.entries.map((entry, index) => (
        <li key={entry.workId} className="flex gap-4 border-b border-hairline pb-6">
          <span className="w-10 shrink-0 pt-1 text-right font-display text-xl tabular-nums text-ink-muted">
            {ranked ? `${index + 1}.` : ""}
          </span>
          <div className="w-16 shrink-0">
            <BookPosterCard
              workId={entry.workId}
              title={entry.title}
              author={entry.authors[0] ?? null}
              coverUrl={entry.coverImageUrl}
              year={entry.firstPublishYear}
            />
          </div>
          <div className="min-w-0">
            <Link href={`/book/${entry.workId}`} className="font-serif text-xl text-ink hover:text-accent-blue">
              {entry.title}
            </Link>
            <p className="text-sm text-ink-muted">
              {entry.authors.join(", ")}
              {entry.firstPublishYear !== null ? ` · ${entry.firstPublishYear}` : ""}
            </p>
            {entry.note ? (
              <p className="mt-2 max-w-2xl font-serif text-[15px] italic leading-relaxed text-ink-body">
                {entry.note}
              </p>
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
