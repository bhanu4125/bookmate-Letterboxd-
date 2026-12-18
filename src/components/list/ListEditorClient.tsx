"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { ListBuilder } from "./ListBuilder";
import { useBookSearch } from "@/lib/books/useBookSearch";
import type { UnifiedSearchHit } from "@/lib/books/types";
import { patchJson, postJson, putJson, deleteJson } from "@/lib/api/client";
import type { PublicReadingList } from "@/lib/db/models/readingList";
import type { ListEntryInput } from "@/lib/validators/lists";

/**
 * ListEditorClient — the `/list/[slug]/edit` surface.
 *
 * Metadata form (title/description/visibility/ranked) persists via
 * PATCH; entries reorder/remove/note through the builder callbacks;
 * adding books searches the catalog (`useBookSearch`) and appends
 * the chosen hit as an entry snapshot. Every mutation goes through
 * the lists API and refreshes the route on success. Google-only
 * hits (no Open Library workId) cannot enter ranked lists and are
 * labelled as such instead of failing silently.
 */

/** Maps a catalog search hit onto an entry snapshot input. */
export function searchHitToEntryInput(hit: UnifiedSearchHit): ListEntryInput | null {
  if (hit.workId === null) return null;
  return {
    workId: hit.workId,
    title: hit.title,
    authors: hit.authors,
    coverId: hit.coverId,
    coverImageUrl: hit.thumbnailUrl,
    firstPublishYear: null,
    note: "",
  };
}

const fieldLabel = "micro-label text-ink-muted";
const control =
  "w-full rounded border border-hairline bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-blue";

export function ListEditorClient({ initialList }: { initialList: PublicReadingList }) {
  const router = useRouter();
  const [list, setList] = useState(initialList);
  const [title, setTitle] = useState(initialList.title);
  const [description, setDescription] = useState(initialList.description);
  const [visibility, setVisibility] = useState(initialList.visibility);
  const [ranked, setRanked] = useState(initialList.ranked);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const search = useBookSearch(query, { limit: 8 });

  const slug = list.slug;

  const saveMetadata = async () => {
    setSaving(true);
    setError(null);
    try {
      const updated = await patchJson<PublicReadingList>(`/api/lists/${slug}`, {
        title: title.trim(),
        description,
        visibility,
        ranked,
      });
      setList(updated);
      router.refresh();
    } catch {
      setError("Could not save list details — try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleReorder = async (workIds: string[]) => {
    try {
      const updated = await putJson<PublicReadingList>(
        `/api/lists/${slug}/entries/order`,
        { workIds },
      );
      setList(updated);
    } catch {
      setError("Could not save the new order — reload to resync.");
      router.refresh();
    }
  };

  const handleRemove = async (workId: string) => {
    try {
      const updated = await deleteJson<PublicReadingList>(
        `/api/lists/${slug}/entries/${workId}`,
      );
      setList(updated);
    } catch {
      setError("Could not remove that book — reload to resync.");
      router.refresh();
    }
  };

  const handleNote = async (workId: string, note: string) => {
    try {
      await patchJson(`/api/lists/${slug}/entries/${workId}`, { note });
    } catch {
      setError("Could not save that note.");
    }
  };

  const addHit = async (hit: UnifiedSearchHit) => {
    const entryInput = searchHitToEntryInput(hit);
    if (entryInput === null) return;
    if (list.entries.some((e) => e.workId === entryInput.workId)) {
      setError(`"${hit.title}" is already on this list.`);
      return;
    }
    setError(null);
    try {
      const updated = await postJson<PublicReadingList>(`/api/lists/${slug}/entries`, {
        entry: entryInput,
      });
      setList(updated);
      setQuery("");
    } catch {
      setError("Could not add that book — try again.");
    }
  };

  return (
    <div className="space-y-8">
      {error !== null ? (
        <p role="alert" className="rounded border border-accent-orange/50 bg-accent-orange/10 px-3 py-2 text-sm text-accent-orange">
          {error}
        </p>
      ) : null}

      <section aria-labelledby="list-meta-heading" className="rounded border border-hairline bg-surface p-4">
        <h2 id="list-meta-heading" className="micro-label text-ink-muted">
          List details
        </h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="list-title" className={fieldLabel}>Title</label>
            <input
              id="list-title"
              type="text"
              value={title}
              maxLength={200}
              onChange={(e) => setTitle(e.target.value)}
              className={`${control} mt-1.5`}
            />
          </div>
          <div>
            <label htmlFor="list-visibility" className={fieldLabel}>Visibility</label>
            <select
              id="list-visibility"
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as "public" | "private")}
              className={`${control} mt-1.5`}
            >
              <option value="public">Public</option>
              <option value="private">Private</option>
            </select>
          </div>
        </div>
        <div className="mt-4">
          <label htmlFor="list-description" className={fieldLabel}>Description</label>
          <textarea
            id="list-description"
            value={description}
            maxLength={2000}
            rows={3}
            onChange={(e) => setDescription(e.target.value)}
            className={`${control} mt-1.5`}
            placeholder="What makes this shelf worth reading?"
          />
        </div>
        <label className="mt-4 flex items-center gap-2 text-sm text-ink-body">
          <input
            type="checkbox"
            checked={ranked}
            onChange={(e) => setRanked(e.target.checked)}
            className="h-4 w-4 accent-[#00E054]"
          />
          Ranked list (show #1–N order)
        </label>
        <div className="mt-4 flex justify-end">
          <Button type="button" variant="primary" onClick={() => void saveMetadata()} loading={saving}>
            Save details
          </Button>
        </div>
      </section>

      <section aria-labelledby="list-add-heading">
        <h2 id="list-add-heading" className="micro-label text-ink-muted">
          Add a book
        </h2>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search the catalog — title or author…"
          aria-label="Search books to add"
          className={`${control} mt-2`}
        />
        {search.status === "loading" ? (
          <p className="mt-2 text-sm text-ink-muted">Searching…</p>
        ) : null}
        {search.hits.length > 0 ? (
          <ul className="mt-2 divide-y divide-hairline rounded border border-hairline bg-surface">
            {search.hits.map((hit, i) => {
              const entryInput = searchHitToEntryInput(hit);
              const already = entryInput !== null && list.entries.some((e) => e.workId === entryInput.workId);
              return (
                <li key={`${hit.workId ?? hit.googleId ?? "hit"}-${i}`} className="flex items-center gap-3 px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-serif text-sm text-ink">{hit.title}</p>
                    <p className="truncate text-xs text-ink-muted">
                      {hit.authors.join(", ")}
                      {entryInput === null ? " · Google-only (no Open Library record)" : ""}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={entryInput === null || already}
                    onClick={() => void addHit(hit)}
                  >
                    {already ? "Added" : "Add"}
                  </Button>
                </li>
              );
            })}
          </ul>
        ) : null}
        {search.status === "success" && search.hits.length === 0 && query.trim() !== "" ? (
          <p className="mt-2 text-sm text-ink-muted">No matches for &ldquo;{query}&rdquo;.</p>
        ) : null}
      </section>

      <section aria-labelledby="list-entries-heading">
        <h2 id="list-entries-heading" className="micro-label text-ink-muted">
          Books ({list.entries.length}) — drag to reorder
        </h2>
        <ListBuilder
          key={list.entries.map((e) => e.workId).join(",")}
          entries={list.entries}
          ranked={ranked}
          onReorder={handleReorder}
          onRemove={handleRemove}
          onNoteChange={handleNote}
          className="mt-3"
        />
      </section>
    </div>
  );
}
