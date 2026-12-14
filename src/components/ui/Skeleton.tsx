export interface SkeletonProps {
  /** Tailwind width utility, e.g. `w-24`. */
  width?: string;
  /** Tailwind height utility, e.g. `h-4`. */
  height?: string;
  /** Renders a circle (avatars) instead of a rounded bar. */
  rounded?: "sm" | "full";
  className?: string;
}

/**
 * Shimmering placeholder block used while content loads.
 */
export function Skeleton({
  width = "w-full",
  height = "h-4",
  rounded = "sm",
  className = "",
}: SkeletonProps) {
  return (
    <span
      aria-hidden="true"
      className={`block animate-pulse bg-surface-raised ${
        rounded === "full" ? "rounded-full" : "rounded-sm"
      } ${width} ${height} ${className}`}
    />
  );
}

export interface SkeletonPosterProps {
  className?: string;
}

/** 2:3 cover placeholder matching `BookPosterCard` dimensions. */
export function SkeletonPoster({ className = "" }: SkeletonPosterProps) {
  return (
    <span
      aria-hidden="true"
      className={`relative block aspect-[2/3] w-full overflow-hidden rounded-sm bg-surface-raised ${className}`}
    >
      <span className="absolute inset-0 animate-pulse bg-gradient-to-r from-transparent via-surface-hover/40 to-transparent" />
    </span>
  );
}
