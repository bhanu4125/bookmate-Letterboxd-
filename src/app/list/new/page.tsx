"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { postJson } from "@/lib/api/client";
import type { PublicReadingList } from "@/lib/db/models/readingList";

/**
 * New-list page — `/list/new`.
 *
 * A focused creation form (title, description, visibility, ranked)
 * that posts to `/api/lists` and hands off to the list editor, where
 * books are searched, added, ranked, and annotated.
 */

const fieldLabel = "micro-label text-ink-muted";
const control =
  "w-full rounded border border-hairline bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-blue";

export default function NewListPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<"public" | "private">("public");
  const [ranked, setRanked] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const create = async () => {
    if (title.trim() === "") {
      setError("Give your list a title first.");
      return;
    }
    setCreating(true);
    setError(null);
    try {
      const list = await postJson<PublicReadingList>("/api/lists", {
        title: title.trim(),
        description,
        visibility,
        ranked,
        tags: [],
      });
      router.push(`/list/${list.slug}/edit`);
      router.refresh();
    } catch {
      setError("Could not create the list — are you signed in?");
      setCreating(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8">
      <p className="micro-label text-ink-muted">New list</p>
      <h1 className="mt-1 font-display text-3xl font-semibold text-ink">Start a list</h1>
      <p className="mt-2 text-sm text-ink-body">
        Rank the essential fantasy shelf, annotate a reading challenge, or collect
        everything by one author. You can add books in the next step.
      </p>

      <form
        className="mt-6 space-y-4 rounded border border-hairline bg-surface p-5"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void create();
        }}
      >
        <div>
          <label htmlFor="new-list-title" className={fieldLabel}>Title</label>
          <input
            id="new-list-title"
            type="text"
            value={title}
            maxLength={200}
            autoFocus
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Best books of 2026"
            className={`${control} mt-1.5`}
            aria-invalid={error !== null}
          />
        </div>
        <div>
          <label htmlFor="new-list-description" className={fieldLabel}>Description</label>
          <textarea
            id="new-list-description"
            value={description}
            maxLength={2000}
            rows={3}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What's the argument of this shelf?"
            className={`${control} mt-1.5`}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="new-list-visibility" className={fieldLabel}>Visibility</label>
            <select
              id="new-list-visibility"
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as "public" | "private")}
              className={`${control} mt-1.5`}
            >
              <option value="public">Public</option>
              <option value="private">Private</option>
            </select>
          </div>
          <label className="flex items-end gap-2 pb-2 text-sm text-ink-body">
            <input
              type="checkbox"
              checked={ranked}
              onChange={(e) => setRanked(e.target.checked)}
              className="h-4 w-4 accent-[#00E054]"
            />
            Ranked (#1–N)
          </label>
        </div>
        {error !== null ? (
          <p role="alert" className="text-sm text-accent-orange">{error}</p>
        ) : null}
        <div className="flex justify-end">
          <Button type="submit" variant="primary" loading={creating}>
            Create list
          </Button>
        </div>
      </form>
    </main>
  );
}
