import { fallbackCoverSpec } from "@/lib/books/fallbackCover";

export interface FallbackCoverProps {
  title: string;
  author?: string | null;
  className?: string;
}

/**
 * Typographic 2:3 fallback cover for books with no artwork anywhere.
 *
 * Serif title set over a deep Letterboxd surface with a single accent —
 * deterministic per title (see `fallbackCoverSpec`), so shelves of
 * cover-less books still read as a designed grid.
 */
export function FallbackCover({ title, author, className = "" }: FallbackCoverProps) {
  const spec = fallbackCoverSpec(title, author);
  const { palette } = spec;

  return (
    <span
      role="img"
      aria-label={`Cover of ${spec.title}`}
      className={`relative block aspect-[2/3] w-full overflow-hidden rounded-sm ${className}`}
      style={{
        backgroundColor: palette.background,
        boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.1)",
      }}
    >
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-1"
        style={{ backgroundColor: palette.accent }}
      />
      <span className="absolute inset-0 flex flex-col justify-between p-3">
        <span
          className="font-display font-semibold leading-tight"
          style={{ color: palette.text, fontSize: "clamp(0.65rem, 1.1vw + 0.45rem, 1rem)" }}
        >
          {spec.titleLines.map((line, index) => (
            // eslint-disable-next-line react/no-array-index-key
            <span key={index} className="block">
              {line}
            </span>
          ))}
        </span>
        <span className="flex flex-col gap-1">
          <span
            aria-hidden="true"
            className="block h-px w-6"
            style={{ backgroundColor: palette.accent }}
          />
          {spec.author !== null ? (
            <span
              className="micro-label truncate"
              style={{ color: palette.muted }}
            >
              {spec.author}
            </span>
          ) : null}
        </span>
      </span>
    </span>
  );
}
