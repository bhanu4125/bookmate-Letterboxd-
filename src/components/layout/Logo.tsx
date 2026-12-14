import Link from "next/link";

export interface LogoProps {
  className?: string;
}

/**
 * Bookmate wordmark — green square glyph + sans logotype.
 */
export function Logo({ className = "" }: LogoProps) {
  return (
    <Link
      href="/"
      aria-label="Bookmate home"
      className={`flex items-center gap-2 transition-opacity duration-fast ease-bm hover:opacity-80 ${className}`}
    >
      <span
        aria-hidden="true"
        className="flex h-7 w-7 items-center justify-center rounded-sm bg-accent-green font-display text-base font-bold text-[#14181C]"
      >
        B
      </span>
      <span className="font-sans text-lg font-bold tracking-tight text-ink">
        bookmate
      </span>
    </Link>
  );
}
