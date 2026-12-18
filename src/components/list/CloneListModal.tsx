"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import type { PublicReadingList } from "@/lib/db/models/readingList";
import type { CloneListInput } from "@/lib/validators/lists";

/**
 * CloneListModal — fork another member's shelf into your library.
 *
 * Shows the source (poster collage count, owner, size), lets the
 * member retitle the clone and choose visibility, then hands the
 * options to the host via `onClone`. Pure helpers (`defaultCloneTitle`,
 * `validateCloneDraft`) keep the defaults/validation testable; the
 * `CloneListButton` wrapper wires the modal to the clone API.
 */

/** Default title for a clone: `Clone of <source title>`, capped at 200. */
export function defaultCloneTitle(sourceTitle: string): string {
  return `Clone of ${sourceTitle}`.slice(0, 200);
}

/** Validates the clone draft; returns an error string or `null`. */
export function validateCloneDraft(draft: { title: string }): string | null {
  const title = draft.title.trim();
  if (title === "") return "Give your clone a title";
  if (title.length > 200) return "Title is too long (200 characters max)";
  return null;
}

export interface CloneListModalProps {
  open: boolean;
  onClose: () => void;
  source: Pick<PublicReadingList, "title" | "slug" | "ownerUsername" | "entryCount" | "likesCount">;
  /** Called with validated clone options on confirm. */
  onClone?: (options: CloneListInput) => void | Promise<void>;
}

const control =
  "w-full rounded border border-hairline bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-blue";

/** Clone confirmation dialog. */
export function CloneListModal({ open, onClose, source, onClone }: CloneListModalProps) {
  const [title, setTitle] = useState(() => defaultCloneTitle(source.title));
  const [visibility, setVisibility] = useState<"public" | "private">("public");
  const [error, setError] = useState<string | null>(null);
  const [cloning, setCloning] = useState(false);

  useEffect(() => {
    if (open) {
      setTitle(defaultCloneTitle(source.title));
      setVisibility("public");
      setError(null);
      setCloning(false);
    }
  }, [open, source.title]);

  const confirm = async () => {
    const problem = validateCloneDraft({ title });
    setError(problem);
    if (problem !== null) return;
    setCloning(true);
    try {
      await onClone?.({ title: title.trim(), visibility });
      onClose();
    } catch {
      setError("Could not clone this list — try again");
    } finally {
      setCloning(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} label={`Clone ${source.title}`} size="sm">
      <h2 className="font-serif text-xl text-ink">Clone this list</h2>
      <p className="mt-2 text-sm text-ink-body">
        You&rsquo;ll get your own copy of{" "}
        <strong className="text-ink">{source.title}</strong> by {source.ownerUsername} —{" "}
        {source.entryCount} {source.entryCount === 1 ? "book" : "books"}, {source.likesCount}{" "}
        likes. Fork it, then make it yours.
      </p>

      <form
        className="mt-4 space-y-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void confirm();
        }}
      >
        <div>
          <label htmlFor="clone-title" className="micro-label text-ink-muted">
            Your list title
          </label>
          <input
            id="clone-title"
            type="text"
            value={title}
            maxLength={200}
            onChange={(e) => setTitle(e.target.value)}
            className={`${control} mt-1.5`}
            aria-invalid={error !== null}
          />
        </div>
        <div>
          <label htmlFor="clone-visibility" className="micro-label text-ink-muted">
            Visibility
          </label>
          <select
            id="clone-visibility"
            value={visibility}
            onChange={(e) => setVisibility(e.target.value as "public" | "private")}
            className={`${control} mt-1.5`}
          >
            <option value="public">Public — anyone can view and clone</option>
            <option value="private">Private — only you</option>
          </select>
        </div>
        {error !== null ? (
          <p role="alert" className="text-xs text-accent-orange">
            {error}
          </p>
        ) : null}
        <div className="flex items-center justify-end gap-3">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={cloning}>
            Clone list
          </Button>
        </div>
      </form>
    </Modal>
  );
}
