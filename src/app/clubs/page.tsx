import type { Metadata } from "next";
import Link from "next/link";

import { EmptyState } from "@/components/ui/EmptyState";
import { mongoClubStore } from "@/lib/services/clubService";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Book Clubs",
  description: "Join community book clubs and buddy reads on Bookmate.",
};

export default async function ClubsPage() {
  const clubs = await mongoClubStore.list(50);

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8">
      <header className="border-b border-hairline pb-4">
        <p className="micro-label text-ink-muted">Community</p>
        <h1 className="mt-1 font-display text-3xl font-semibold text-ink">
          Book Clubs
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Read together with fellow Bookmate members on shared schedules.
        </p>
      </header>

      {clubs.length === 0 ? (
        <EmptyState
          title="No book clubs yet"
          description="Create or join a community reading club to discuss chapters together."
          actionLabel="Browse books"
          actionHref="/books"
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {clubs.map((club) => (
            <li
              key={club.id}
              className="rounded border border-hairline bg-surface p-5"
            >
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-display text-xl font-semibold text-ink">
                  {club.name}
                </h2>
                <span className="micro-label tabular-nums text-accent-green">
                  {club.memberCount}{" "}
                  {club.memberCount === 1 ? "member" : "members"}
                </span>
              </div>
              {club.description ? (
                <p className="mt-2 text-sm text-ink-muted">{club.description}</p>
              ) : null}
              <p className="mt-3 text-xs text-ink-faint">
                Hosted by{" "}
                <Link
                  href={`/${club.ownerUsername}`}
                  className="text-accent-blue hover:underline"
                >
                  @{club.ownerUsername}
                </Link>
              </p>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
