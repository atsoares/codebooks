interface CodebooksLogoProps {
  size?: 'sm' | 'md' | 'lg';
  variant?: 'dark' | 'light';
  showDotDev?: boolean;
  /** When true, plays the continuous page-flipping loader animation. */
  loading?: boolean;
  /** Optional subtitle/status shown beside the animated mark in loading mode. */
  loadingLabel?: string;
}

/**
 * Codebooks 2.0 Brand Lockup:
 * Open book with < / > code tags (amber slash spine + blue angle brackets)
 * paired with modern geometric Inter Bold lowercase `codebooks`.
 * Features a signature CSS page-flip micro-animation on hover and during loading.
 */
export function CodebooksLogo({
  size = 'md',
  variant = 'dark',
  showDotDev = true,
  loading = false,
  loadingLabel,
}: CodebooksLogoProps) {
  const dims =
    size === 'lg' ? { w: 48, h: 40 } : size === 'sm' ? { w: 28, h: 23 } : { w: 34, h: 28 };
  const strokeMain = variant === 'light' ? '#18181B' : 'var(--cb-text, #F3F4F6)';
  const strokeBracket = variant === 'light' ? '#2563EB' : 'var(--cb-blue, #60A5FA)';
  const strokeSlash = variant === 'light' ? '#D97706' : 'var(--cb-amber, #F59E0B)';

  return (
    <span
      className={`cb-logo cb-logo-${size} cb-logo-${variant}${loading ? ' is-loading' : ''}`}
    >
      <svg
        className="cb-logo-mark"
        width={dims.w}
        height={dims.h}
        viewBox="0 0 44 36"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M22 6C16.5 3.5 9 3.5 3 6V30C9 27.5 16.5 27.5 22 30M22 6C27.5 3.5 35 3.5 41 6V30C35 27.5 27.5 27.5 22 30"
          stroke={strokeMain}
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Animated turning leaf across the center slash */}
        <path
          className="cb-logo-leaf"
          d="M22 6C25.5 4.2 29.5 4.8 33 7.5V28.5C29.5 26.2 25.5 26.2 22 30V6Z"
          fill="rgba(96, 165, 250, 0.2)"
          stroke={strokeBracket}
          strokeWidth="1.6"
        />
        <path
          d="M24.5 9.5L19.5 25.5"
          stroke={strokeSlash}
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M13 13.5L9 17.5L13 21.5M31 13.5L35 17.5L31 21.5"
          stroke={strokeBracket}
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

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
