interface CodebooksLogoProps {
  size?: 'sm' | 'md' | 'lg';
  variant?: 'dark' | 'light';
  showDotDev?: boolean;
  /** When true, plays a subtle continuous bracket breathing animation. */
  loading?: boolean;
  /** Optional subtitle/status shown beside the animated mark in loading mode. */
  loadingLabel?: string;
}

/**
 * Codebooks Minimalist Brand Lockup (Logo 01 — Kinetic Brackets):
 * Bare geometric `</>` mark in JetBrains Mono paired with clean Inter `codebooks.dev`.
 * On hover (in both Header and Footer), `<` and `>` gently open outward like a hardcover book.
 */
export function CodebooksLogo({
  size = 'md',
  variant = 'dark',
  showDotDev = true,
  loading = false,
  loadingLabel,
}: CodebooksLogoProps) {
  return (
    <span
      className={`cb-logo cb-logo-${size} cb-logo-${variant}${loading ? ' is-loading' : ''}`}
    >
      <span className="cb-logo-brackets" aria-hidden="true">
        <span className="cb-logo-lt">&lt;</span>
        <span className="cb-logo-slash">/</span>
        <span className="cb-logo-gt">&gt;</span>
      </span>

      {loadingLabel ? (
        <span className="cb-logo-loading-text">{loadingLabel}</span>
      ) : (
        <span className="cb-logo-wordmark-wrap">
          <span className="cb-logo-wordmark">codebooks</span>
          {showDotDev && <span className="cb-logo-dotdev">.dev</span>}
        </span>
      )}
    </span>
  );
}
