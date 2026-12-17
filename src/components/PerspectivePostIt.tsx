import { useEffect, useRef, useState } from 'react';
import type { ReadingPerspective } from '../types/storybook';

export interface PerspectiveNoteContent {
  eyebrow: string;
  headline: string;
  body: string;
  extra?: string;
}

interface PerspectivePostItProps {
  perspective: ReadingPerspective;
  developerNote: PerspectiveNoteContent;
  productNote: PerspectiveNoteContent;
  spreadKey: string;
  onTogglePerspective: (next: ReadingPerspective) => void;
}

/**
 * Physical Editorial Post-It Margin Note pinned onto the open book page.
 * - The permanent printed page underneath stays 100% steady (zero full-page flicker).
 * - Switching Developer <-> Product / Business lifts ONLY this Post-It in 3D and reveals
 *   the annotation written from that perspective.
 * - Clicking the fold button tucks the note into a discreet margin tab so the reader
 *   can inspect every word printed underneath.
 */
export function PerspectivePostIt({
  perspective,
  developerNote,
  productNote,
  spreadKey,
  onTogglePerspective,
}: PerspectivePostItProps) {
  const [isPeeling, setIsPeeling] = useState(false);
  const [isFolded, setIsFolded] = useState(false);
  const prevPerspectiveRef = useRef<ReadingPerspective>(perspective);

  // Trigger a tactile 3D peel-up animation ONLY when perspective actually changes
  useEffect(() => {
    if (prevPerspectiveRef.current === perspective) return;
    prevPerspectiveRef.current = perspective;
    // Automatically unfold the post-it when the user explicitly switches perspective
    setIsFolded(false);

    const reducedMotion = Boolean(
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    );
    if (reducedMotion) return;

    setIsPeeling(true);
    const id = window.setTimeout(() => setIsPeeling(false), 520);
    return () => window.clearTimeout(id);
  }, [perspective]);

  // Reset fold state gently when turning to a different spread
  useEffect(() => {
    setIsFolded(false);
  }, [spreadKey]);

  const activeNote = perspective === 'developer' ? developerNote : productNote;
  const isDev = perspective === 'developer';
  const otherPerspective: ReadingPerspective = isDev ? 'product' : 'developer';

  if (isFolded) {
    return (
      <button
        type="button"
        className={`perspective-postit-tab perspective-postit-${perspective}`}
        onClick={() => setIsFolded(false)}
        aria-label={`Open ${isDev ? 'Developer' : 'Product / Business'} margin note`}
      >
        <span className="postit-tab-dot" aria-hidden="true" />
        <span>{isDev ? 'Dev Note' : 'Product Note'}</span>
      </button>
    );
  }

  return (
    <aside
      className={`perspective-postit perspective-postit-${perspective}${isPeeling ? ' is-peeling' : ''}`}
      data-testid="perspective-postit"
      aria-label={isDev ? 'Developer perspective note' : 'Product and Business perspective note'}
    >
      <div className="postit-tape" aria-hidden="true" />

      <div className="postit-header">
        <span className="postit-badge">
          {isDev ? 'Developer Lens' : 'Product / Business Lens'}
        </span>
        <div className="postit-actions">
          <button
            type="button"
            className="postit-mini-btn"
            onClick={() => onTogglePerspective(otherPerspective)}
            title={`Flip note to ${isDev ? 'Product / Business' : 'Developer'} lens`}
          >
            {isDev ? 'Product ↻' : 'Dev ↻'}
          </button>
          <button
            type="button"
            className="postit-mini-btn"
            onClick={() => setIsFolded(true)}
            aria-label="Fold note to read page underneath"
            title="Fold note to margin tab"
          >
            –
          </button>
        </div>
      </div>

      <div className="postit-eyebrow">{activeNote.eyebrow}</div>
      <p className="postit-body">{activeNote.body}</p>
      {activeNote.extra && <p className="postit-extra">{activeNote.extra}</p>}

      <div className="postit-corner-curl" aria-hidden="true" />
    </aside>
  );
}
