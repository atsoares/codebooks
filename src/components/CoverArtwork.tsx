import type { BookVisualIdentity } from '../types/storybook';

interface CoverArtworkProps {
  motif: BookVisualIdentity['motif'];
  accent: string;
  className?: string;
}

/**
 * Procedural technical-engraving cover plates inspired by classic technical publishing
 * and Stripe Press technical monographs (100% deterministic SVG).
 */
export function CoverArtwork({ motif, accent, className }: CoverArtworkProps) {
  const plateFrame = (
    <g stroke={accent} strokeOpacity="0.22" strokeWidth="0.7" fill="none">
      {/* Fine registration corner ticks */}
      <path d="M14 22 V14 H22 M218 14 H226 V22 M14 178 V186 H22 M218 186 H226 V178" />
      <circle cx="120" cy="100" r="82" strokeDasharray="2 6" strokeOpacity="0.18" />
    </g>
  );

  switch (motif) {
    case 'constellation':
      return (
        <svg viewBox="0 0 240 200" className={className} aria-hidden="true">
          {plateFrame}
          <g stroke={accent} strokeOpacity="0.45" strokeWidth="0.9">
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
            <line x1="78" y1="92" x2="154" y2="96" strokeDasharray="3 3" />
            <line x1="94" y1="54" x2="162" y2="142" strokeOpacity="0.25" />
          </g>
          <circle cx="122" cy="102" r="24" fill="none" stroke={accent} strokeOpacity="0.28" strokeWidth="0.9" />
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
          </g>
        </svg>
      );

    case 'blueprint-grid':
      return (
        <svg viewBox="0 0 240 200" className={className} aria-hidden="true">
          {plateFrame}
          <g stroke={accent} strokeOpacity="0.3" strokeWidth="0.8" fill="none">
            <rect x="34" y="28" width="172" height="144" rx="4" />
            <line x1="88" y1="28" x2="88" y2="172" />
            <line x1="34" y1="76" x2="206" y2="76" />
            <line x1="88" y1="128" x2="206" y2="128" />
          </g>
          <g stroke={accent} strokeOpacity="0.82" strokeWidth="1.2" fill="none">
            <rect x="102" y="42" width="88" height="22" rx="3" />
            <rect x="102" y="90" width="54" height="24" rx="3" />
            <rect x="164" y="90" width="26" height="24" rx="3" strokeOpacity="0.45" />
            <circle cx="61" cy="52" r="10" />
            <circle cx="61" cy="52" r="3.5" fill={accent} fillOpacity="0.7" />
            <line x1="48" y1="100" x2="74" y2="100" />
            <line x1="48" y1="112" x2="68" y2="112" />
            <line x1="102" y1="148" x2="182" y2="148" strokeDasharray="4 4" />
          </g>
        </svg>
      );

    case 'waveform':
      return (
        <svg viewBox="0 0 240 200" className={className} aria-hidden="true">
          {plateFrame}
          <g fill="none" stroke={accent} strokeLinecap="round">
            <path
              d="M 24 100 Q 48 44 72 100 T 120 100 T 168 100 T 216 100"
              strokeWidth="1.7"
              strokeOpacity="0.92"
            />
            <path
              d="M 24 100 Q 48 68 72 100 T 120 100 T 168 100 T 216 100"
              strokeWidth="1.1"
              strokeOpacity="0.54"
            />
            <path
              d="M 24 100 Q 48 136 72 100 T 120 100 T 168 100 T 216 100"
              strokeWidth="1.1"
              strokeOpacity="0.38"
            />
            <line x1="24" y1="100" x2="216" y2="100" strokeOpacity="0.24" strokeDasharray="2 5" />
            <circle cx="72" cy="100" r="3.2" fill={accent} fillOpacity="0.9" />
            <circle cx="120" cy="100" r="4" fill={accent} fillOpacity="0.95" />
            <circle cx="168" cy="100" r="3.2" fill={accent} fillOpacity="0.9" />
          </g>
        </svg>
      );

    case 'monolith':
      return (
        <svg viewBox="0 0 240 200" className={className} aria-hidden="true">
          {plateFrame}
          <g stroke={accent} fill="none">
            <rect x="68" y="32" width="104" height="136" rx="3" strokeOpacity="0.76" strokeWidth="1.25" />
            <rect x="82" y="46" width="76" height="108" rx="2" strokeOpacity="0.34" strokeWidth="0.9" strokeDasharray="3 3" />
            <circle cx="120" cy="100" r="34" strokeOpacity="0.62" strokeWidth="1.1" />
            <polygon points="120,72 148,100 120,128 92,100" strokeOpacity="0.55" strokeWidth="1" />
            <circle cx="120" cy="100" r="6" fill={accent} fillOpacity="0.85" />
            <line x1="38" y1="100" x2="202" y2="100" strokeOpacity="0.28" />
          </g>
        </svg>
      );

    case 'editorial-lines':
    default:
      return (
        <svg viewBox="0 0 240 200" className={className} aria-hidden="true">
          {plateFrame}
          <g stroke={accent} strokeOpacity="0.65" strokeWidth="1.1" fill="none">
            <rect x="44" y="38" width="152" height="124" rx="3" strokeOpacity="0.28" />
            <line x1="60" y1="62" x2="180" y2="62" />
            <line x1="60" y1="82" x2="152" y2="82" strokeOpacity="0.45" />
            <line x1="60" y1="104" x2="180" y2="104" strokeWidth="1.5" strokeOpacity="0.9" />
            <line x1="60" y1="124" x2="140" y2="124" strokeOpacity="0.45" />
            <line x1="60" y1="142" x2="168" y2="142" strokeOpacity="0.32" strokeDasharray="3 3" />
          </g>
        </svg>
      );
  }
}
