"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { postJson } from "@/lib/api/client";

/**
 * FollowButton — optimistic follow toggle for member surfaces.
 *
 * Default behaviour posts to `/api/members/[username]/follow` and
 * flips instantly, rolling back on failure; hosts can override via
 * `onToggle` (tests, custom transports). Self-follows and anonymous
 * viewers render a disabled "Follow" (the page hides it for self
 * profiles; the guard here is belt-and-braces).
 */

export interface FollowButtonProps {
  /** Target member handle (drives the default API path). */
  username: string;
  /** Target member id (self-follow guard). */
  userId?: string;
  /** Signed-in viewer's id, when known. */
  currentUserId?: string | null;
  initialFollowing?: boolean;
  /** Host override: returns the new following state. */
  onToggle?: (following: boolean) => boolean | Promise<boolean>;
  className?: string;
}

/** Toggle outcome returned by the follow API. */
export interface FollowToggleResponse {
  following: boolean;
  followersCount: number;
  followingCount: number;
}

/**
 * Follow/unfollow pill with optimistic state and rollback.
 * Emerald when following (Letterboxd's "in your circle" state).
 */
export function FollowButton({
  username,
  userId,
  currentUserId = null,
  initialFollowing = false,
  onToggle,
  className = "",
}: FollowButtonProps) {
  const [following, setFollowing] = useState(initialFollowing);
  const [pending, setPending] = useState(false);

  const isSelf = userId !== undefined && currentUserId !== null && userId === currentUserId;
  const disabled = pending || isSelf || currentUserId === null;

  const toggle = async () => {
    if (disabled) return;
    const previous = following;
    const next = !previous;
    setFollowing(next);
    setPending(true);
    try {
      if (onToggle !== undefined) {
        const confirmed = await onToggle(next);
        setFollowing(confirmed);
      } else {
        const result = await postJson<FollowToggleResponse>(
          `/api/members/${encodeURIComponent(username)}/follow`,
          {},
        );
        setFollowing(result.following);
      }
    } catch {
      setFollowing(previous);
    } finally {
      setPending(false);
    }
  };

  return (
    <Button
      type="button"
      variant={following ? "secondary" : "primary"}
      size="sm"
      disabled={disabled}
      onClick={() => void toggle()}
      aria-pressed={following}
      aria-label={following ? `Unfollow ${username}` : `Follow ${username}`}
      className={className}
    >
      {following ? "✓ Following" : `Follow ${username}`}
    </Button>
  );
}
