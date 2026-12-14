import Link from "next/link";

const FOOTER_LINKS: ReadonlyArray<{ href: string; label: string }> = [
  { href: "/books", label: "Browse" },
  { href: "/lists", label: "Lists" },
  { href: "/members", label: "Members" },
  { href: "/settings", label: "Settings" },
];

/**
 * Slim dark footer with muted micro-label links.
 */
export function Footer() {
  return (
    <footer className="mt-auto border-t border-hairline bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 py-8 sm:flex-row sm:justify-between">
        <p className="micro-label">Bookmate — Letterboxd for books</p>
        <nav aria-label="Footer" className="flex flex-wrap gap-4">
          {FOOTER_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="micro-label text-ink-muted transition-colors duration-fast ease-bm hover:text-ink"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <p className="text-xs text-ink-muted">
          Built with Next.js · Data via Open Library &amp; Google Books
        </p>
      </div>
    </footer>
  );
}
