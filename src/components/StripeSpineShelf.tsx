import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  computeSpineWidthPx,
  getStackBinding,
} from '../lib/bookBinding';
import { type ReadingLanguage } from '../lib/i18n';
import {
  getShelfLayoutMetrics,
  packBooksIntoShelfTiers,
} from '../lib/shelfLayout';
import {
  resolveLocalizedText,
  type LibraryBookSummary,
} from '../types/storybook';
import type { BookOriginRect } from './BookOpenCloseStage';
import { UnifiedBookCoverFace } from './UnifiedBookCoverFace';

interface StripeSpineShelfProps {
  books: LibraryBookSummary[];
  readingLanguage: ReadingLanguage;
  selectedBookId: string | null;
  onFocusBook: (book: LibraryBookSummary) => void;
  onOpenBookDetails: (book: LibraryBookSummary, originRect?: BookOriginRect | null) => void;
}

/**
 * Multi-tier physical hardcover spine shelf (Zero-Cut & Expandable).
 * - Measures real container width via ResizeObserver and packs only whole books per tier.
 * - Default state shows the first complete shelf tier with zero horizontal overflow or clipping.
 * - Expandable to reveal every volume across stacked physical shelf ledges from start to end.
 * - Click spine -> pivots to front cover in place; click front cover -> opens closed book details.
 */
