import type { Metadata } from "next";

import { ImportWizard } from "@/components/import/ImportWizard";
import { requireSession } from "@/lib/auth/guards";
import { toSessionUser } from "@/lib/auth/sessionUser";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Import Library",
  description: "Import reading history and shelves from Goodreads, StoryGraph, or CSV.",
};

export default async function ImportPage() {
  const session = await requireSession("/import");
  const user = toSessionUser(session);

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8">
      <header className="border-b border-hairline pb-4">
        <p className="micro-label text-ink-muted">Library Migration</p>
        <h1 className="mt-1 font-display text-3xl font-semibold text-ink">
          Import Your Books
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Bring your ratings, dates, reviews, and Want-to-Read shelf from Goodreads, StoryGraph, or any CSV file.
        </p>
      </header>

      <ImportWizard username={user?.username ?? "reader"} />
    </main>
  );
}
