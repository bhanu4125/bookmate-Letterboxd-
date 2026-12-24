import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { BookPosterCard } from "@/components/book/BookPosterCard";
import { getSessionOrNull } from "@/lib/auth/guards";
import { toSessionUser } from "@/lib/auth/sessionUser";
import { listLogsForUser } from "@/lib/services/readingLogService";
import { getSeriesProgress } from "@/lib/services/seriesService";
import { coverUrl } from "@/lib/utils/coverUrl";

export const dynamic = "force-dynamic";

interface SeriesPageProps {
  params: { slug: string };
}

export async function generateMetadata({
  params,
}: SeriesPageProps): Promise<Metadata> {
  const { series } = getSeriesProgress(params.slug);
  if (!series) return { title: "Series Not Found" };
  return {
    title: series.title,
    description: series.description,
  };
}

export default async function SeriesPage({ params }: SeriesPageProps) {
  const viewer = toSessionUser(await getSessionOrNull());
  const readIds = new Set<string>();
  if (viewer) {
    const logs = await listLogsForUser(viewer.id, { limit: 1000 });
    for (const log of logs) readIds.add(log.workId);
  }

  const { series, volumes, readCount, completionPercent } = getSeriesProgress(
    params.slug,
    readIds,
  );
  if (!series) {
    notFound();
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8">
      <header className="border-b border-hairline pb-5">
        <p className="micro-label text-ink-muted">
          <Link href="/lists" className="hover:text-accent-blue">
            Series
          </Link>{" "}
          / Reading Order
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold text-ink">
          {series.title}
        </h1>
        <p className="mt-1 text-sm text-ink-muted">{series.description}</p>
        {viewer ? (
          <div className="mt-3 max-w-sm space-y-1">
            <p className="micro-label tabular-nums text-accent-green">
              {readCount} / {volumes.length} read ({completionPercent}%)
            </p>
            <div className="h-2 w-full overflow-hidden rounded-full bg-surface">
              <div
                className="h-full rounded-full bg-accent-green"
                style={{ width: `${completionPercent}%` }}
              />
            </div>
          </div>
        ) : null}
      </header>

      <ol className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
        {volumes.map((vol) => (
          <li key={vol.workId} className="space-y-1.5">
            <p className="micro-label text-ink-faint">Book {vol.volumeNumber}</p>
            <BookPosterCard
              workId={vol.workId}
              title={vol.title}
              author={vol.author}
              coverUrl={coverUrl(vol.coverId, "M")}
              watched={vol.read}
            />
          </li>
        ))}
      </ol>
    </main>
  );
}
