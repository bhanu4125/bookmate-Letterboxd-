import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { DecadeBarChart } from "@/components/stats/DecadeBarChart";
import { GenreBreakdownChart } from "@/components/stats/GenreBreakdownChart";
import { PageCountChart } from "@/components/stats/PageCountChart";
import { PersonalRatingStats } from "@/components/stats/PersonalRatingStats";
import { ReadingHeatmap } from "@/components/stats/ReadingHeatmap";
import { TopAuthorsWidget } from "@/components/stats/TopAuthorsWidget";
import { YearInReviewCard } from "@/components/stats/YearInReviewCard";
import { getSessionOrNull } from "@/lib/auth/guards";
import { toSessionUser } from "@/lib/auth/sessionUser";
import { isDatabaseConfigured } from "@/lib/db/config";
import { isValidDiaryUsername } from "@/lib/services/diaryService";
import {
  computeReadingStats,
  getMemberReadingStats,
  parseStatsYear,
  statsYearLinks,
} from "@/lib/services/statsService";

export const dynamic = "force-dynamic";

interface StatsPageProps {
  params: { username: string };
  searchParams?: { year?: string | string[] };
}

export async function generateMetadata({
  params,
}: StatsPageProps): Promise<Metadata> {
  return {
    title: `${params.username}'s Reading Stats`,
    description: `All-time reading analytics, heatmap, genres, and year-in-review for ${params.username}.`,
  };
}

export default async function StatsPage({
  params,
  searchParams,
}: StatsPageProps) {
  const username = params.username;
  if (!isValidDiaryUsername(username)) {
    notFound();
  }

  const viewer = toSessionUser(await getSessionOrNull());
  const year = parseStatsYear(searchParams?.year);
  const result = await getMemberReadingStats(username, viewer, { year });

  if (!result.userFound && isDatabaseConfigured) {
    notFound();
  }

  const stats = result.stats ?? computeReadingStats([], { year });
  const yearLinks = statsYearLinks(username, stats.availableYears, year);
  const heatmapYear =
    year ?? stats.availableYears[0] ?? new Date().getUTCFullYear();

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6">
      <header className="border-b border-hairline pb-4">
        <p className="micro-label text-ink-muted">
          <Link href={`/${username}`} className="hover:text-accent-blue">
            {username}
          </Link>{" "}
          / Stats
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold text-ink">
          {username}&rsquo;s Reading Analytics
        </h1>

        {!result.isPrivate ? (
          <nav
            aria-label="Stats timeframe"
            className="mt-4 flex flex-wrap gap-1.5"
          >
            {yearLinks.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                aria-current={link.active ? "page" : undefined}
                className={`micro-label rounded px-2.5 py-1.5 transition-colors ${
                  link.active
                    ? "bg-surface-hover text-accent-blue"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>
        ) : null}
      </header>

      {result.isPrivate ? (
        <div className="mt-8 rounded border border-hairline bg-surface p-10 text-center">
          <p className="font-serif text-xl text-ink">
            Reading analytics are private
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
            {username} keeps their reading statistics visible only to themselves.
          </p>
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          <YearInReviewCard username={username} stats={stats} />
          <ReadingHeatmap year={heatmapYear} dailyCounts={stats.dailyCounts} />
          <div className="grid gap-6 lg:grid-cols-2">
            <GenreBreakdownChart genres={stats.genres} />
            <DecadeBarChart decades={stats.decades} />
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <PersonalRatingStats
              histogram={stats.ratingHistogram}
              averageRating={stats.averageRating}
              medianRating={stats.medianRating}
              ratingsCount={stats.ratingsCount}
            />
            <TopAuthorsWidget authors={stats.topAuthors} />
          </div>
          <PageCountChart
            monthlyCounts={stats.monthlyCounts}
            totalPages={stats.totalPages}
            totalLogs={stats.totalLogs}
          />
        </div>
      )}
    </main>
  );
}
