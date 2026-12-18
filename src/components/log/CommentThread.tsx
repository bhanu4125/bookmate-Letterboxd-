"use client";

import Link from "next/link";
import { useState } from "react";

import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import type { PublicComment } from "@/lib/db/models/comment";
import type { ThreadedComment } from "@/lib/services/commentService";

/**
 * CommentThread — a review's conversation.
 *
 * Top-level comments render as rows; replies indent beneath their
 * parent (the service guarantees one level). Each row can be
 * replied-to inline, and the footer holds the new-comment box.
 * All mutations flow through host callbacks (`onPost`, `onDelete`)
 * so the thread stays presentation-only and testable; the API
 * routes live at `/api/reviews/[id]/comments`.
 */

export interface CommentThreadProps {
  thread: readonly ThreadedComment[];
  /** Current viewer id — enables delete on their own comments. */
  currentUserId?: string | null;
  /** Posts a comment; resolve to close the composer. */
  onPost?: (body: string, parentId: string | null) => void | Promise<void>;
  onDelete?: (comment: PublicComment) => void | Promise<void>;
  /** Max replies shown before a "+N more" line (host paginates). */
  className?: string;
}

const control =
  "w-full rounded border border-hairline bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-blue";

function CommentRow({
  comment,
  currentUserId,
  onReply,
  onDelete,
  indented = false,
}: {
  comment: PublicComment;
  currentUserId?: string | null;
  onReply?: (parentId: string) => void;
  onDelete?: (comment: PublicComment) => void;
  indented?: boolean;
}) {
  const isOwn = currentUserId !== null && currentUserId !== undefined && comment.userId === currentUserId;
  return (
    <li className={indented ? "ml-8 border-l border-hairline pl-3" : ""}>
      <div className="flex gap-2.5">
        <Avatar name={comment.username} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="text-xs text-ink-muted">
            <Link href={comment.profileUrl} className="micro-label text-accent-blue hover:text-ink">
              {comment.username}
            </Link>{" "}
            · {new Date(comment.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}
            {comment.editedAt !== null ? " · edited" : ""}
          </p>
          <p className="mt-0.5 whitespace-pre-wrap text-sm leading-relaxed text-ink-body">
            {comment.body}
          </p>
          <div className="mt-1 flex items-center gap-3 text-[11px] text-ink-muted">
            <span className="tabular-nums" aria-label={`${comment.likesCount} likes`}>
              ♥ {comment.likesCount}
            </span>
            {!indented && onReply !== undefined ? (
              <button
                type="button"
                onClick={() => onReply(comment.id)}
                className="uppercase tracking-widest transition-colors duration-fast hover:text-accent-blue"
              >
                Reply
              </button>
            ) : null}
            {isOwn && onDelete !== undefined ? (
              <button
                type="button"
                onClick={() => onDelete(comment)}
                className="uppercase tracking-widest transition-colors duration-fast hover:text-accent-orange"
              >
                Delete
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </li>
  );
}

/** Comment composer for a new top-level comment or a reply. */
export function CommentComposer({
  parentId,
  onPost,
  onCancel,
  label = "Join the conversation",
}: {
  parentId: string | null;
  onPost?: (body: string, parentId: string | null) => void | Promise<void>;
  onCancel?: () => void;
  label?: string;
}) {
  const [body, setBody] = useState("");
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (body.trim() === "") {
      setError("Comment text is required");
      return;
    }
    setPosting(true);
    setError(null);
    try {
      await onPost?.(body.trim(), parentId);
      setBody("");
    } catch {
      setError("Could not post your comment — try again");
    } finally {
      setPosting(false);
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <label htmlFor={`comment-body-${parentId ?? "root"}`} className="micro-label text-ink-muted">
        {parentId === null ? label : "Your reply"}
      </label>
      <textarea
        id={`comment-body-${parentId ?? "root"}`}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        rows={parentId === null ? 3 : 2}
        maxLength={2000}
        placeholder="Add a comment…"
        className={`${control} mt-1.5`}
        aria-invalid={error !== null}
      />
      {error !== null ? (
        <p role="alert" className="mt-1 text-xs text-accent-orange">
          {error}
        </p>
      ) : null}
      <div className="mt-2 flex items-center gap-2">
        <span className="text-xs tabular-nums text-ink-muted">{body.length}/2000</span>
        <span className="ml-auto flex gap-2">
          {onCancel !== undefined ? (
            <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
              Cancel
            </Button>
          ) : null}
          <Button type="submit" variant="primary" size="sm" loading={posting}>
            Post
          </Button>
        </span>
      </div>
    </form>
  );
}

/**
 * Threaded comment list with inline reply composers and an honest
 * empty state. Purely presentational: hosts own fetching/mutation.
 */
export function CommentThread({
  thread,
  currentUserId = null,
  onPost,
  onDelete,
  className = "",
}: CommentThreadProps) {
  const [replyTo, setReplyTo] = useState<string | null>(null);

  if (thread.length === 0) {
    return (
      <section aria-label="Comments" className={`rounded border border-hairline bg-surface p-4 ${className}`}>
        <h3 className="micro-label text-ink-muted">Comments</h3>
        <p className="mt-2 text-sm text-ink-body">No comments yet — start the conversation.</p>
        {onPost !== undefined ? (
          <div className="mt-4">
            <CommentComposer parentId={null} onPost={onPost} />
          </div>
        ) : null}
      </section>
    );
  }

  return (
    <section aria-label="Comments" className={`rounded border border-hairline bg-surface p-4 ${className}`}>
      <h3 className="micro-label text-ink-muted">
        Comments <span className="tabular-nums">({thread.reduce((n, c) => n + 1 + c.replies.length, 0)})</span>
      </h3>
      <ul className="mt-4 space-y-4">
        {thread.map((comment) => (
          <li key={comment.id} className="space-y-3">
            <CommentRow
              comment={comment}
              currentUserId={currentUserId}
              onReply={onPost !== undefined ? setReplyTo : undefined}
              onDelete={onDelete}
            />
            {comment.replies.length > 0 ? (
              <ul className="space-y-3">
                {comment.replies.map((reply) => (
                  <CommentRow
                    key={reply.id}
                    comment={reply}
                    currentUserId={currentUserId}
                    onDelete={onDelete}
                    indented
                  />
                ))}
              </ul>
            ) : null}
            {replyTo === comment.id ? (
              <div className="ml-8 border-l border-hairline pl-3">
                <CommentComposer
                  parentId={comment.id}
                  onPost={async (body, parentId) => {
                    await onPost?.(body, parentId);
                    setReplyTo(null);
                  }}
                  onCancel={() => setReplyTo(null)}
                />
              </div>
            ) : null}
          </li>
        ))}
      </ul>
      {onPost !== undefined ? (
        <div className="mt-5 border-t border-hairline pt-4">
          <CommentComposer parentId={null} onPost={onPost} />
        </div>
      ) : null}
    </section>
  );
}
