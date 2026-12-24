/**
 * Accessible skip-to-content link for keyboard and screen-reader navigation.
 */
export function SkipLink({ targetId = "main-content" }: { targetId?: string }) {
  return (
    <a
      href={`#${targetId}`}
      className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-accent-green focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-[#14181C]"
    >
      Skip to main content
    </a>
  );
}
