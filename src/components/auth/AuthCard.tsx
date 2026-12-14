import type { ReactNode } from "react";

export interface AuthCardProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  /** Rendered below a hairline divider — account switch links, legal copy. */
  footer?: ReactNode;
}

/**
 * The centred card every auth surface shares: serif headline, muted subtitle,
 * hairline-separated footer.
 */
export function AuthCard({ title, subtitle, children, footer }: AuthCardProps) {
  return (
    <section className="rounded border border-hairline bg-surface p-6 shadow-card sm:p-8">
      <header className="mb-6">
        <h1 className="display text-3xl font-semibold">{title}</h1>
        {subtitle !== undefined ? (
          <p className="prose-body mt-1.5 text-ink-muted">{subtitle}</p>
        ) : null}
      </header>

      {children}

      {footer !== undefined ? (
        <div className="mt-6 border-t border-hairline pt-5 text-center font-sans text-sm text-ink-muted">
          {footer}
        </div>
      ) : null}
    </section>
  );
}
