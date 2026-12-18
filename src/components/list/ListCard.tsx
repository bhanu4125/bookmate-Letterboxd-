import Link from "next/link";

import { Avatar } from "@/components/ui/Avatar";
import type { PublicListEntry, PublicReadingList } from "@/lib/db/models/readingList";

/**
 * ListCard — a reading list as a Letterboxd poster-stack tile.
 *
 * The preview is a 2×2 collage of the first four entries' covers
 * (typographic tiles when artwork is missing), followed by the
 * serif title, owner line, entry count, and like count. Ranked
 * lists carry a `#1–N` badge hint. Pure presentation over the
 * public list shape; pages own fetching.
 */

/** Covers shown in the collage (first four entries). */
export const COLLAGE_SIZE = 4;

/** Picks the collage entries: first four, in list order. */
export function collageEntries(
  entries: readonly PublicListEntry[],
): PublicListEntry[] {
  return entries.slice(0, COLLAGE_SIZE);
}

/** Short owner/date meta line, e.g. `by bhanu4125 · 12 books`. */
export function listMetaLine(list: PublicReadingList): string {
  const books = list.entryCount === 1 ? "1 book" : `${list.entryCount} books`;
  return `by ${list.ownerUsername} · ${books}`;
}

/** One collage tile: cover image or typographic fallback. */
function CollageTile({ entry }: { entry: PublicListEntry }) {
  if (entry.coverImageUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={entry.coverImageUrl}
        alt=""
        loading="lazy"
        className="aspect-[2/3] h-full w-full border border-white/10 object-cover"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="flex aspect-[2/3] h-full w-full items-center justify-center border border-white/10 bg-canvas p-1 text-center font-serif text-[10px] leading-tight text-ink-muted"
    >
      {entry.title}
    </span>
  );
}

export interface ListCardProps {
  list: PublicReadingList;
  /** Show the like count / ranked badge (browse rails). */
  showMeta?: boolean;
  className?: string;
}

/** Poster-stack list tile linking to `/list/[slug]`. */
export function ListCard({ list, showMeta = true, className = "" }: ListCardProps) {
  const collage = collageEntries(list.entries);
  const padding = Math.max(0, COLLAGE_SIZE - collage.length);

  return (
    <article
      aria-label={`List ${list.title} by ${list.ownerUsername}`}
      className={`group rounded border border-hairline bg-surface p-3 transition-colors duration-fast hover:border-surface-hover ${className}`}
    >
      <Link href={list.listUrl} className="block focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-blue">
        <div className="relative overflow-hidden rounded-sm">
          <div className="grid grid-cols-4 gap-0.5">
            {collage.map((entry, i) => (
              <span key={`${entry.workId}-${i}`} className="block overflow-hidden">
                <CollageTile entry={entry} />
              </span>
            ))}
            {Array.from({ length: padding }, (_, i) => (
              <span
                key={`pad-${i}`}
                aria-hidden="true"
                className="block aspect-[2/3] w-full border border-dashed border-hairline bg-canvas"
              />
            ))}
          </div>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-0 transition-opacity duration-fast group-hover:opacity-100"
          />
          {list.ranked && list.entryCount > 0 ? (
            <span className="absolute left-1.5 top-1.5 rounded-sm bg-canvas/85 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-accent-blue">
              Ranked
            </span>
          ) : null}
          {!list.ranked && list.entryCount > 0 ? (
            <span className="absolute left-1.5 top-1.5 rounded-sm bg-canvas/85 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-ink-muted">
              {list.entryCount} books
            </span>
          ) : null}
        </div>

        <h3 className="mt-2.5 line-clamp-2 font-serif text-base leading-snug text-ink group-hover:text-accent-blue">
          {list.title}
        </h3>
      </Link>

      {list.description ? (
        <p className="mt-1 line-clamp-2 text-sm text-ink-body">{list.description}</p>
      ) : null}

      {showMeta ? (
        <div className="mt-2 flex items-center gap-2 text-xs text-ink-muted">
          <Avatar name={list.ownerUsername} size="xs" />
          <Link href={list.profileUrl} className="micro-label hover:text-accent-blue">
            {list.ownerUsername}
          </Link>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{listMetaLine(list).split("·")[1]?.trim()}</span>
          <span className="ml-auto inline-flex items-center gap-1" aria-label={`${list.likesCount} likes`}>
            <span aria-hidden="true" className="text-accent-orange">♥</span>
            <span className="tabular-nums">{list.likesCount}</span>
          </span>
        </div>
      ) : null}
    </article>
  );
}
