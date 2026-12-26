import type { CSSProperties } from 'react';
import { getStackBinding } from '../lib/bookBinding';
import type { BookVisualIdentity } from '../types/storybook';
import { CoverArtwork } from './CoverArtwork';

export interface UnifiedBookCoverFaceProps {
  title: string;
  owner: string;
  repo: string;
  primaryLanguage: string;
  period: string;
  motif: BookVisualIdentity['motif'];
  pageCount?: number;
  isPrivate?: boolean;
  hasAuthorEdition?: boolean;
  customCoverColor?: string;
  customCoverAccent?: string;
  className?: string;
  sheenOpacity?: number;
}

/**
 * Single Source of Truth for Hardcover Front Design across the entire app:
 * - Spine Shelf (rotated front cover)
 * - Grid View cards
 * - Closed Book Details & Colophon screen
 * - 3D Book Opening / Closing animation leaf
 *
 * Zero floating buttons, zero neon bars, strictly muted cloth & archival paper palettes.
 */
export function UnifiedBookCoverFace({
  title,
  owner,
  repo,
  primaryLanguage,
  period,
  motif,
  pageCount,
  isPrivate = false,
  hasAuthorEdition = false,
  customCoverColor,
  customCoverAccent,
  className = '',
  sheenOpacity,
}: UnifiedBookCoverFaceProps) {
  const binding = getStackBinding(primaryLanguage, `${owner}/${repo}`);
  const clothBg = customCoverColor ?? binding.clothColor;
  const clothRule = customCoverAccent ?? binding.ruleColor;
  const isLightCloth = !customCoverColor && binding.isLightCloth;
  const inkColor = isLightCloth ? binding.inkColor : '#F4F1EA';
  const mutedColor = isLightCloth ? binding.mutedInkColor : binding.mutedInkColor;

  const styleVars = {
    '--cloth-bg': clothBg,
    '--cloth-ink': inkColor,
    '--cloth-muted': mutedColor,
    '--cloth-rule': clothRule,
    '--cloth-emblem-bg': binding.emblemBg,
    '--cloth-emblem-ink': binding.emblemInk,
  } as CSSProperties;

  return (
    <div
      className={`cb-unified-cover-face${isLightCloth ? ' is-light-cloth' : ''}${className ? ` ${className}` : ''}`}
      style={styleVars}
    >
      <span className="cb-unified-cover-groove" aria-hidden="true" />
      {typeof sheenOpacity === 'number' && (
        <span
          className="book-anim-cover-sheen"
          style={{ opacity: sheenOpacity }}
          aria-hidden="true"
        />
      )}

      <div className="cb-unified-cover-top">
        <span
          className="cb-unified-cover-eyebrow"
          title={`${owner.toUpperCase()} / ${repo.toUpperCase()} · ${period}`}
        >
          {owner.toUpperCase()} / {repo.toUpperCase()} · {period}
        </span>
        <span className="cb-unified-cover-emblem" aria-hidden="true">
          &lt;/&gt;
        </span>
      </div>

      <div className="cb-unified-cover-center" aria-hidden="true">
        <div className="cb-unified-cover-art">
          <CoverArtwork
            motif={motif}
            accent={clothRule}
            className="cb-unified-artwork-svg"
          />
        </div>
      </div>

      <div className="cb-unified-cover-bottom">
        <div className="cb-unified-cover-title-group">
          <strong className="cb-unified-cover-title" title={title}>
            {title}
          </strong>
          <span className="cb-unified-cover-sub">
            {primaryLanguage}
            {typeof pageCount === 'number' && pageCount > 0 ? ` · ${pageCount}p` : ''}
            {isPrivate ? ' · PRIV' : hasAuthorEdition ? ' · ★' : ''}
          </span>
        </div>
        <span className="cb-unified-cover-owner">{owner}</span>
      </div>
    </div>
  );
}
