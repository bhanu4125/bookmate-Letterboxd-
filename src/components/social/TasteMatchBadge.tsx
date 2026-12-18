import type { TasteMatchResult, TasteTier } from "@/lib/services/tasteMatchService";

/**
 * TasteMatchBadge — the compatibility chip on member surfaces.
 *
 * Emerald for kindred/great matches, blue for compatible, muted
 * for different shelves, and an honest "Not enough overlap" state
 * (never a fake percentage) when the calculator lacks data.
 * Pure presentation over `TasteMatchResult`.
 */

/** Accent classes per tier (Letterboxd tokens). */
export function tierClasses(tier: TasteTier): string {
  switch (tier) {
    case "Kindred spirits":
      return "border-accent-green text-accent-green";
    case "Great taste match":
      return "border-accent-green/70 text-accent-green";
    case "Compatible":
      return "border-accent-blue text-accent-blue";
    case "Different shelves":
      return "border-hairline text-ink-muted";
    case "Not enough overlap":
      return "border-dashed border-hairline text-ink-muted";
    default:
      return "border-hairline text-ink-muted";
  }
}

/** Short badge label for a match result (`97% · Kindred spirits`). */
export function tasteBadgeLabel(match: TasteMatchResult): string {
  if (match.score === null) return "Not enough overlap yet";
  return `${match.score}% · ${match.tier}`;
}

/** Supporting line (`12 books in common · 1 shared like`). */
export function tasteBadgeDetail(match: TasteMatchResult): string {
  const books = match.commonBooks === 1 ? "1 book" : `${match.commonBooks} books`;
  const likes =
    match.sharedLikes === 1 ? "1 shared like" : `${match.sharedLikes} shared likes`;
  return `${books} in common · ${likes}`;
}

export interface TasteMatchBadgeProps {
  match: TasteMatchResult;
  size?: "sm" | "md";
  /** Show the detail line (md only). */
  showDetail?: boolean;
  className?: string;
}

/** Compatibility pill with score, tier, and optional detail. */
export function TasteMatchBadge({
  match,
  size = "md",
  showDetail = true,
  className = "",
}: TasteMatchBadgeProps) {
  const padding = size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs";
  return (
    <span
      className={`inline-flex flex-col rounded border bg-surface ${padding} ${tierClasses(match.tier)} ${className}`}
      aria-label={`Taste match: ${tasteBadgeLabel(match)}`}
    >
      <span className="font-semibold tabular-nums">{tasteBadgeLabel(match)}</span>
      {size === "md" && showDetail ? (
        <span className="text-[11px] font-normal text-ink-muted">
          {tasteBadgeDetail(match)}
        </span>
      ) : null}
    </span>
  );
}

/**
 * SocialProof — "Followed by amy, cleo +2 others" line used under
 * member names on network/members surfaces.
 */
export function mutualFollowers(
  viewerFollowingUsernames: readonly string[],
  memberFollowerUsernames: readonly string[],
): string[] {
  const following = new Set(viewerFollowingUsernames.map((u) => u.toLowerCase()));
  const seen = new Set<string>();
  const result: string[] = [];
  for (const username of memberFollowerUsernames) {
    const key = username.toLowerCase();
    if (following.has(key) && !seen.has(key)) {
      seen.add(key);
      result.push(username);
    }
  }
  return result;
}

/** Prose for a mutual-follower list (`amy, cleo +2 others`). */
export function socialProofLine(usernames: readonly string[]): string {
  if (usernames.length === 0) return "";
  if (usernames.length === 1) return `Followed by ${usernames[0]}`;
  if (usernames.length === 2) return `Followed by ${usernames[0]} and ${usernames[1]}`;
  const extra = usernames.length - 2;
  return `Followed by ${usernames[0]}, ${usernames[1]} +${extra} other${extra === 1 ? "" : "s"}`;
}

export interface SocialProofProps {
  usernames: readonly string[];
  className?: string;
}

/** Muted one-line social proof (renders nothing when empty). */
export function SocialProof({ usernames, className = "" }: SocialProofProps) {
  const line = socialProofLine(usernames);
  if (line === "") return null;
  return <p className={`text-xs text-ink-muted ${className}`}>{line}</p>;
}
