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
import { CoverArtwork } from './CoverArtwork';

interface StripeSpineShelfProps {
  books: LibraryBookSummary[];
  readingLanguage: ReadingLanguage;
  selectedBookId: string | null;
  onFocusBook: (book: LibraryBookSummary) => void;
  onOpenBookDetails: (book: LibraryBookSummary) => void;
}

/**
 * Stripe Press-inspired horizontal hardcover spine shelf (Artboard 20).
 * - Uniform height across every book; variable spine thickness (40px–88px).
 * - Muted archival cloth & paper palettes mapped by primary stack.
 * - Clicking a spine pivots it into a locked 2:3 front cover with quick action pills.
 */
export function StripeSpineShelf({
  books,
  readingLanguage,
  selectedBookId,
  onFocusBook,
  onOpenBookDetails,
}: StripeSpineShelfProps) {
  const isPt = readingLanguage === 'pt-BR';
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [activeId, setActiveId] = useState<string | null>(
    () => selectedBookId ?? books[0]?.id ?? null
  );

  // Keep activeId valid whenever the filtered/sorted book list changes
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

  const handleSelectSpine = (book: LibraryBookSummary) => {
    setActiveId(book.id);
    onFocusBook(book);
  };

  const scrollShelfBy = (delta: number) => {
    trackRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  if (books.length === 0) {
    return null;
  }

  return (
    <div className="cb-spine-shelf-wrap" aria-label={isPt ? 'Estante de lombadas' : 'Hardcover spine shelf'}>
      {/* Editorial Title Ribbon */}
      <div className="cb-spine-ribbon" aria-live="polite">
        <span className="cb-spine-ribbon-neighbor is-prev">
          {prevBook ? resolveLocalizedText(prevBook.title, readingLanguage) : ''}
        </span>
        {activeBook && (
          <div className="cb-spine-ribbon-current">
            <h3 className="cb-spine-ribbon-title">
              {resolveLocalizedText(activeBook.title, readingLanguage)}
            </h3>
            <span className="cb-spine-ribbon-meta">
              ({activeBook.primaryLanguage || 'Repo'} · {activeBook.period})
            </span>
          </div>
        )}
        <span className="cb-spine-ribbon-neighbor is-next">
          {nextBook ? resolveLocalizedText(nextBook.title, readingLanguage) : ''}
        </span>
      </div>

      {/* Shelf Stage */}
      <div className="cb-spine-stage">
        <button
          type="button"
          className="cb-spine-scroll-btn is-left"
          onClick={() => scrollShelfBy(-320)}
          aria-label={isPt ? 'Rolar estante para a esquerda' : 'Scroll shelf left'}
        >
          ←
        </button>

        <div ref={trackRef} className="cb-spine-track">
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
                <div
                  key={book.id}
                  className={`cb-spine-cover-card${binding.isLightCloth ? ' is-light-cloth' : ''}`}
                  data-motif={binding.motif}
                  style={clothStyle}
                >
                  <div className="cb-spine-cover-top">
                    <span className="cb-spine-cover-eyebrow">
                      {book.owner.toUpperCase()} / {book.repo.toUpperCase()} · {book.period}
                    </span>
                    <span className="cb-spine-emblem" aria-hidden="true">
                      &lt;/&gt;
                    </span>
                  </div>

                  <div className="cb-spine-cover-center">
                    <div className="cb-spine-cover-art" aria-hidden="true">
                      <CoverArtwork
                        motif={book.visual.motif}
                        accent={binding.ruleColor}
                        className="cb-spine-artwork-svg"
                      />
                    </div>
                    <div className="cb-spine-cover-pills">
                      <button
                        type="button"
                        className="cb-spine-pill is-secondary"
                        onClick={() => onOpenBookDetails(book)}
                      >
                        {isPt ? '+ Detalhes +' : '+ Details +'}
                      </button>
                      <button
                        type="button"
                        className="cb-spine-pill is-primary"
                        onClick={() => onOpenBookDetails(book)}
                        aria-label={`Open ${titleText} (${book.owner}/${book.repo})`}
                      >
                        {book.isPrivate
                          ? isPt
                            ? '+ Autorizar +'
                            : '+ Authorize +'
                          : isPt
                            ? '+ Abrir Livro +'
                            : '+ Open Book +'}
                      </button>
                    </div>
                  </div>

                  <div className="cb-spine-cover-bottom">
                    <div className="cb-spine-cover-title-group">
                      <strong className="cb-spine-cover-title">{titleText}</strong>
                      <span className="cb-spine-cover-sub">
                        {book.primaryLanguage}
                        {book.isPrivate ? ' · PRIV' : book.hasAuthorEdition ? ' · ★' : ''}
                      </span>
                    </div>
                    <span className="cb-spine-cover-owner">{book.owner}</span>
                  </div>
                </div>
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
