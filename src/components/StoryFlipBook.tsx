import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import {
  computeLockedSpreadMetrics,
  getStackBinding,
} from '../lib/bookBinding';
import { downloadStoryBookMarkdown } from '../lib/exportBookMarkdown';
import { uiCopy, type ReadingLanguage } from '../lib/i18n';
import {
  resolveLocalizedText,
  type ReadingDepth,
  type ReadingPerspective,
  type StoryBook,
  type StoryPage,
} from '../types/storybook';
import type { AuthUserProfile } from '../lib/storybookApi';
import { BookFrontispieceSpread } from './BookFrontispieceSpread';
import { ColophonDrawer } from './ColophonDrawer';
import { ContinuousBookReader } from './ContinuousBookReader';
import type { PageMarginInsight } from './EditorialPageView';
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

const PAPER_TRANSITION_MS = 270;

/**
 * Screen 03 — Editorial Reading Experience.
 * Opens on a tactile 2-page hardcover Frontispiece (desktop) after the 3D cover-swing
 * animation, then transitions smoothly ("Paper-to-Canvas") into the full E-Book reader
 * with 3 depths, deterministic diagrams, Reality Check, and 4-lens Chapter Explainer.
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
  void onChangePerspective;

  const canViewMyContributions = Boolean(
    authUser &&
      (authUser.login.toLowerCase() === book.owner.toLowerCase() ||
        book.contributors.some(
          (c) => c.login.toLowerCase() === authUser.login.toLowerCase()
        ))
  );

  const edition = book.editions.developer;
  const productEdition = book.editions.product;

  const [notesEnabled, setNotesEnabled] = useState(true);
  const [readingMode, setReadingMode] = useState<'frontispiece' | 'ebook'>('frontispiece');
  const [isTransitioningToEbook, setIsTransitioningToEbook] = useState(false);
  const [arrivedFromFrontispiece, setArrivedFromFrontispiece] = useState(false);
  const [entryDepth, setEntryDepth] = useState<ReadingDepth>('guided');
  const [entryChapterId, setEntryChapterId] = useState<string | null>(null);
  const [showColophon, setShowColophon] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);
  const transitionTimerRef = useRef<number | null>(null);

  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 820
  );
  const isContinuousMode = isMobile || readingMode === 'ebook';

  const computeSpreadMetrics = useCallback(() => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const locked = computeLockedSpreadMetrics(vw, vh);
    return {
      width: locked.pageWidth,
      height: locked.pageHeight,
    };
  }, []);

  const [pageMetrics, setPageMetrics] = useState(() => computeSpreadMetrics());

  // Reset to opening frontispiece when switching to a different book
  useEffect(() => {
    setReadingMode('frontispiece');
    setIsTransitioningToEbook(false);
    setArrivedFromFrontispiece(false);
    setEntryDepth('guided');
    setEntryChapterId(null);
  }, [book.id]);

  // Clear pending transition timer on unmount
  useEffect(() => {
    return () => {
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
    };
  }, []);

  const handleEnterEbook = useCallback(
    (depth: ReadingDepth = 'guided', chapterId?: string) => {
      if (isTransitioningToEbook) return;
      setEntryDepth(depth);
      setEntryChapterId(chapterId ?? null);

      const reducedMotion = Boolean(
        typeof window !== 'undefined' &&
          window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      );

      if (reducedMotion || isMobile) {
        setArrivedFromFrontispiece(false);
        setReadingMode('ebook');
        return;
      }

      setIsTransitioningToEbook(true);
      transitionTimerRef.current = window.setTimeout(() => {
        transitionTimerRef.current = null;
        setIsTransitioningToEbook(false);
        setArrivedFromFrontispiece(true);
        setReadingMode('ebook');
      }, PAPER_TRANSITION_MS);
    },
    [isMobile, isTransitioningToEbook]
  );

  // Precompute distinct, non-repeating Margin Note insights per edition page index
  const marginInsightsByPageIndex = useMemo(() => {
    const insightMap = new Map<number, PageMarginInsight>();

    const findProductChapterPages = (chapterId: string | undefined, idx: number) => {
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
        prodOpening: byChapterOpening ?? productEdition.pages[idx] ?? null,
        prodBody: byChapterBody ?? productEdition.pages[idx + 1] ?? null,
      };
    };

    for (let idx = 0; idx < edition.pages.length; idx++) {
      const page = edition.pages[idx];
      if (!page?.chapterId) continue;

      const highlightedText = page.lead
        ? resolveLocalizedText(page.lead, readingLanguage)
        : page.decision?.question
          ? resolveLocalizedText(page.decision.question, readingLanguage)
          : null;
      if (!highlightedText) continue;

      if (page.layout === 'chapter-opening') {
        const { prodOpening, prodBody } = findProductChapterPages(page.chapterId, idx);
        const productInsight = pickDistinctInsight(highlightedText, [
          ...collectCandidateInsights(prodBody, readingLanguage),
          ...collectCandidateInsights(prodOpening, readingLanguage),
        ]);
        if (productInsight) {
          insightMap.set(idx, {
            lens: 'product',
            badge:
              readingLanguage === 'pt-BR'
                ? 'Visão Produto / Negócios'
                : 'Product / Business Insight',
            text: productInsight,
          });
        }
      } else {
        const devInsight = pickDistinctInsight(highlightedText, [
          page.decision?.outcome
            ? resolveLocalizedText(page.decision.outcome, readingLanguage)
            : null,
          page.evolution?.whyItChanged
            ? resolveLocalizedText(page.evolution.whyItChanged, readingLanguage)
            : null,
          ...(page.body ?? []).map((b) => resolveLocalizedText(b, readingLanguage)),
          page.timelineEvents?.[0]
            ? `${resolveLocalizedText(page.timelineEvents[0].title, readingLanguage)}: ${resolveLocalizedText(page.timelineEvents[0].detail, readingLanguage)}`
            : null,
        ]);
        if (devInsight) {
          insightMap.set(idx, {
            lens: 'developer',
            badge: readingLanguage === 'pt-BR' ? 'Visão Developer' : 'Developer Insight',
            text: devInsight,
          });
        }
      }
    }
    return insightMap;
  }, [edition.pages, productEdition.pages, readingLanguage]);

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

  // Keyboard shortcut: ArrowRight or Enter on the Frontispiece smoothly enters E-Book mode
  useEffect(() => {
    if (isContinuousMode || showColophon || showMoreMenu) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'BUTTON' ||
          target.tagName === 'A' ||
          target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA')
      ) {
        return;
      }
      if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault();
        handleEnterEbook('guided');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isContinuousMode, showColophon, showMoreMenu, handleEnterEbook]);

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
              const left = edition.pages[0] ?? null;
              const right = edition.pages[1] ?? null;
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
                className={`reader-mode-btn ${readingMode === 'frontispiece' ? 'is-active' : ''}`}
                aria-pressed={readingMode === 'frontispiece'}
                onClick={() => {
                  setIsTransitioningToEbook(false);
                  setReadingMode('frontispiece');
                }}
              >
                {readingLanguage === 'pt-BR' ? 'Abertura' : 'Opening'}
              </button>
              <button
                type="button"
                className={`reader-mode-btn ${readingMode === 'ebook' ? 'is-active' : ''}`}
                aria-pressed={readingMode === 'ebook'}
                onClick={() => {
                  if (readingMode === 'frontispiece') {
                    handleEnterEbook(entryDepth);
                  } else {
                    setReadingMode('ebook');
                  }
                }}
              >
                {readingLanguage === 'pt-BR' ? 'E-Book' : 'E-Book'}
              </button>
            </div>
          )}
          <ThemeToggle compact />
          {isContinuousMode && (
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
          )}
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

      {/* Central Reader Protagonist — 2-page Editorial Frontispiece on desktop entry, transitioning seamlessly into E-Book */}
      {isContinuousMode ? (
        <div className={arrivedFromFrontispiece ? 'cb-ebook-paper-arrive' : undefined}>
          <ContinuousBookReader
            book={book}
            perspective={perspective}
            readingLanguage={readingLanguage}
            notesEnabled={notesEnabled}
            isMobile={isMobile}
            initialDepth={entryDepth}
            initialChapterId={entryChapterId}
            marginInsightsByPageIndex={marginInsightsByPageIndex}
          />
        </div>
      ) : (
        <BookFrontispieceSpread
          book={book}
          readingLanguage={readingLanguage}
          shellVars={shellVars}
          isTransitioning={isTransitioningToEbook}
          onEnterEbook={handleEnterEbook}
        />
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
