import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { PageFlip } from 'page-flip';
import { downloadStoryBookMarkdown } from '../lib/exportBookMarkdown';
import {
  buildFlipSequenceToSpread,
  computeFlipDurationMs,
  enqueueFlipDirection,
  type FlipDirection,
} from '../lib/flipQueue';
import {
  resolveLocalizedText,
  type ReadingPerspective,
  type StoryBook,
  type StoryPage,
} from '../types/storybook';
import {
  EditorialPageView,
  type PagePostItData,
  type PagePostItNote,
} from './EditorialPageView';

function extractNoteFromPage(
  page: StoryPage | null | undefined,
  lang: string
): PagePostItNote | null {
  if (!page) return null;
  const eyebrow = page.eyebrow ? resolveLocalizedText(page.eyebrow, lang) : '';
  const headline = resolveLocalizedText(page.headline, lang);
  const lead = page.lead ? resolveLocalizedText(page.lead, lang) : '';
  const body =
    lead ||
    (page.evolution ? resolveLocalizedText(page.evolution.afterText, lang) : '') ||
    (page.decision?.alternatives[0]
      ? resolveLocalizedText(page.decision.alternatives[0], lang)
      : '') ||
    (page.body?.[0] ? resolveLocalizedText(page.body[0], lang) : '') ||
    (page.timelineEvents?.[0]
      ? `${resolveLocalizedText(page.timelineEvents[0].title, lang)} — ${resolveLocalizedText(page.timelineEvents[0].detail, lang)}`
      : '') ||
    headline;

  if (!body) return null;
  return { eyebrow: eyebrow || headline, body };
}

interface StoryFlipBookProps {
  book: StoryBook;
  perspective: ReadingPerspective;
  readingLanguage?: string;
  shareFeedback: string | null;
  onChangePerspective: (perspective: ReadingPerspective) => void;
  onOpenFootprint: () => void;
  onShareBook: () => void;
  onBackToCover: (leftPage: StoryPage | null, rightPage: StoryPage | null) => void;
  onBackToLibrary: () => void;
}

/**
 * Screen 03 — Flipbook Reading Experience.
 * Reuses the existing StPageFlip diagonal curl engine + click-aligned rapid-flip queue
 * with editorial layouts, Developer vs. Product perspective switching, and responsive mobile mode.
 */
