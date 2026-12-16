import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { PageFlip } from 'page-flip';
import {
  computeFlipDurationMs,
  enqueueFlipDirection,
  type FlipDirection,
} from '../lib/flipQueue';
import type { NotebookPageData } from '../types/notebook';
import { PageBlockRenderer } from './PageBlockRenderer';

export interface FlipBookHandle {
  flipNext: () => void;
  flipPrev: () => void;
}

interface FlipBookStageProps {
  pages: NotebookPageData[];
  pageWidth: number;
  pageHeight: number;
  isPencil: boolean;
  onSpreadChange: (spreadIndex: number) => void;
}

function SheetMarkup({
  page,
  isPencil,
  sideHint,
  includeTestId = false,
}: {
  page: NotebookPageData | null;
  isPencil: boolean;
  sideHint: 'left' | 'right';
  includeTestId?: boolean;
}) {
  return (
    <div className={`sheet sheet-${sideHint}${isPencil ? ' sheet-pencil' : ''}`}>
      <div className="sheet-header">
        <span className="sheet-section-pill">
          {page ? `${page.section}/` : ''}
        </span>
        {isPencil ? (
          <span className="pencil-badge">rascunho a lápis — não salvo</span>
        ) : (
          <span className="sheet-filename" title={page?.filename}>
            {page?.filename ?? ''}
          </span>
        )}
      </div>

      <div
        className="sheet-body"
        data-testid={includeTestId ? `sheet-body-${sideHint}` : undefined}
      >
        {page && page.blocks.length > 0 ? (
          page.blocks.map((block) => <PageBlockRenderer key={block.id} block={block} />)
        ) : (
          <p className="sheet-empty-note">folha em branco</p>
        )}
      </div>

      <div className="sheet-footer">
        <span>{page?.isContinuation ? 'cont.' : ''}</span>
        <span>{page ? String(page.pageNumber) : ''}</span>
      </div>
    </div>
  );
}

/**
 * React 19-safe wrapper around StPageFlip (`page-flip`) delivering authentic
 * diagonal curved paper-curl physics with a click-aligned rapid-flip queue
 * (never interrupts/resets an in-progress turn on rapid clicks).
 */
