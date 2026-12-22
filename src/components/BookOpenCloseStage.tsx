import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  resolveLocalizedText,
  type StoryBook,
  type StoryPage,
} from '../types/storybook';
import { CoverArtwork } from './CoverArtwork';
import { EditorialPageView } from './EditorialPageView';

export interface BookOriginRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface BookOpenCloseStageProps {
  mode: 'opening' | 'closing';
  book: StoryBook;
  leftPage: StoryPage | null;
  rightPage: StoryPage | null;
  readingLanguage?: string;
  originRect?: BookOriginRect | null;
  onComplete: () => void;
}

function easeInOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - x, 3);
}

/**
 * Tactile 3D Hardcover Opening & Closing Stage:
 * - Opening: glides the closed hardcover to the exact center of the viewport,
 *   then swings the hardcover open (-180deg) while centering the two-page spread.
 * - Closing: swings the hardcover shut (-180deg -> 0deg) over the active spread
 *   while gliding the closed hardcover to dead-center before returning to Cover.
 *
 * Uses live CoverArtwork and EditorialPageView on the swinging 3D leaves so
 * typography, colors, and content hand off 1:1 with zero flicker.
 */
const LANG_ACCENT_COLORS: Record<string, string> = {
  typescript: '#3B82F6',
  javascript: '#F59E0B',
  python: '#60A5FA',
  rust: '#F97316',
  ruby: '#E11D48',
  go: '#06B6D4',
  java: '#EF4444',
  'c++': '#8B5CF6',
  c: '#94A3B8',
  elixir: '#A855F7',
};

function computeExactSpreadBox(): { width: number; height: number } {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const availW = Math.max(540, Math.min(vw - 64, 1000));
  const availH = Math.max(360, Math.min(vh - 178, 640));
  const spreadAspect = 1.54;
  const spreadW = Math.min(availW, Math.floor(availH * spreadAspect));
  const spreadH = Math.floor(spreadW / spreadAspect);
  return { width: spreadW + 24, height: spreadH + 24 };
}