export function StoryFlipBook({
  book,
  perspective,
  readingLanguage = 'en',
  shareFeedback,
  onChangePerspective,
  onOpenFootprint,
  onShareBook,
  onBackToCover,
  onBackToLibrary,
}: StoryFlipBookProps) {
  const lastBookIdRef = useRef(book.id);

  // Permanent printed pages stay anchored to the canonical developer edition inside StPageFlip;
  // perspective switching animates ONLY the physical Post-It margin note where insights differ.
  const edition = book.editions.developer;
  const productEdition = book.editions.product;
  const stageRef = useRef<HTMLDivElement | null>(null);
  const sourceRef = useRef<HTMLDivElement | null>(null);
  const spreadContainerRef = useRef<HTMLDivElement | null>(null);
  const flipInstanceRef = useRef<PageFlip | null>(null);

  const queueRef = useRef<FlipDirection[]>([]);
  const isFlippingRef = useRef(false);
  const inFlightDeltaRef = useRef(0);
  const currentSpreadRef = useRef(0);
  const drainTimerRef = useRef<number | null>(null);
  const prevPerspectiveRef = useRef<ReadingPerspective>(perspective);
  const onChangePerspectiveRef = useRef(onChangePerspective);
  onChangePerspectiveRef.current = onChangePerspective;

  const [spreadIndex, setSpreadIndex] = useState(0);
  const [mobilePageIndex, setMobilePageIndex] = useState(0);
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 820
  );
  const [useStaticFallback, setUseStaticFallback] = useState(false);
  const [pageMetrics, setPageMetrics] = useState({ width: 458, height: 590 });

  const evenPages = useMemo<Array<StoryPage | null>>(() => {
    const list: Array<StoryPage | null> =
      edition.pages.length > 0 ? [...edition.pages] : [null, null];
    if (list.length % 2 !== 0) {
      list.push(null);
    }
    return list;
  }, [edition.pages]);

  const totalSpreads = Math.max(1, evenPages.length / 2);

  // Precompute per-page physical Post-Its (stuck directly onto each sheet with varied organic slots)
  const postItsByPageIndex = useMemo(() => {
    const map = new Map<number, PagePostItData>();
    const findMatchingProduct = (devPage: StoryPage, index: number): StoryPage | null => {
      if (devPage.chapterId) {
        return (
          productEdition.pages.find(
            (p) => p.chapterId === devPage.chapterId && p.layout === devPage.layout
          ) ??
          productEdition.pages.find(
            (p) => p.chapterId === devPage.chapterId && p.layout !== 'chapter-opening'
          ) ??
          productEdition.pages.find((p) => p.chapterId === devPage.chapterId) ??
          null
        );
      }
      return productEdition.pages[index] ?? null;
    };

    let postItOrdinal = 0;
    for (let s = 0; s < totalSpreads; s++) {
      const leftIdx = s * 2;
      const rightIdx = s * 2 + 1;
      const leftPage = evenPages[leftIdx] ?? null;
      const rightPage = evenPages[rightIdx] ?? null;

      // Prefer checking rightPage first (body evidence), then leftPage
      const candidates: Array<{ page: StoryPage | null; idx: number }> = [
        { page: rightPage, idx: rightIdx },
        { page: leftPage, idx: leftIdx },
      ];

      for (const { page: devPage, idx } of candidates) {
        if (!devPage) continue;
        const matchedProd = findMatchingProduct(devPage, idx);
        const devNote = extractNoteFromPage(devPage, readingLanguage);
        const prodNote = extractNoteFromPage(matchedProd, readingLanguage);
        if (!devNote || !prodNote) continue;
        if (devNote.eyebrow === prodNote.eyebrow && devNote.body === prodNote.body) continue;

        // Place the sticky note on the Chapter Opening (left page) when available so it rests
        // in generous archival whitespace and curls naturally with that sheet; vary slot per page.
        const targetIdx =
          leftPage && leftPage.layout === 'chapter-opening' ? leftIdx : idx;
        const slot = (postItOrdinal % 4) as 0 | 1 | 2 | 3;
        postItOrdinal += 1;
        map.set(targetIdx, {
          slot,
          developer: devNote,
          product: prodNote,
        });
        break;
      }
    }
    return map;
  }, [evenPages, totalSpreads, productEdition.pages, readingLanguage]);

  // Sync perspective attribute onto cloned StPageFlip Post-Its without remounting the book
  useEffect(() => {
    const stage = stageRef.current;
    const perspectiveChanged = prevPerspectiveRef.current !== perspective;
    prevPerspectiveRef.current = perspective;
    if (!stage) return;

    const allPostIts = stage.querySelectorAll<HTMLElement>('.page-postit');
    allPostIts.forEach((el) => {
      el.setAttribute('data-perspective', perspective);
    });

    if (!perspectiveChanged) return;

    // Peel open ONLY the Post-It on the currently visible spread (if one exists)
    const visibleLeftNum = evenPages[currentSpreadRef.current * 2]?.pageNumber;
    const visibleRightNum = evenPages[currentSpreadRef.current * 2 + 1]?.pageNumber;
    const reducedMotion = Boolean(
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    );

    allPostIts.forEach((el) => {
      const pageNum = Number(el.getAttribute('data-postit-page'));
      if (pageNum === visibleLeftNum || pageNum === visibleRightNum) {
        el.setAttribute('data-expanded', 'true');
        if (!reducedMotion) {
          el.classList.remove('is-peeling');
          void el.offsetWidth;
          el.classList.add('is-peeling');
          window.setTimeout(() => el.classList.remove('is-peeling'), 520);
        }
      }
    });
  }, [perspective, evenPages]);

  useEffect(() => {
    const onResize = () => {
      setIsMobile(window.innerWidth < 820);
      const el = spreadContainerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const w = Math.max(260, Math.floor(rect.width / 2));
        const h = Math.max(360, Math.floor(rect.height));
        setPageMetrics((prev) =>
          Math.abs(prev.width - w) > 4 || Math.abs(prev.height - h) > 4
            ? { width: w, height: h }
            : prev
        );
      }
    };
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const processQueue = useCallback(() => {
    const instance = flipInstanceRef.current;
    if (!instance || isFlippingRef.current || queueRef.current.length === 0) return;

    const nextDir = queueRef.current.shift()!;
    const remaining = queueRef.current.length;
    const reducedMotion = Boolean(
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    );

    instance.getSettings().flippingTime = computeFlipDurationMs(remaining, reducedMotion);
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
      if (isMobile) {
        setMobilePageIndex((prev) =>
          direction === 'next'
            ? Math.min(edition.pages.length - 1, prev + 1)
            : Math.max(0, prev - 1)
        );
        return;
      }
      if (!flipInstanceRef.current) {
        setSpreadIndex((prev) =>
          direction === 'next'
            ? Math.min(totalSpreads - 1, prev + 1)
            : Math.max(0, prev - 1)
        );
        return;
      }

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
    [isMobile, edition.pages.length, totalSpreads, processQueue]
  );

  const navigateToPage = useCallback(
    (targetPageNumber: number) => {
      const clampedIndex = Math.max(
        0,
        Math.min(evenPages.length - 1, Math.floor(targetPageNumber) - 1)
      );

      if (isMobile) {
        setMobilePageIndex(Math.min(edition.pages.length - 1, clampedIndex));
        return;
      }

      const targetSpread = Math.floor(clampedIndex / 2);
      if (!flipInstanceRef.current) {
        currentSpreadRef.current = targetSpread;
        setSpreadIndex(targetSpread);
        return;
      }

      const effectiveSpread = currentSpreadRef.current + inFlightDeltaRef.current;
      const sequence = buildFlipSequenceToSpread(effectiveSpread, targetSpread, totalSpreads);
      queueRef.current = sequence;
      if (sequence.length > 0 && !isFlippingRef.current) {
        processQueue();
      }
    },
    [evenPages.length, isMobile, edition.pages.length, totalSpreads, processQueue]
  );

  const jumpToToc = useCallback(() => {
    const tocPageNum =
      edition.pages.find((p) => p.layout === 'table-of-contents')?.pageNumber ?? 2;
    navigateToPage(tocPageNum);
  }, [edition.pages, navigateToPage]);

  // Mount StPageFlip cleanly once per book (never tears down when switching perspective)
  const signature = `${book.id}|${evenPages.length}`;
  useEffect(() => {
    const isBookChanged = lastBookIdRef.current !== book.id;
    lastBookIdRef.current = book.id;

    const preservedSpread = isBookChanged
      ? 0
      : Math.max(0, Math.min(totalSpreads - 1, currentSpreadRef.current));

    if (isMobile) {
      setMobilePageIndex((prev) =>
        isBookChanged ? 0 : Math.max(0, Math.min(edition.pages.length - 1, prev))
      );
      return;
    }

    const stage = stageRef.current;
    const source = sourceRef.current;
    if (!stage || !source) return;

    queueRef.current = [];
    isFlippingRef.current = false;
    inFlightDeltaRef.current = 0;
    currentSpreadRef.current = preservedSpread;
    setSpreadIndex(preservedSpread);

    const hasLayout = stage.clientWidth > 0 || stage.offsetWidth > 0;
    if (!hasLayout) {
      setUseStaticFallback(true);
      return;
    }

    setUseStaticFallback(false);
    stage.innerHTML = '';

    const bookRoot = document.createElement('div');
    bookRoot.className = 'stf-book-root';
    stage.appendChild(bookRoot);

    const clonedNodes = Array.from(
      source.querySelectorAll<HTMLElement>('.stf-page-source')
    ).map((node) => {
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
        width: Math.floor(pageMetrics.width),
        height: Math.floor(pageMetrics.height),
        size: 'fixed',
        minWidth: 240,
        maxWidth: 1000,
        minHeight: 300,
        maxHeight: 1200,
        drawShadow: true,
        maxShadowOpacity: 0.44,
        flippingTime: reducedMotion ? 1 : 820,
        showCover: false,
        usePortrait: false,
        autoSize: false,
        useMouseEvents: true,
        showPageCorners: true,
        disableFlipByClick: false,
        clickEventForward: true, // Allows clicking GitHub evidence links inside pages!
        mobileScrollSupport: false,
        swipeDistance: 24,
        startPage: preservedSpread * 2,
      });

      instance.on('flip', (e) => {
        const pageIdx = typeof e.data === 'number' ? e.data : 0;
        const nextSpread = Math.floor(pageIdx / 2);
        currentSpreadRef.current = nextSpread;
        setSpreadIndex(nextSpread);
        // Keep Post-Its closed by default when arriving on a new page
        stage
          .querySelectorAll<HTMLElement>('.page-postit[data-expanded="true"]')
          .forEach((el) => el.setAttribute('data-expanded', 'false'));
      });

      instance.on('changeState', (e) => {
        const state = String(e.data ?? '');
        if (state === 'flipping' || state === 'user_fold') {
          isFlippingRef.current = true;
        } else if (state === 'read') {
          isFlippingRef.current = false;
          inFlightDeltaRef.current = 0;
          if (queueRef.current.length === 0 && flipInstanceRef.current) {
            flipInstanceRef.current.getSettings().flippingTime = reducedMotion ? 1 : 820;
          } else {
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
    } catch {
      setUseStaticFallback(true);
    }

    const onStagePointerDown = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (
        target?.closest('[data-toc-page]') ||
        target?.closest('.page-postit') ||
        target?.closest('a[href]')
      ) {
        // Prevent StPageFlip from hijacking TOC, Post-It, or source link clicks as a page-drag gesture
        e.stopPropagation();
      }
    };

    const onStageClick = (e: Event) => {
      const target = e.target as HTMLElement | null;
      const postItActionBtn = target?.closest<HTMLElement>('[data-postit-action]');
      if (postItActionBtn) {
        e.preventDefault();
        e.stopPropagation();
        const action = postItActionBtn.getAttribute('data-postit-action');
        const postItEl = postItActionBtn.closest<HTMLElement>('.page-postit');
        if (action === 'open' && postItEl) {
          postItEl.setAttribute('data-expanded', 'true');
          postItEl.classList.remove('is-peeling');
          void postItEl.offsetWidth;
          postItEl.classList.add('is-peeling');
          window.setTimeout(() => postItEl.classList.remove('is-peeling'), 520);
        } else if (action === 'close' && postItEl) {
          postItEl.setAttribute('data-expanded', 'false');
        } else if (action === 'switch-to-product') {
          onChangePerspectiveRef.current('product');
        } else if (action === 'switch-to-developer') {
          onChangePerspectiveRef.current('developer');
        }
        return;
      }

      const tocButton = target?.closest<HTMLElement>('[data-toc-page]');
      if (!tocButton) return;
      const pageNum = Number(tocButton.getAttribute('data-toc-page'));
      if (Number.isFinite(pageNum) && pageNum >= 1) {
        e.preventDefault();
        e.stopPropagation();
        navigateToPage(pageNum);
      }
    };

    stage.addEventListener('pointerdown', onStagePointerDown, true);
    stage.addEventListener('mousedown', onStagePointerDown, true);
    stage.addEventListener('click', onStageClick, true);

    return () => {
      stage.removeEventListener('pointerdown', onStagePointerDown, true);
      stage.removeEventListener('mousedown', onStagePointerDown, true);
      stage.removeEventListener('click', onStageClick, true);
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
          // Ignore unmount cleanup
        }
      }
      stage.innerHTML = '';
    };
  }, [signature, isMobile, pageMetrics.width, pageMetrics.height, processQueue, navigateToPage]);

  // Keyboard arrows
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        scheduleFlip('next');
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        scheduleFlip('prev');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [scheduleFlip]);

  const shellVars = {
    '--cover-base': book.visual.coverColor,
  } as CSSProperties;

  const canPrev = isMobile ? mobilePageIndex > 0 : spreadIndex > 0;
  const canNext = isMobile
    ? mobilePageIndex < edition.pages.length - 1
    : spreadIndex < totalSpreads - 1;

  return (
    <div className="reader-screen">
      {/* Minimal editorial top bar */}
      <header className="reader-top-bar">
        <div className="reader-nav-group">
          <button
            type="button"
            className="editorial-link-btn"
            aria-label="Close book and return to cover"
            onClick={() => {
              const left = isMobile
                ? (edition.pages[mobilePageIndex] ?? null)
                : (evenPages[spreadIndex * 2] ?? null);
              const right = isMobile
                ? (edition.pages[mobilePageIndex + 1] ?? null)
                : (evenPages[spreadIndex * 2 + 1] ?? null);
              onBackToCover(left, right);
            }}
          >
            ← Close Book
          </button>
          <button type="button" className="editorial-link-btn" onClick={onBackToLibrary}>
            Library
          </button>
          <span className="reader-book-crumb">
            {resolveLocalizedText(book.title, readingLanguage)}
          </span>
        </div>

        {/* Perspective Switcher: Developer vs. Product / Business */}
        <div
          className="perspective-switcher"
          role="tablist"
          aria-label="Reading perspective"
        >
          <button
            type="button"
            role="tab"
            className="perspective-btn"
            aria-selected={perspective === 'developer'}
            onClick={() => onChangePerspective('developer')}
          >
            Developer
          </button>
          <button
            type="button"
            role="tab"
            className="perspective-btn"
            aria-selected={perspective === 'product'}
            onClick={() => onChangePerspective('product')}
          >
            Product / Business
          </button>
        </div>

        <div className="reader-nav-group">
          <button
            type="button"
            className="editorial-footprint-btn"
            onClick={onOpenFootprint}
          >
            My Footprint
          </button>
          <button
            type="button"
            className="editorial-link-btn"
            onClick={() => downloadStoryBookMarkdown(book, perspective, readingLanguage)}
            title="Experimental evaluation export: download full book text as Markdown"
          >
            Export .md
          </button>
          <button type="button" className="editorial-link-btn" onClick={onShareBook}>
            Share Book
          </button>
        </div>
      </header>

      {shareFeedback && <div className="cover-share-toast">{shareFeedback}</div>}

      {/* Central Flipbook Protagonist */}
      {isMobile ? (
        <div className="mobile-single-book" style={shellVars}>
          <EditorialPageView
            page={edition.pages[mobilePageIndex] ?? null}
            visual={book.visual}
            side="right"
            readingLanguage={readingLanguage}
            includeTestId
            onNavigateToPage={navigateToPage}
            postIt={postItsByPageIndex.get(mobilePageIndex) ?? null}
            activePerspective={perspective}
            onTogglePerspective={onChangePerspective}
          />
        </div>
      ) : (
        <div className="notebook-shell story-book-shell" style={shellVars}>
          <div className="spread-pages" ref={spreadContainerRef}>
            <div
              ref={stageRef}
              className="flipbook-stage"
              style={useStaticFallback ? { display: 'none' } : undefined}
            />

            {useStaticFallback && (
              <div className="spread-static-fallback">
                <EditorialPageView
                  page={evenPages[spreadIndex * 2] ?? null}
                  visual={book.visual}
                  side="left"
                  readingLanguage={readingLanguage}
                  includeTestId
                  onNavigateToPage={navigateToPage}
                  postIt={postItsByPageIndex.get(spreadIndex * 2) ?? null}
                  activePerspective={perspective}
                  onTogglePerspective={onChangePerspective}
                />
                <EditorialPageView
                  page={evenPages[spreadIndex * 2 + 1] ?? null}
                  visual={book.visual}
                  side="right"
                  readingLanguage={readingLanguage}
                  includeTestId
                  onNavigateToPage={navigateToPage}
                  postIt={postItsByPageIndex.get(spreadIndex * 2 + 1) ?? null}
                  activePerspective={perspective}
                  onTogglePerspective={onChangePerspective}
                />
              </div>
            )}

            <div ref={sourceRef} className="flipbook-staging" aria-hidden="true">
              {evenPages.map((page, idx) => (
                <div
                  key={`${page?.id ?? 'blank'}-${idx}`}
                  className="stf-page-source"
                  data-density="soft"
                >
                  <EditorialPageView
                    page={page}
                    visual={book.visual}
                    side={idx % 2 === 0 ? 'left' : 'right'}
                    readingLanguage={readingLanguage}
                    postIt={postItsByPageIndex.get(idx) ?? null}
                    activePerspective={perspective}
                  />
                </div>
              ))}
            </div>

            <div className="spine-seam" aria-hidden="true" />
          </div>
        </div>
      )}

      {/* Minimal bottom reading whisper controls */}
      <footer className="reader-bottom-bar">
        <button
          type="button"
          className="desk-whisper-btn"
          disabled={!canPrev}
          onClick={() => scheduleFlip('prev')}
        >
          ‹ Previous
        </button>

        <span className="reader-page-counter">
          {isMobile
            ? `Page ${mobilePageIndex + 1} of ${edition.pages.length}`
            : `Spread ${spreadIndex + 1} of ${totalSpreads} (${edition.pages.length} pages)`}
        </span>

        <button type="button" className="desk-whisper-btn" onClick={jumpToToc}>
          Table of Contents
        </button>

        <button
          type="button"
          className="desk-whisper-btn"
          disabled={!canNext}
          onClick={() => scheduleFlip('next')}
        >
          Next ›
        </button>
      </footer>
    </div>
  );
}