export const FlipBookStage = forwardRef<FlipBookHandle, FlipBookStageProps>(
  function FlipBookStage(
    { pages, pageWidth, pageHeight, isPencil, onSpreadChange },
    ref
  ) {
    const stageRef = useRef<HTMLDivElement | null>(null);
    const stagingSourceRef = useRef<HTMLDivElement | null>(null);
    const flipInstanceRef = useRef<PageFlip | null>(null);

    // Click-aligned rapid-flip queue state
    const queueRef = useRef<FlipDirection[]>([]);
    const isFlippingRef = useRef(false);
    const inFlightDeltaRef = useRef(0);
    const currentSpreadRef = useRef(0);
    const drainTimerRef = useRef<number | null>(null);

    const [useStaticFallback, setUseStaticFallback] = useState(false);

    // Ensure an even number of pages (min 2) so every spread has left + right soft sheets
    const evenPages = useMemo<Array<NotebookPageData | null>>(() => {
      const list: Array<NotebookPageData | null> =
        pages.length > 0 ? [...pages] : [null, null];
      if (list.length % 2 !== 0) {
        list.push(null);
      }
      return list;
    }, [pages]);

    const totalSpreads = Math.max(1, evenPages.length / 2);

    const pagesSignature = useMemo(
      () =>
        `${isPencil ? 'p' : 'i'}|${evenPages.length}|${evenPages
          .map((p) => `${p?.filename ?? ''}:${p?.pageNumber ?? 0}:${p?.blocks.length ?? 0}`)
          .join(',')}`,
      [evenPages, isPencil]
    );

    const processQueue = useCallback(() => {
      const instance = flipInstanceRef.current;
      if (!instance || isFlippingRef.current || queueRef.current.length === 0) {
        return;
      }

      const nextDir = queueRef.current.shift()!;
      const remaining = queueRef.current.length;
      const reducedMotion = Boolean(
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      );

      // Adjust flip speed dynamically so rapid clicks feel like briskly thumbing pages
      instance.getSettings().flippingTime = computeFlipDurationMs(
        remaining,
        reducedMotion
      );

      isFlippingRef.current = true;
      inFlightDeltaRef.current = nextDir === 'next' ? 1 : -1;
      if (nextDir === 'next') {
        instance.flipNext('bottom');
      } else {
        instance.flipPrev('bottom');
      }
    }, []);

    const scheduleFlip = useCallback(
      (direction: FlipDirection) => {
        if (!flipInstanceRef.current) return;

        // Account for any in-flight flip so rapid clicks stay 100% aligned to book bounds
        const effectiveSpread = currentSpreadRef.current + inFlightDeltaRef.current;
        queueRef.current = enqueueFlipDirection(
          queueRef.current,
          direction,
          effectiveSpread,
          totalSpreads
        );

        if (!isFlippingRef.current) {
          processQueue();
        }
      },
      [processQueue, totalSpreads]
    );

    useImperativeHandle(
      ref,
      () => ({
        flipNext: () => scheduleFlip('next'),
        flipPrev: () => scheduleFlip('prev'),
      }),
      [scheduleFlip]
    );

    useEffect(() => {
      const stage = stageRef.current;
      const source = stagingSourceRef.current;
      if (!stage || !source) return;

      queueRef.current = [];
      isFlippingRef.current = false;
      currentSpreadRef.current = 0;

      const hasLayout = stage.clientWidth > 0 || stage.offsetWidth > 0;
      if (!hasLayout || pageWidth <= 0 || pageHeight <= 0) {
        setUseStaticFallback(true);
        return;
      }

      setUseStaticFallback(false);
      stage.innerHTML = '';

      const bookRoot = document.createElement('div');
      bookRoot.className = 'stf-book-root';
      stage.appendChild(bookRoot);

      const sourceNodes = Array.from(
        source.querySelectorAll<HTMLElement>('.stf-page-source')
      );
      const clonedNodes = sourceNodes.map((node) => {
        const clone = node.cloneNode(true) as HTMLElement;
        bookRoot.appendChild(clone);
        return clone;
      });

      const reducedMotion = Boolean(
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      );

      let instance: PageFlip | null = null;
      try {
        instance = new PageFlip(bookRoot, {
          width: Math.floor(pageWidth),
          height: Math.floor(pageHeight),
          size: 'fixed',
          minWidth: 200,
          maxWidth: 1000,
          minHeight: 240,
          maxHeight: 1200,
          drawShadow: true,
          maxShadowOpacity: 0.48,
          flippingTime: reducedMotion ? 1 : 820,
          showCover: false,
          usePortrait: false,
          autoSize: false,
          useMouseEvents: true,
          showPageCorners: true,
          disableFlipByClick: false,
          clickEventForward: false,
          mobileScrollSupport: false,
          swipeDistance: 24,
          startPage: 0,
        });

        instance.on('flip', (e) => {
          const pageIdx = typeof e.data === 'number' ? e.data : 0;
          const spreadIdx = Math.floor(pageIdx / 2);
          currentSpreadRef.current = spreadIdx;
          onSpreadChange(spreadIdx);
        });

        instance.on('changeState', (e) => {
          const state = String(e.data ?? '');
          if (state === 'flipping' || state === 'user_fold') {
            isFlippingRef.current = true;
          } else if (state === 'read') {
            isFlippingRef.current = false;
            inFlightDeltaRef.current = 0;
            // Restore normal reading speed when queue empties
            if (queueRef.current.length === 0 && flipInstanceRef.current) {
              flipInstanceRef.current.getSettings().flippingTime = reducedMotion
                ? 1
                : 820;
            } else {
              // Tiny 18ms breath between rapid flips so each leaf finishes cleanly
              if (drainTimerRef.current !== null) {
                window.clearTimeout(drainTimerRef.current);
              }
              drainTimerRef.current = window.setTimeout(() => {
                drainTimerRef.current = null;
                processQueue();
              }, 18);
            }
          }
        });

        instance.loadFromHTML(clonedNodes);
        flipInstanceRef.current = instance;
        onSpreadChange(0);
      } catch {
        setUseStaticFallback(true);
      }

      return () => {
        if (drainTimerRef.current !== null) {
          window.clearTimeout(drainTimerRef.current);
          drainTimerRef.current = null;
        }
        queueRef.current = [];
        isFlippingRef.current = false;
        flipInstanceRef.current = null;
        if (instance) {
          try {
            instance.destroy();
          } catch {
            // Ignore cleanup errors on fast unmount
          }
        }
        stage.innerHTML = '';
      };
    }, [pagesSignature, pageWidth, pageHeight, onSpreadChange, processQueue]);

    return (
      <>
        <div
          ref={stageRef}
          className="flipbook-stage"
          style={useStaticFallback ? { display: 'none' } : undefined}
        />

        {useStaticFallback && (
          <div className="spread-static-fallback">
            <SheetMarkup
              page={evenPages[0] ?? null}
              isPencil={isPencil}
              sideHint="left"
              includeTestId
            />
            <SheetMarkup
              page={evenPages[1] ?? null}
              isPencil={isPencil}
              sideHint="right"
              includeTestId
            />
          </div>
        )}

        <div ref={stagingSourceRef} className="flipbook-staging" aria-hidden="true">
          {evenPages.map((page, idx) => (
            <div
              key={`${page?.filename ?? 'blank'}-${idx}`}
              className="stf-page-source"
              data-density="soft"
            >
              <SheetMarkup
                page={page}
                isPencil={isPencil}
                sideHint={idx % 2 === 0 ? 'left' : 'right'}
              />
            </div>
          ))}
        </div>
      </>
    );
  }
);
