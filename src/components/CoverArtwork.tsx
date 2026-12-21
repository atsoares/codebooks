import type { BookVisualIdentity } from '../types/storybook';

interface CoverArtworkProps {
  motif: BookVisualIdentity['motif'];
  accent: string;
  className?: string;
}

/**
 * Procedural minimalist editorial cover artwork inspired by contemporary
 * hardcover coffee-table publications.
 */
export function CoverArtwork({ motif, accent, className }: CoverArtworkProps) {
  switch (motif) {
    case 'constellation':
      return (
        <svg viewBox="0 0 240 200" className={className} aria-hidden="true">
          <g stroke={accent} strokeOpacity="0.42" strokeWidth="0.9">
            <line x1="48" y1="96" x2="94" y2="54" />
            <line x1="94" y1="54" x2="146" y2="48" />
            <line x1="146" y1="48" x2="188" y2="84" />
            <line x1="188" y1="84" x2="162" y2="142" />
            <line x1="162" y1="142" x2="104" y2="154" />
            <line x1="104" y1="154" x2="58" y2="132" />
            <line x1="58" y1="132" x2="48" y2="96" />
            <line x1="94" y1="54" x2="122" y2="102" />
            <line x1="146" y1="48" x2="122" y2="102" />
            <line x1="188" y1="84" x2="122" y2="102" />
            <line x1="162" y1="142" x2="122" y2="102" />
            <line x1="104" y1="154" x2="122" y2="102" />
            <line x1="58" y1="132" x2="122" y2="102" />
            <line x1="78" y1="92" x2="154" y2="96" />
            <line x1="94" y1="54" x2="162" y2="142" />
          </g>
          <g fill={accent}>
            <circle cx="122" cy="102" r="5.5" fillOpacity="0.95" />
            <circle cx="94" cy="54" r="3.6" fillOpacity="0.85" />
            <circle cx="146" cy="48" r="4.2" fillOpacity="0.9" />
            <circle cx="188" cy="84" r="3.2" fillOpacity="0.82" />
            <circle cx="162" cy="142" r="4.6" fillOpacity="0.9" />
            <circle cx="104" cy="154" r="3.5" fillOpacity="0.8" />
            <circle cx="58" cy="132" r="3.8" fillOpacity="0.85" />
            <circle cx="48" cy="96" r="2.8" fillOpacity="0.78" />
            <circle cx="78" cy="92" r="2.2" fillOpacity="0.65" />
            <circle cx="154" cy="96" r="2.4" fillOpacity="0.7" />
            <circle cx="118" cy="34" r="1.8" fillOpacity="0.55" />
            <circle cx="196" cy="118" r="1.8" fillOpacity="0.55" />
            <circle cx="64" cy="64" r="1.6" fillOpacity="0.5" />
          </g>
        </svg>
      );

    case 'blueprint-grid':
      return (
        <svg viewBox="0 0 240 200" className={className} aria-hidden="true">
          <g stroke={accent} strokeOpacity="0.28" strokeWidth="0.8" fill="none">
            <rect x="34" y="28" width="172" height="144" rx="4" />
            <line x1="88" y1="28" x2="88" y2="172" />
            <line x1="34" y1="76" x2="206" y2="76" />
            <line x1="88" y1="128" x2="206" y2="128" />
          </g>
          <g stroke={accent} strokeOpacity="0.78" strokeWidth="1.2" fill="none">
            <rect x="102" y="42" width="88" height="22" rx="2" />
            <rect x="102" y="90" width="54" height="24" rx="2" />
            <circle cx="61" cy="52" r="9" />
            <line x1="48" y1="100" x2="74" y2="100" />
            <line x1="48" y1="112" x2="68" y2="112" />
            <line x1="102" y1="148" x2="182" y2="148" strokeDasharray="4 4" />
          </g>
        </svg>
      );

    case 'waveform':
      return (
        <svg viewBox="0 0 240 200" className={className} aria-hidden="true">
          <g fill="none" stroke={accent} strokeLinecap="round">
            <path
              d="M 24 100 Q 48 48 72 100 T 120 100 T 168 100 T 216 100"
              strokeWidth="1.6"
              strokeOpacity="0.88"
            />
            <path
              d="M 24 100 Q 48 70 72 100 T 120 100 T 168 100 T 216 100"
              strokeWidth="1.1"
              strokeOpacity="0.52"
            />
            <path
              d="M 24 100 Q 48 134 72 100 T 120 100 T 168 100 T 216 100"
              strokeWidth="1.1"
              strokeOpacity="0.38"
            />
            <line x1="24" y1="100" x2="216" y2="100" strokeOpacity="0.22" strokeDasharray="2 5" />
          </g>
        </svg>
      );

    case 'monolith':
      return (
        <svg viewBox="0 0 240 200" className={className} aria-hidden="true">
          <g stroke={accent} fill="none">
            <rect x="70" y="34" width="100" height="132" strokeOpacity="0.72" strokeWidth="1.2" />
            <circle cx="120" cy="100" r="34" strokeOpacity="0.55" strokeWidth="1" />
            <line x1="42" y1="100" x2="198" y2="100" strokeOpacity="0.32" />
          </g>
        </svg>
      );

    case 'editorial-lines':
    default:
      return (
        <svg viewBox="0 0 240 200" className={className} aria-hidden="true">
          <g stroke={accent} strokeOpacity="0.6" strokeWidth="1">
            <line x1="46" y1="54" x2="194" y2="54" />
            <line x1="46" y1="74" x2="164" y2="74" strokeOpacity="0.4" />
            <line x1="46" y1="102" x2="194" y2="102" strokeOpacity="0.85" />
            <line x1="46" y1="122" x2="146" y2="122" strokeOpacity="0.4" />
            <line x1="46" y1="146" x2="194" y2="146" strokeOpacity="0.3" />
          </g>
        </svg>
      );
  }
}