export function BookOpenCloseStage({
  mode,
  book,
  leftPage,
  rightPage,
  readingLanguage = 'en',
  originRect = null,
  onComplete,
}: BookOpenCloseStageProps) {
  const assemblyRef = useRef<HTMLDivElement | null>(null);
  const completedRef = useRef(false);

  // Initial pose
  const [animState, setAnimState] = useState(() => ({
    // 0 = fully closed, 1 = fully open
    openProgress: mode === 'opening' ? 0 : 1,
    // Centering offset in px (only used during opening phase 1)
    offsetX: 0,
    offsetY: 0,
    scale: mode === 'opening' ? 0.96 : 1,
    tiltX: mode === 'opening' ? 4 : 0,
    backdropOpacity: mode === 'opening' ? 0 : 1,
  }));

  useEffect(() => {
    completedRef.current = false;

    const finish = () => {
      if (completedRef.current) return;
      completedRef.current = true;
      onComplete();
    };

    const reducedMotion = Boolean(
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    );
    const hasViewport =
      typeof window !== 'undefined' && window.innerWidth > 0 && window.innerHeight > 0;

    if (reducedMotion || !hasViewport || !assemblyRef.current) {
      const id = window.setTimeout(finish, 16);
      return () => window.clearTimeout(id);
    }

    // Measure target centered closed-book geometry to compute smooth glide from originRect
    const assemblyRect = assemblyRef.current.getBoundingClientRect();
    const targetCoverW = Math.max(200, assemblyRect.width / 2);
    const targetCoverH = Math.max(260, assemblyRect.height);
    const viewportCenterX = window.innerWidth / 2;
    const viewportCenterY = window.innerHeight / 2;

    let startDx = 0;
    let startDy = 0;
    let startScale = 0.92;

    if (mode === 'opening' && originRect && originRect.width > 0 && originRect.height > 0) {
      const originCenterX = originRect.left + originRect.width / 2;
      const originCenterY = originRect.top + originRect.height / 2;
      startDx = originCenterX - viewportCenterX;
      startDy = originCenterY - viewportCenterY;
      const sx = originRect.width / targetCoverW;
      const sy = originRect.height / targetCoverH;
      startScale = Math.max(0.55, Math.min(1.15, (sx + sy) / 2));
    }

    const CENTER_DURATION_MS = mode === 'opening' ? 360 : 0;
    const SWING_DURATION_MS = mode === 'opening' ? 760 : 720;
    const SETTLE_DURATION_MS = mode === 'opening' ? 60 : 240;
    const TOTAL_MS = CENTER_DURATION_MS + SWING_DURATION_MS + SETTLE_DURATION_MS;

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;

      if (mode === 'opening') {
        if (elapsed <= CENTER_DURATION_MS) {
          // Phase 1: Glide closed hardcover from cover column to dead center
          const p = easeOutCubic(elapsed / Math.max(1, CENTER_DURATION_MS));
          setAnimState({
            openProgress: 0,
            offsetX: startDx * (1 - p),
            offsetY: startDy * (1 - p),
            scale: startScale + (1 - startScale) * p,
            tiltX: 5 * p,
            backdropOpacity: p,
          });
        } else if (elapsed <= CENTER_DURATION_MS + SWING_DURATION_MS) {
          // Phase 2: Swing hardcover open while shifting spine to center
          const raw = (elapsed - CENTER_DURATION_MS) / SWING_DURATION_MS;
          const p = easeInOutCubic(raw);
          setAnimState({
            openProgress: p,
            offsetX: 0,
            offsetY: 0,
            scale: 1,
            tiltX: 5 * (1 - p),
            backdropOpacity: 1,
          });
        } else {
          setAnimState({
            openProgress: 1,
            offsetX: 0,
            offsetY: 0,
            scale: 1,
            tiltX: 0,
            backdropOpacity: 1,
          });
        }
      } else {
        // mode === 'closing'
        if (elapsed <= SWING_DURATION_MS) {
          // Phase 1: Swing hardcover shut while gliding closed book to dead center
          const p = easeInOutCubic(elapsed / SWING_DURATION_MS);
          setAnimState({
            openProgress: 1 - p,
            offsetX: 0,
            offsetY: 0,
            scale: 1,
            tiltX: 4 * Math.sin(p * Math.PI),
            backdropOpacity: 1,
          });
        } else {
          // Phase 2: Calm centered settle before returning to Cover screen
          const settleP = easeOutCubic(
            (elapsed - SWING_DURATION_MS) / Math.max(1, SETTLE_DURATION_MS)
          );
          setAnimState({
            openProgress: 0,
            offsetX: 0,
            offsetY: 0,
            scale: 1 - 0.03 * settleP,
            tiltX: 0,
            backdropOpacity: 1 - 0.15 * settleP,
          });
        }
      }

      if (elapsed < TOTAL_MS) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        finish();
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [mode, originRect, onComplete]);

  const { openProgress, offsetX, offsetY, scale, tiltX, backdropOpacity } = animState;

  // When closed (openProgress=0), translateX(-25%) centers the right-half cover in the viewport.
  // When open (openProgress=1), translateX(0%) centers the full 2-page spread in the viewport.
  const shiftPercent = -25 * (1 - openProgress);
  const coverAngleDeg = -180 * openProgress;
  // Dynamic specular sheen peaks around mid-swing (~90deg)
  const swingMid = Math.sin(openProgress * Math.PI);
  // Exact horizontal desk footprint of the book so the shadow never extends past the swinging cover
  const shadowLeftPct =
    openProgress <= 0.5 ? 50 : 50 * (1 - Math.abs(Math.cos(openProgress * Math.PI)));
  const shadowWidthPct = 100 - shadowLeftPct;

  const unifiedCoverColor = book.authorEdition?.coverColor ?? '#131823';
  const langKey = (book.primaryLanguage ?? '').trim().toLowerCase();
  const unifiedAccentColor =
    book.authorEdition?.coverAccent ??
    (langKey && LANG_ACCENT_COLORS[langKey]) ??
    book.visual.coverAccent ??
    '#60A5FA';
  const spreadBox = computeExactSpreadBox();
  const bookVars = {
    '--book-cover': unifiedCoverColor,
    '--book-spine': unifiedCoverColor,
    '--book-text': '#F9FAFB',
    '--book-accent': unifiedAccentColor,
    '--lang-color': unifiedAccentColor,
    '--cover-base': unifiedCoverColor,
  } as CSSProperties;

  const isLightTheme =
    typeof document !== 'undefined' &&
    document.documentElement.getAttribute('data-theme') === 'light';

  return (
    <div
      className="book-transition-overlay"
      data-testid={`book-transition-${mode}`}
      style={{
        ...bookVars,
        background: isLightTheme
          ? `radial-gradient(ellipse at 50% 42%, rgba(247, 246, 242, ${0.78 + 0.22 * backdropOpacity}) 0%, rgba(235, 232, 224, ${0.9 + 0.1 * backdropOpacity}) 100%)`
          : `radial-gradient(ellipse at 50% 42%, rgba(20, 26, 38, ${0.72 + 0.28 * backdropOpacity}) 0%, rgba(10, 12, 16, ${0.88 + 0.12 * backdropOpacity}) 100%)`,
      }}
      aria-busy="true"
      aria-label={mode === 'opening' ? 'Opening book' : 'Closing book'}
    >
      <div className="book-transition-perspective">
        <div
          ref={assemblyRef}
          className="book-anim-assembly"
          style={{
            width: `${spreadBox.width}px`,
            height: `${spreadBox.height}px`,
            transform: `translate3d(${offsetX.toFixed(1)}px, ${offsetY.toFixed(1)}px, 0) translateX(${shiftPercent.toFixed(2)}%) scale(${scale.toFixed(4)}) rotateX(${tiltX.toFixed(2)}deg)`,
          }}
        >
          {/* Soft desk shadow matching the exact physical footprint of the book */}
          <div
            className="book-anim-desk-shadow"
            style={{
              left: `${shadowLeftPct.toFixed(2)}%`,
              width: `${shadowWidthPct.toFixed(2)}%`,
              opacity: 0.72 + 0.18 * swingMid,
            }}
            aria-hidden="true"
          />

          {/* Right-side hardcover backplate + stacked paper edge + live right page */}
          <div className="book-anim-right-base">
            <div className="book-anim-paper-edge" aria-hidden="true" />
            <div className="book-anim-page-slot book-anim-page-slot-right">
              <EditorialPageView
                page={rightPage}
                visual={book.visual}
                side="right"
                readingLanguage={readingLanguage}
              />
              {/* Soft shadow cast by the swinging front cover onto the right page */}
              <div
                className="book-anim-inner-shadow"
                style={{ opacity: Math.max(0, (1 - openProgress) * 0.45) }}
                aria-hidden="true"
              />
            </div>
          </div>

          {/* Swinging 3D Front Cover Leaf (front = hardcover, back = live left page) */}
          <div
            className="book-anim-cover-leaf"
            style={{
              transform: `rotateY(${coverAngleDeg.toFixed(2)}deg)`,
            }}
          >
            {/* Outer Front Hardcover — 1:1 identical to ProjectBookCover O'Reilly Dark Mode cover */}
            <div className="book-anim-cover-front cb-cover-hardcover-face">
              <span className="cb-cover-hardcover-bar" aria-hidden="true" />
              <div className="coffee-table-spine-groove" aria-hidden="true" />
              <div
                className="book-anim-cover-sheen"
                style={{ opacity: swingMid * 0.28 }}
                aria-hidden="true"
              />
              <div className="coffee-table-top">
                <span className="cb-cover-hardcover-lang">
                  {book.primaryLanguage.toUpperCase()}
                </span>
                <span className="coffee-table-period">{book.period}</span>
              </div>

              <div className="coffee-table-artwork-wrap cb-cover-hardcover-art">
                <CoverArtwork
                  motif={book.visual.motif}
                  accent={unifiedAccentColor}
                  className="coffee-table-artwork"
                />
              </div>

              <div className="coffee-table-bottom">
                <h1 className="coffee-table-title">
                  {resolveLocalizedText(book.title, readingLanguage)}
                </h1>
                <p className="cb-cover-hardcover-slug">
                  {book.owner} / {book.repo}
                </p>
              </div>
            </div>

            {/* Inner Back Face of Front Cover (live left page swings down cleanly) */}
            <div className="book-anim-cover-back">
              <div className="book-anim-page-slot book-anim-page-slot-left">
                <EditorialPageView
                  page={leftPage}
                  visual={book.visual}
                  side="left"
                  readingLanguage={readingLanguage}
                />
              </div>
            </div>
          </div>

          {/* Center Spine Seam visible as book opens */}
          <div
            className="spine-seam"
            style={{ opacity: Math.max(0, (openProgress - 0.35) / 0.65) }}
            aria-hidden="true"
          />
        </div>
      </div>
    </div>
  );
}
