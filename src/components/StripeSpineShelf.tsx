import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  computeSpineWidthPx,
  getStackBinding,
} from '../lib/bookBinding';
import { type ReadingLanguage } from '../lib/i18n';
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
 * Stripe Press-inspired horizontal hardcover spine shelf.
 * - Uniform height across every book; variable spine thickness (40px–88px).
 * - Strict 2:3 front cover width computed mathematically from shelf height (never square on mobile).
 * - Zero horizontal scrollbar; zero floating overlay buttons.
 * - Click spine -> pivots to front cover; click front cover -> opens closed book details.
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
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [activeId, setActiveId] = useState<string | null>(
    () => selectedBookId ?? books[0]?.id ?? null
  );
  const [hoveredSpine, setHoveredSpine] = useState<{
    title: string;
    repoSlug: string;
    leftPx: number;
  } | null>(null);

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
    const clampedLeft = Math.max(120, Math.min(stageRect.width - 120, rawCenter));
    setHoveredSpine({
      title: titleText,
      repoSlug: `${book.owner}/${book.repo}`,
      leftPx: clampedLeft,
    });
  };

  const scrollShelfBy = (delta: number) => {
    setHoveredSpine(null);
    trackRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  if (books.length === 0) {
    return null;
  }

  return (
    <div className="cb-spine-shelf-wrap" aria-label={isPt ? 'Estante de lombadas' : 'Hardcover spine shelf'}>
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

      {/* Shelf Stage (Zero visible scrollbar) */}
      <div
        ref={stageRef}
        className="cb-spine-stage"
        onMouseLeave={() => setHoveredSpine(null)}
      >
        {hoveredSpine && (
          <div
            className="cb-spine-hover-tooltip"
            style={{ left: `${hoveredSpine.leftPx}px` }}
            role="tooltip"
          >
            <span className="cb-spine-hover-tooltip-title">{hoveredSpine.title}</span>
            <span className="cb-spine-hover-tooltip-repo">{hoveredSpine.repoSlug}</span>
          </div>
        )}
        <button
          type="button"
          className="cb-spine-scroll-btn is-left"
          onClick={() => scrollShelfBy(-320)}
          aria-label={isPt ? 'Rolar estante para a esquerda' : 'Scroll shelf left'}
        >
          ←
        </button>

        <div
          ref={trackRef}
          className="cb-spine-track"
          onScroll={() => setHoveredSpine(null)}
        >
          {books.map((book) => {
            const isSelected = activeBook?.id === book.id;
            const binding = getStackBinding(book.primaryLanguage, `${book.owner}/${book.repo}`);
            const spineWidth = computeSpineWidthPx({
              repoSeed: `${book.owner}/${book.repo}`,
            });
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
                        ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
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

        <button
          type="button"
          className="cb-spine-scroll-btn is-right"
          onClick={() => scrollShelfBy(320)}
          aria-label={isPt ? 'Rolar estante para a direita' : 'Scroll shelf right'}
        >
          →
        </button>
      </div>
    </div>
  );
}