export function StripeSpineShelf({
  books,
  readingLanguage,
  selectedBookId,
  onFocusBook,
  onOpenBookDetails,
}: StripeSpineShelfProps) {
  const isPt = readingLanguage === 'pt-BR';
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(() => {
    if (typeof window === 'undefined') return 1180;
    return Math.min(1192, Math.max(320, window.innerWidth - 32));
  });
  const [isExpanded, setIsExpanded] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(
    () => selectedBookId ?? books[0]?.id ?? null
  );
  const [hoveredSpine, setHoveredSpine] = useState<{
    title: string;
    repoSlug: string;
    leftPx: number;
    topPx: number;
  } | null>(null);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const updateWidth = (nextWidth: number) => {
      if (nextWidth > 0) {
        setContainerWidth(Math.floor(nextWidth));
      }
    };

    updateWidth(el.getBoundingClientRect().width);

    if (typeof ResizeObserver === 'undefined') {
      const handleResize = () => updateWidth(el.getBoundingClientRect().width);
      window.addEventListener('resize', handleResize);
      return () => window.removeEventListener('resize', handleResize);
    }

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        updateWidth(entry.contentRect.width);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (books.length === 0) {
      setActiveId(null);
      return;
    }
    if (selectedBookId && books.some((b) => b.id === selectedBookId)) {
      setActiveId(selectedBookId);
      return;
    }
    if (!activeId || !books.some((b) => b.id === activeId)) {
      setActiveId(books[0].id);
    }
  }, [books, selectedBookId, activeId]);

  const activeIndex = useMemo(
    () => Math.max(0, books.findIndex((b) => b.id === activeId)),
    [books, activeId]
  );

  const activeBook = books[activeIndex] ?? books[0] ?? null;
  const prevBook = activeIndex > 0 ? books[activeIndex - 1] : null;
  const nextBook = activeIndex < books.length - 1 ? books[activeIndex + 1] : null;
  const prevTitle = prevBook ? resolveLocalizedText(prevBook.title, readingLanguage) : '';
  const activeTitle = activeBook ? resolveLocalizedText(activeBook.title, readingLanguage) : '';
  const nextTitle = nextBook ? resolveLocalizedText(nextBook.title, readingLanguage) : '';

  const isCompactViewport = containerWidth <= 600;
  const metrics = useMemo(
    () => getShelfLayoutMetrics(containerWidth, isExpanded),
    [containerWidth, isExpanded]
  );

  const packedTiers = useMemo(() => {
    const items = books.map((book) => {
      const isSelected = activeBook?.id === book.id;
      const rawSpine = computeSpineWidthPx({
        repoSeed: `${book.owner}/${book.repo}`,
      });
      const spineWidth = isCompactViewport
        ? Math.max(42, Math.min(54, Math.round(rawSpine * 0.88)))
        : rawSpine;

      return {
        item: { book, spineWidth, isSelected },
        widthPx: isSelected ? metrics.coverWidthPx : spineWidth,
      };
    });

    const usableWidth = Math.max(220, containerWidth - metrics.horizontalPaddingPx * 2);
    return packBooksIntoShelfTiers(items, usableWidth, metrics.gapPx);
  }, [books, activeBook?.id, isCompactViewport, metrics, containerWidth]);

  const visibleTiers = useMemo(() => {
    if (isExpanded || packedTiers.length <= 1) {
      return packedTiers;
    }
    // Keep the tier containing the active book visible if collapsed
    const activeTierIndex = packedTiers.findIndex((tier) =>
      tier.some((entry) => entry.isSelected)
    );
    return [packedTiers[activeTierIndex >= 0 ? activeTierIndex : 0]];
  }, [isExpanded, packedTiers]);

  const visibleCount = useMemo(
    () => visibleTiers.reduce((sum, tier) => sum + tier.length, 0),
    [visibleTiers]
  );
  const hiddenShelfCount = Math.max(0, packedTiers.length - visibleTiers.length);

  const handleSelectSpine = (book: LibraryBookSummary) => {
    setActiveId(book.id);
    setHoveredSpine(null);
    onFocusBook(book);
  };

  const handleSpineHover = (
    book: LibraryBookSummary,
    titleText: string,
    target: HTMLElement
  ) => {
    const stageEl = stageRef.current;
    if (!stageEl) return;
    const stageRect = stageEl.getBoundingClientRect();
    const itemRect = target.getBoundingClientRect();
    const rawCenter = itemRect.left - stageRect.left + itemRect.width / 2;
    const clampedLeft = Math.max(110, Math.min(stageRect.width - 110, rawCenter));
    const topPx = Math.max(0, itemRect.top - stageRect.top - 8);
    setHoveredSpine({
      title: titleText,
      repoSlug: `${book.owner}/${book.repo}`,
      leftPx: clampedLeft,
      topPx,
    });
  };

  if (books.length === 0) {
    return null;
  }

  const stageStyle = {
    '--shelf-book-h': `${metrics.bookHeightPx}px`,
    '--shelf-gap': `${metrics.gapPx}px`,
    '--shelf-pad-x': `${metrics.horizontalPaddingPx}px`,
  } as CSSProperties;

  return (
    <div
      className={`cb-spine-shelf-wrap${isExpanded ? ' is-expanded' : ''}`}
      aria-label={isPt ? 'Estante de lombadas' : 'Hardcover spine shelf'}
    >
      {/* Editorial Title Ribbon */}
      <div className="cb-spine-ribbon" aria-live="polite">
        <span className="cb-spine-ribbon-neighbor is-prev" title={prevTitle || undefined}>
          {prevTitle}
        </span>
        {activeBook && (
          <div className="cb-spine-ribbon-current">
            <h3 className="cb-spine-ribbon-title" title={activeTitle}>
              {activeTitle}
            </h3>
            <span className="cb-spine-ribbon-meta">
              ({activeBook.primaryLanguage || 'Repo'} · {activeBook.period})
            </span>
          </div>
        )}
        <span className="cb-spine-ribbon-neighbor is-next" title={nextTitle || undefined}>
          {nextTitle}
        </span>
      </div>

      {/* Multi-Tier Zero-Cut Shelf Stage */}
      <div
        ref={stageRef}
        className={`cb-spine-stage cb-spine-stage-tiered${isExpanded ? ' is-expanded' : ''}`}
        style={stageStyle}
        onMouseLeave={() => setHoveredSpine(null)}
      >
        {hoveredSpine && (
          <div
            className="cb-spine-hover-tooltip"
            style={{ left: `${hoveredSpine.leftPx}px`, top: `${hoveredSpine.topPx}px` }}
            role="tooltip"
          >
            <span className="cb-spine-hover-tooltip-title">{hoveredSpine.title}</span>
            <span className="cb-spine-hover-tooltip-repo">{hoveredSpine.repoSlug}</span>
          </div>
        )}

        <div className="cb-spine-tiers">
          {visibleTiers.map((tier, tierIdx) => (
            <div key={`tier-${tierIdx}`} className="cb-spine-tier">
              <div
                className={`cb-spine-tier-row${isExpanded && visibleTiers.length > 1 ? ' is-left-aligned' : ''}`}
              >
                {tier.map(({ book, spineWidth, isSelected }) => {
                  const binding = getStackBinding(
                    book.primaryLanguage,
                    `${book.owner}/${book.repo}`
                  );
                  const titleText = resolveLocalizedText(book.title, readingLanguage);

                  const clothStyle = {
                    '--cloth-bg': binding.clothColor,
                    '--cloth-spine': binding.spineColor,
                    '--cloth-ink': binding.inkColor,
                    '--cloth-muted': binding.mutedInkColor,
                    '--cloth-rule': binding.ruleColor,
                    '--cloth-emblem-bg': binding.emblemBg,
                    '--cloth-emblem-ink': binding.emblemInk,
                    '--spine-width': `${spineWidth}px`,
                  } as CSSProperties;

                  if (isSelected) {
                    return (
                      <button
                        key={book.id}
                        type="button"
                        className="cb-spine-cover-btn"
                        onClick={(event) => {
                          const rect = event.currentTarget.getBoundingClientRect();
                          onOpenBookDetails(
                            book,
                            rect.width > 0 && rect.height > 0
                              ? {
                                  left: rect.left,
                                  top: rect.top,
                                  width: rect.width,
                                  height: rect.height,
                                }
                              : null
                          );
                        }}
                        aria-label={`Open ${titleText} (${book.owner}/${book.repo})`}
                        title={isPt ? `Abrir ${titleText}` : `Open ${titleText}`}
                      >
                        <UnifiedBookCoverFace
                          title={titleText}
                          owner={book.owner}
                          repo={book.repo}
                          primaryLanguage={book.primaryLanguage}
                          period={book.period}
                          motif={book.visual.motif}
                          isPrivate={book.isPrivate}
                          hasAuthorEdition={book.hasAuthorEdition}
                          className="cb-spine-cover-face"
                        />
                      </button>
                    );
                  }

                  return (
                    <button
                      key={book.id}
                      type="button"
                      className={`cb-spine-item${binding.isLightCloth ? ' is-light-cloth' : ''}`}
                      style={clothStyle}
                      onClick={() => handleSelectSpine(book)}
                      onDoubleClick={() => onOpenBookDetails(book)}
                      onMouseEnter={(e) => handleSpineHover(book, titleText, e.currentTarget)}
                      onFocus={(e) => handleSpineHover(book, titleText, e.currentTarget)}
                      onMouseLeave={() => setHoveredSpine(null)}
                      onBlur={() => setHoveredSpine(null)}
                      aria-label={`Open ${titleText} (${book.owner}/${book.repo})`}
                      title={`${titleText} — ${book.owner}/${book.repo}`}
                    >
                      <span className="cb-spine-owner">
                        {book.owner.slice(0, 14).toUpperCase()}
                      </span>
                      <span className="cb-spine-title">{titleText}</span>
                      <span className="cb-spine-emblem-sm" aria-hidden="true">
                        &lt;/&gt;
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="cb-spine-ledge" aria-hidden="true" />
            </div>
          ))}
        </div>

        {/* Shelf Footer: Whole-Book Counter + Expand/Collapse Control */}
        {packedTiers.length > 1 && (
          <div className="cb-spine-shelf-footer">
            <span className="cb-spine-shelf-summary">
              {isExpanded
                ? isPt
                  ? `Mostrando todos os ${books.length} volumes em ${packedTiers.length} prateleiras`
                  : `Showing all ${books.length} volumes across ${packedTiers.length} shelves`
                : isPt
                  ? `Mostrando ${visibleCount} de ${books.length} volumes`
                  : `Showing ${visibleCount} of ${books.length} volumes`}
            </span>

            <button
              type="button"
              className={`cb-spine-expand-btn${isExpanded ? ' is-expanded' : ''}`}
              aria-expanded={isExpanded}
              onClick={() => {
                setHoveredSpine(null);
                setIsExpanded((prev) => !prev);
              }}
            >
              <span>
                {isExpanded
                  ? isPt
                    ? 'Recolher para 1 prateleira'
                    : 'Collapse to 1 shelf'
                  : isPt
                    ? `Expandir todos os ${books.length} volumes (+${hiddenShelfCount} ${hiddenShelfCount === 1 ? 'prateleira' : 'prateleiras'})`
                    : `Expand all ${books.length} volumes (+${hiddenShelfCount} ${hiddenShelfCount === 1 ? 'shelf' : 'shelves'})`}
              </span>
              <svg
                className="cb-spine-expand-chevron"
                width="14"
                height="14"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d={isExpanded ? 'M4 10L8 6L12 10' : 'M4 6L8 10L12 6'}
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
