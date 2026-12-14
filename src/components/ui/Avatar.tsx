export interface AvatarProps {
  /** Absolute or remote avatar URL; falls back to initials when absent. */
  src?: string | null;
  /** Display name used for initials and alt text. */
  name: string;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}

const sizeClasses: Record<NonNullable<AvatarProps["size"]>, string> = {
  xs: "h-6 w-6 text-[10px]",
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-16 w-16 text-lg",
};

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return "?";
  }
  const first = parts[0] ?? "";
  const second = parts.length > 1 ? (parts[parts.length - 1] ?? "") : "";
  return (first[0] ?? "").toUpperCase() + (second[0] ?? "").toUpperCase();
}

/**
 * Circular member avatar with deterministic initials fallback.
 */
export function Avatar({ src, name, size = "md", className = "" }: AvatarProps) {
  const classes = `shrink-0 rounded-full object-cover ring-1 ring-hairline ${sizeClasses[size]} ${className}`;

  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={name} className={classes} loading="lazy" />;
  }

  return (
    <span
      role="img"
      aria-label={name}
      className={`inline-flex items-center justify-center bg-surface-raised font-semibold uppercase text-ink-body ${classes}`}
    >
      {initialsOf(name)}
    </span>
  );
}
