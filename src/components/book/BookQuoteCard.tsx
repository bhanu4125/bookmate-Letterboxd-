import Link from "next/link";

import type { PublicBookQuote } from "@/lib/db/models/bookQuote";

export interface BookQuoteCardProps {
  quote: PublicBookQuote;
}

/**
 * Editorial serif pull-quote card for memorable book passages.
 */
export function BookQuoteCard({ quote }: BookQuoteCardProps) {
  return (
    <blockquote className="rounded border border-hairline bg-surface p-5">
      <p className="font-serif text-lg leading-relaxed text-ink">
        &ldquo;{quote.quoteText}&rdquo;
      </p>
      <footer className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
        <span>
          Shared by{" "}
          <Link href={`/${quote.username}`} className="text-accent-blue hover:underline">
            @{quote.username}
          </Link>
        </span>
        <span className="flex items-center gap-2">
          {quote.pageNumber !== null ? (
            <span className="micro-label tabular-nums text-ink-faint">
              p. {quote.pageNumber}
            </span>
          ) : null}
          {quote.spoiler ? (
            <span className="micro-label text-accent-orange">Spoiler</span>
          ) : null}
        </span>
      </footer>
    </blockquote>
  );
}
