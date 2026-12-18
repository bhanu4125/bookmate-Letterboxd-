import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { DiaryTable } from "@/components/log/DiaryTable";
import { isDatabaseConfigured } from "@/lib/db/config";
import {
  diaryYearLinks,
  getDiaryPageData,
  isValidDiaryUsername,
  parseDiaryYearParam,
} from "@/lib/services/diaryService";

/**
 * Profile diary page — `/[username]/diary`.
 *
 * Chronological reading diary with year navigation (`?year=2026`).
 * Unknown handles 404; with no database configured the page renders
 * an honest empty diary rather than erroring.
 */

export const dynamic = "force-dynamic";

interface DiaryPageProps {
  params: { username: string };
  searchParams?: { year?: string | string[] };
}

/** Profile sub-navigation shared by the `[username]` pages. */
const PROFILE_TABS = [
  { label: "Profile", segment: "" },
  { label: "Books", segment: "/books" },
  { label: "Diary", segment: "/diary" },
  { label: "Reviews", segment: "/reviews" },
  { label: "Lists", segment: "/lists" },
  { label: "Watchlist", segment: "/watchlist" },
  { label: "Stats", segment: "/stats" },
] as const;

export async function generateMetadata({ params }: DiaryPageProps): Promise<Metadata> {
  const username = params.username;
  if (!isValidDiaryUsername(username)) {
    return { title: "Diary not found" };
  }
  return {
    title: `${username}'s Diary`,
    description: `The reading diary of ${username} on Bookmate — every book logged, rated, and reviewed.`,
    openGraph: {
      title: `${username}'s Diary | Bookmate`,
      description: `Books read and logged by ${username}.`,
      type: "profile",
    },
  };
}

export default async function DiaryPage({ params, searchParams }: DiaryPageProps) {
  const username = params.username;
  if (!isValidDiaryUsername(username)) {
    notFound();
  }

  const year = parseDiaryYearParam(searchParams?.year);
  const data = await getDiaryPageData(username, { year });

  if (!data.userFound) {
    // With a database configured, an unknown handle is a true 404.
    // Without one (local dev), the lookup cannot resolve anyone, so
    // render the honest empty diary instead of erroring.
    if (isDatabaseConfigured) {
      notFound();
    }
  }

  const yearLinks = diaryYearLinks(username, data.years, data.year);

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6">
      <header>
        <p className="micro-label text-ink-muted">
          <Link href={`/${username}`} className="hover:text-accent-blue">
            {username}
          </Link>{" "}
          / Diary
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold text-ink">
          {username}&rsquo;s Diary
        </h1>
        <nav aria-label={`${username} profile sections`} className="mt-4 flex flex-wrap gap-1 border-b border-hairline">
          {PROFILE_TABS.map((tab) => {
            const active = tab.segment === "/diary";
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
        {data.years.length > 0 ? (
          <nav aria-label="Diary years" className="mt-4 flex flex-wrap gap-2">
            {yearLinks.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                aria-current={link.active ? "page" : undefined}
                className={`rounded-full border px-3 py-1 text-xs tabular-nums transition-colors duration-fast ${
                  link.active
                    ? "border-accent-green bg-accent-green text-[#14181C]"
                    : "border-hairline text-ink-muted hover:border-accent-green hover:text-accent-green"
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>
        ) : null}
      </header>

      <div className="mt-6">
        <DiaryTable logs={data.logs} username={username} />
      </div>
    </main>
  );
}
