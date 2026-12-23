import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { PageFlip } from 'page-flip';
import {
  computeLockedSpreadMetrics,
  getStackBinding,
} from '../lib/bookBinding';
import { paginatePagesFor3DBook } from '../lib/bookPaginator';
import { downloadStoryBookMarkdown } from '../lib/exportBookMarkdown';
import { uiCopy, type ReadingLanguage } from '../lib/i18n';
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
import type { AuthUserProfile } from '../lib/storybookApi';
import {
  EditorialPageView,
  type PageMarginInsight,
} from './EditorialPageView';
import { ColophonDrawer } from './ColophonDrawer';
import { ContinuousBookReader } from './ContinuousBookReader';
import { ThemeToggle } from './ThemeToggle';

function normalizeCompare(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/**
 * Picks the first candidate insight that adds genuinely new context
 * (never repeating or being a substring of the highlighted text).
 */
function pickDistinctInsight(
  highlightedText: string,
  candidates: Array<string | null | undefined>
): string | null {
  const normHighlight = normalizeCompare(highlightedText);
  if (!normHighlight) return null;
  for (const raw of candidates) {
    const clean = raw?.trim();
    if (!clean || clean.length < 24) continue;
    const normCand = normalizeCompare(clean);
    if (
      normCand === normHighlight ||
      normHighlight.includes(normCand) ||
      normCand.includes(normHighlight)
    ) {
      continue;
    }
    return clean;
  }
  return null;
}

function collectCandidateInsights(page: StoryPage | null | undefined, lang: string): string[] {
  if (!page) return [];
  const out: string[] = [];
  if (page.lead) out.push(resolveLocalizedText(page.lead, lang));
  if (page.decision?.outcome) out.push(resolveLocalizedText(page.decision.outcome, lang));
  if (page.decision?.alternatives?.[0]) {
    out.push(resolveLocalizedText(page.decision.alternatives[0], lang));
  }
  if (page.evolution?.afterText) out.push(resolveLocalizedText(page.evolution.afterText, lang));
  if (page.evolution?.whyItChanged) {
    out.push(resolveLocalizedText(page.evolution.whyItChanged, lang));
  }
  if (page.body) {
    for (const para of page.body) {
      out.push(resolveLocalizedText(para, lang));
    }
  }
  if (page.timelineEvents?.[0]) {
    out.push(
      `${resolveLocalizedText(page.timelineEvents[0].title, lang)} — ${resolveLocalizedText(page.timelineEvents[0].detail, lang)}`
    );
  }
  return out;
}

interface StoryFlipBookProps {
  book: StoryBook;
  perspective: ReadingPerspective;
  readingLanguage?: ReadingLanguage;
  shareFeedback: string | null;
  authUser?: AuthUserProfile | null;
  oauthConfigured?: boolean;
  onChangePerspective: (perspective: ReadingPerspective) => void;
  onChangeReadingLanguage?: (lang: ReadingLanguage) => void;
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
  authUser = null,
  oauthConfigured = false,
  onChangePerspective,
  onChangeReadingLanguage,
  onOpenFootprint,
  onShareBook,
  onBackToCover,
  onBackToLibrary,
}: StoryFlipBookProps) {
  const lastBookIdRef = useRef(book.id);
  const canViewMyContributions = Boolean(
    authUser &&
      (authUser.login.toLowerCase() === book.owner.toLowerCase() ||
        book.contributors.some(
          (c) => c.login.toLowerCase() === authUser.login.toLowerCase()
        ))
  );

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
  void onChangePerspective;

  const [spreadIndex, setSpreadIndex] = useState(0);
  const [mobilePageIndex, setMobilePageIndex] = useState(0);
  const [notesEnabled, setNotesEnabled] = useState(true);
  const [readingMode, setReadingMode] = useState<'flipbook' | 'pdf'>('flipbook');
  const [showColophon, setShowColophon] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 820
  );
  const isContinuousMode = isMobile || readingMode === 'pdf';
  const computeSpreadMetrics = useCallback(() => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const locked = computeLockedSpreadMetrics(vw, vh);
    return {
      width: locked.pageWidth,
      height: locked.pageHeight,
    };
  }, []);

  const [useStaticFallback, setUseStaticFallback] = useState(false);
  const [pageMetrics, setPageMetrics] = useState(() => computeSpreadMetrics());

  const evenPages = useMemo<Array<StoryPage | null>>(() => {
    const paginated =
      edition.pages.length > 0
        ? paginatePagesFor3DBook(edition.pages, readingLanguage)
        : [];
    const list: Array<StoryPage | null> = paginated.length > 0 ? [...paginated] : [null, null];
    if (list.length % 2 !== 0) {
      list.push(null);
    }
    return list;
  }, [edition.pages, readingLanguage]);

  const totalSpreads = Math.max(1, evenPages.length / 2);

  // Precompute distinct, non-repeating Margin Note insights per highlighted page.
  // Left chapter-opening pages get amber Product / Business insights;
  // right body pages get blue Developer insights — never duplicating the highlighted passage.
  const marginInsightsByPageIndex = useMemo(() => {
    const insightMap = new Map<number, PageMarginInsight>();

    const findProductChapterPages = (
      chapterId: string | undefined,
      leftIdx: number,
      rightIdx: number
    ) => {
      const byChapterOpening = chapterId
        ? productEdition.pages.find(
            (p) => p.chapterId === chapterId && p.layout === 'chapter-opening'
          )
        : undefined;
      const byChapterBody = chapterId
        ? productEdition.pages.find(
            (p) => p.chapterId === chapterId && p.layout !== 'chapter-opening'
          )
        : undefined;
      return {
        prodOpening: byChapterOpening ?? productEdition.pages[leftIdx] ?? null,
        prodBody: byChapterBody ?? productEdition.pages[rightIdx] ?? null,
      };
    };

    for (let s = 0; s < totalSpreads; s++) {
      const leftIdx = s * 2;
      const rightIdx = s * 2 + 1;
      const leftPage = evenPages[leftIdx] ?? null;
      const rightPage = evenPages[rightIdx] ?? null;

      const leftHighlightedText = leftPage?.lead
        ? resolveLocalizedText(leftPage.lead, readingLanguage)
        : leftPage?.decision?.question
          ? resolveLocalizedText(leftPage.decision.question, readingLanguage)
          : null;

      if (leftPage?.chapterId && leftHighlightedText) {
        const { prodOpening, prodBody } = findProductChapterPages(
          leftPage.chapterId,
          leftIdx,
          rightIdx
        );
        const productInsight = pickDistinctInsight(leftHighlightedText, [
          ...collectCandidateInsights(prodBody, readingLanguage),
          ...collectCandidateInsights(prodOpening, readingLanguage),
        ]);
        if (productInsight) {
          insightMap.set(leftIdx, {
            lens: 'product',
            badge:
              readingLanguage === 'pt-BR'
                ? 'Visão Produto / Negócios'
                : 'Product / Business Insight',
            text: productInsight,
          });
        }
      }

      const rightHighlightedText = rightPage?.lead
        ? resolveLocalizedText(rightPage.lead, readingLanguage)
        : rightPage?.decision?.question
          ? resolveLocalizedText(rightPage.decision.question, readingLanguage)
          : null;

      if (rightPage?.chapterId && rightHighlightedText) {
        const devInsight = pickDistinctInsight(rightHighlightedText, [
          rightPage.decision?.outcome
            ? resolveLocalizedText(rightPage.decision.outcome, readingLanguage)
            : null,
          rightPage.evolution?.whyItChanged
            ? resolveLocalizedText(rightPage.evolution.whyItChanged, readingLanguage)
            : null,
          ...(rightPage.body ?? []).map((b) => resolveLocalizedText(b, readingLanguage)),
          rightPage.timelineEvents?.[0]
            ? `${resolveLocalizedText(rightPage.timelineEvents[0].title, readingLanguage)}: ${resolveLocalizedText(rightPage.timelineEvents[0].detail, readingLanguage)}`
            : null,
        ]);
        if (devInsight) {
          insightMap.set(rightIdx, {
            lens: 'developer',
            badge: readingLanguage === 'pt-BR' ? 'Visão Developer' : 'Developer Insight',
            text: devInsight,
          });
        }
      }
    }
    return insightMap;
  }, [evenPages, totalSpreads, productEdition.pages, readingLanguage]);

  useEffect(() => {
    let timer: number | null = null;
    const updateMetrics = () => {
      setIsMobile(window.innerWidth < 820);
      const next = computeSpreadMetrics();
      setPageMetrics((prev) =>
        Math.abs(prev.width - next.width) > 4 || Math.abs(prev.height - next.height) > 4
          ? next
          : prev
      );
    };
    const onResize = () => {
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(updateMetrics, 120);
    };
    updateMetrics();
    window.addEventListener('resize', onResize);
    return () => {
      if (timer !== null) window.clearTimeout(timer);
      window.removeEventListener('resize', onResize);
    };
  }, [computeSpreadMetrics]);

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

  // Mount StPageFlip cleanly per book/language (preserves current spread when switching language)
  const signature = `${book.id}|${evenPages.length}|${readingLanguage}`;
  useEffect(() => {
    const isBookChanged = lastBookIdRef.current !== book.id;
    lastBookIdRef.current = book.id;

    const preservedSpread = isBookChanged
      ? 0
      : Math.max(0, Math.min(totalSpreads - 1, currentSpreadRef.current));

    if (isContinuousMode) {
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
        showPageCorners: false, // Disable hover corner lift; flip only when actively dragging the outer edge
        disableFlipByClick: true, // Prevent accidental flips on click so text selection & links stay natural
        clickEventForward: true, // Allows clicking GitHub evidence & contributor links inside pages
        mobileScrollSupport: false,
        swipeDistance: 24,
        startPage: preservedSpread * 2,
      });

      instance.on('flip', (e) => {
        const pageIdx = typeof e.data === 'number' ? e.data : 0;
        const nextSpread = Math.floor(pageIdx / 2);
        currentSpreadRef.current = nextSpread;
        setSpreadIndex(nextSpread);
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

    const EDGE_DRAG_ZONE_PX = 52;
    const onStagePointerDown = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (
        target?.closest('[data-toc-page]') ||
        target?.closest('a[href]') ||
        target?.closest('button')
      ) {
        // Prevent StPageFlip from hijacking TOC or link clicks as a page-drag gesture
        e.stopPropagation();
        return;
      }

      // Allow native text selection everywhere inside the page body;
      // only let StPageFlip initiate a page-drag when clicking near the outer left/right page edge.
      if ('clientX' in e && typeof (e as MouseEvent).clientX === 'number') {
        const rect = stage.getBoundingClientRect();
        if (rect.width > 0) {
          const relX = (e as MouseEvent).clientX - rect.left;
          const isOuterEdge =
            relX <= EDGE_DRAG_ZONE_PX || relX >= rect.width - EDGE_DRAG_ZONE_PX;
          if (!isOuterEdge) {
            e.stopPropagation();
          }
        }
      }
    };

    const onStageClick = (e: Event) => {
      const target = e.target as HTMLElement | null;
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
  }, [signature, isContinuousMode, pageMetrics.width, pageMetrics.height, processQueue, navigateToPage]);

  // Close overflow menu on outside click or Escape
  useEffect(() => {
    if (!showMoreMenu) return;
    const onPointer = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setShowMoreMenu(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowMoreMenu(false);
    };
    document.addEventListener('mousedown', onPointer);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      window.removeEventListener('keydown', onKey);
    };
  }, [showMoreMenu]);

  // Keyboard arrows (active in desktop Flipbook mode only)
  useEffect(() => {
    if (isContinuousMode) return;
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
  }, [scheduleFlip, isContinuousMode]);

  const binding = useMemo(
    () => getStackBinding(book.primaryLanguage, `${book.owner}/${book.repo}`),
    [book.primaryLanguage, book.owner, book.repo]
  );
  const unifiedCoverBase = book.authorEdition?.coverColor ?? binding.clothColor;
  const shellVars = {
    '--cover-base': unifiedCoverBase,
    '--book-page-w': `${pageMetrics.width}px`,
    '--book-page-h': `${pageMetrics.height}px`,
    width: `${pageMetrics.width * 2 + 24}px`,
    height: `${pageMetrics.height + 24}px`,
    aspectRatio: `${pageMetrics.width * 2 + 24} / ${pageMetrics.height + 24}`,
  } as CSSProperties;

  const canPrev = isMobile ? mobilePageIndex > 0 : spreadIndex > 0;
  const canNext = isMobile
    ? mobilePageIndex < edition.pages.length - 1
    : spreadIndex < totalSpreads - 1;

  return (
    <div
      className="reader-screen cb-reader-dark"
      data-notes-visible={notesEnabled ? 'true' : 'false'}
    >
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
            {uiCopy(readingLanguage).closeBook}
          </button>
          <button type="button" className="editorial-link-btn" onClick={onBackToLibrary}>
            {uiCopy(readingLanguage).libraryShort}
          </button>
          <span className="reader-book-crumb">
            {resolveLocalizedText(book.title, readingLanguage)}
          </span>
        </div>

        <div className="reader-nav-group reader-nav-actions">
          {!isMobile && (
            <div
              className="reader-mode-toggle"
              role="group"
              aria-label={readingLanguage === 'pt-BR' ? 'Formato de leitura' : 'Reading format'}
            >
              <button
                type="button"
                className={`reader-mode-btn ${readingMode === 'flipbook' ? 'is-active' : ''}`}
                aria-pressed={readingMode === 'flipbook'}
                onClick={() => setReadingMode('flipbook')}
              >
                {readingLanguage === 'pt-BR' ? 'Livro 3D' : '3D Book'}
              </button>
              <button
                type="button"
                className={`reader-mode-btn ${readingMode === 'pdf' ? 'is-active' : ''}`}
                aria-pressed={readingMode === 'pdf'}
                onClick={() => setReadingMode('pdf')}
              >
                {readingLanguage === 'pt-BR' ? 'Leitura' : 'E-Book'}
              </button>
            </div>
          )}
          <ThemeToggle compact />
          <button
            type="button"
            className={`editorial-notes-toggle ${notesEnabled ? 'is-active' : ''}`}
            aria-pressed={notesEnabled}
            onClick={() => setNotesEnabled((prev) => !prev)}
            title="Show or hide Developer & Product margin post-its and highlights"
          >
            <span className="notes-toggle-dot" aria-hidden="true" />
            {notesEnabled
              ? uiCopy(readingLanguage).marginNotesOn
              : uiCopy(readingLanguage).marginNotesOff}
          </button>
          {canViewMyContributions && (
            <button
              type="button"
              className="editorial-footprint-btn"
              onClick={onOpenFootprint}
            >
              {uiCopy(readingLanguage).myFootprint}
            </button>
          )}
          <div className="reader-more-wrap" ref={moreMenuRef}>
            <button
              type="button"
              className="reader-more-trigger"
              aria-haspopup="menu"
              aria-expanded={showMoreMenu}
              aria-label={readingLanguage === 'pt-BR' ? 'Mais ações do livro' : 'More book actions'}
              onClick={() => setShowMoreMenu((prev) => !prev)}
            >
              •••
            </button>
            {showMoreMenu && (
              <div className="reader-more-menu" role="menu">
                {onChangeReadingLanguage && (
                  <button
                    type="button"
                    role="menuitem"
                    className="reader-more-item"
                    onClick={() => {
                      setShowMoreMenu(false);
                      onChangeReadingLanguage(readingLanguage === 'pt-BR' ? 'en' : 'pt-BR');
                    }}
                  >
                    {readingLanguage === 'pt-BR'
                      ? 'Idioma: Português → English'
                      : 'Language: English → Português'}
                  </button>
                )}
                {!authUser && oauthConfigured && (
                  <a
                    href="/api/auth/github/start"
                    role="menuitem"
                    className="reader-more-item"
                    style={{ textDecoration: 'none', display: 'block' }}
                  >
                    {readingLanguage === 'pt-BR'
                      ? 'Entrar com GitHub · Ver suas contribuições'
                      : 'Sign in with GitHub · View your contributions'}
                  </a>
                )}
                <button
                  type="button"
                  role="menuitem"
                  className="reader-more-item"
                  onClick={() => {
                    setShowMoreMenu(false);
                    setShowColophon(true);
                  }}
                >
                  {readingLanguage === 'pt-BR' ? 'Ficha Técnica & Qualidade' : 'Colophon & Engine'}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="reader-more-item"
                  onClick={() => {
                    setShowMoreMenu(false);
                    downloadStoryBookMarkdown(book, perspective, readingLanguage);
                  }}
                >
                  {uiCopy(readingLanguage).exportMarkdown}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="reader-more-item"
                  onClick={() => {
                    setShowMoreMenu(false);
                    onShareBook();
                  }}
                >
                  {uiCopy(readingLanguage).shareBook}
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {shareFeedback && <div className="cover-share-toast">{shareFeedback}</div>}

      {/* Central Reader Protagonist — Flipbook 3D on desktop, Continuous PDF Mode when toggled or on mobile (<820px) */}
      {isContinuousMode ? (
        <ContinuousBookReader
          book={book}
          perspective={perspective}
          readingLanguage={readingLanguage}
          notesEnabled={notesEnabled}
          isMobile={isMobile}
          initialPageNumber={evenPages[spreadIndex * 2]?.pageNumber ?? 1}
          marginInsightsByPageIndex={marginInsightsByPageIndex}
        />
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
                  marginInsight={marginInsightsByPageIndex.get(spreadIndex * 2) ?? null}
                />
                <EditorialPageView
                  page={evenPages[spreadIndex * 2 + 1] ?? null}
                  visual={book.visual}
                  side="right"
                  readingLanguage={readingLanguage}
                  includeTestId
                  onNavigateToPage={navigateToPage}
                  marginInsight={marginInsightsByPageIndex.get(spreadIndex * 2 + 1) ?? null}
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
                    marginInsight={marginInsightsByPageIndex.get(idx) ?? null}
                  />
                </div>
              ))}
            </div>

            <div className="spine-seam" aria-hidden="true" />
          </div>
        </div>
      )}

      {/* Minimal bottom reading whisper controls (Flipbook mode only) */}
      {!isContinuousMode && (
        <footer className="reader-bottom-bar">
          <button
            type="button"
            className="desk-whisper-btn"
            disabled={!canPrev}
            onClick={() => scheduleFlip('prev')}
          >
            {uiCopy(readingLanguage).prevPage}
          </button>

          <span className="reader-page-counter">
            {uiCopy(readingLanguage).spreadOf(spreadIndex + 1, totalSpreads, edition.pages.length)}
          </span>

          <button type="button" className="desk-whisper-btn" onClick={jumpToToc}>
            {uiCopy(readingLanguage).tableOfContents}
          </button>

          <button
            type="button"
            className="desk-whisper-btn"
            disabled={!canNext}
            onClick={() => scheduleFlip('next')}
          >
            {uiCopy(readingLanguage).nextPage}
          </button>
        </footer>
      )}

      {showColophon && (
        <ColophonDrawer
          book={book}
          perspective={perspective}
          readingLanguage={readingLanguage}
          onClose={() => setShowColophon(false)}
        />
      )}
    </div>
  );
}
