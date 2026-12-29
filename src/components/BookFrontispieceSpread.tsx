import { useMemo, type CSSProperties } from 'react';
import type { ReadingLanguage } from '../lib/i18n';
import {
  resolveLocalizedText,
  type ReadingDepth,
  type StoryBook,
} from '../types/storybook';

interface BookFrontispieceSpreadProps {
  book: StoryBook;
  readingLanguage: ReadingLanguage;
  shellVars: CSSProperties;
  isTransitioning: boolean;
  onEnterEbook: (depth: ReadingDepth, chapterId?: string) => void;
}

export interface FrontispieceLeafProps {
  book: StoryBook;
  readingLanguage: ReadingLanguage;
  interactive?: boolean;
  onEnterEbook?: (depth: ReadingDepth, chapterId?: string) => void;
}

export function FrontispieceLeftLeaf({
  book,
  readingLanguage,
}: Pick<FrontispieceLeafProps, 'book' | 'readingLanguage'>) {
  const isPt = readingLanguage === 'pt-BR';
  const edition = book.editions.developer;
  const titleText = resolveLocalizedText(book.title, readingLanguage);
  const subtitleText = resolveLocalizedText(book.subtitle, readingLanguage);
  const chapterCount = edition.chapters.length;
  const totalSources = useMemo(() => {
    const ids = new Set<string>();
    for (const page of edition.pages) {
      for (const ev of page.evidence ?? []) {
        if (ev.label) ids.add(ev.label);
      }
    }
    return ids.size;
  }, [edition.pages]);

  const editionBadge = book.isPrivate
    ? isPt
      ? 'Edição Privada · Zero Disco'
      : 'Private Edition · Zero Disk'
    : book.provenance === 'live_github' || book.provenance === 'cached_github'
      ? isPt
        ? 'Análise Determinística Verificada'
        : 'Verified Deterministic Edition'
      : isPt
        ? 'Edição Editorial'
        : 'Editorial Edition';

  return (
    <article
      className="cb-front-leaf cb-front-leaf-left"
      aria-label={isPt ? 'Folha de rosto' : 'Title leaf'}
    >
      <header className="cb-front-leaf-top">
        <span className="cb-front-kicker">
          {isPt ? 'FRONTISPÍCIO · ABERTURA DA EDIÇÃO' : 'FRONTISPIECE · EDITION OPENING'}
        </span>
        <span className="cb-front-badge">{editionBadge}</span>
      </header>

      <div className="cb-front-title-block">
        <p className="cb-front-repo-slug">
          {book.owner} / {book.repo}
        </p>
        <h1 className="cb-front-title">{titleText}</h1>
        {subtitleText && <p className="cb-front-subtitle">{subtitleText}</p>}
      </div>

      <dl className="cb-front-stats" aria-label={isPt ? 'Metadados da edição' : 'Edition metadata'}>
        <div className="cb-front-stat">
          <dt>{isPt ? 'Linguagem' : 'Primary Stack'}</dt>
          <dd>{book.primaryLanguage || 'Polyglot'}</dd>
        </div>
        <div className="cb-front-stat">
          <dt>{isPt ? 'Capítulos' : 'Chapters'}</dt>
          <dd>{chapterCount}</dd>
        </div>
        <div className="cb-front-stat">
          <dt>{isPt ? 'Artefatos' : 'Artifacts'}</dt>
          <dd>{totalSources > 0 ? totalSources : edition.pages.length}</dd>
        </div>
        {book.period && (
          <div className="cb-front-stat">
            <dt>{isPt ? 'Período' : 'Window'}</dt>
            <dd>{book.period}</dd>
          </div>
        )}
      </dl>

      <footer className="cb-front-leaf-footer">
        <span>codebooks.dev</span>
        <span>i</span>
      </footer>
    </article>
  );
}

export function FrontispieceRightLeaf({
  book,
  readingLanguage,
  interactive = true,
  onEnterEbook,
}: FrontispieceLeafProps) {
  const isPt = readingLanguage === 'pt-BR';
  const edition = book.editions.developer;
  const openingPage = useMemo(
    () => edition.pages.find((p) => p.layout === 'opening') ?? edition.pages[0] ?? null,
    [edition.pages]
  );

  const subtitleText = resolveLocalizedText(book.subtitle, readingLanguage);
  const prefaceText = openingPage?.lead
    ? resolveLocalizedText(openingPage.lead, readingLanguage)
    : openingPage?.body?.[0]
      ? resolveLocalizedText(openingPage.body[0], readingLanguage)
      : subtitleText;

  return (
    <article
      className="cb-front-leaf cb-front-leaf-right"
      aria-label={isPt ? 'Sumário e início da leitura' : 'Contents and reading entry'}
    >
      <header className="cb-front-leaf-top">
        <span className="cb-front-kicker">
          {isPt ? 'PREFÁCIO & SUMÁRIO' : 'PREFACE & CONTENTS'}
        </span>
        <span className="cb-front-hint">
          {isPt ? 'Clique em qualquer capítulo para abrir' : 'Click any chapter to open'}
        </span>
      </header>

      {prefaceText && prefaceText !== subtitleText && (
        <p className="cb-front-preface">{prefaceText}</p>
      )}

      <nav
        className="cb-front-toc"
        aria-label={isPt ? 'Capítulos do livro' : 'Book chapters'}
      >
        <ol className="cb-front-toc-list">
          {edition.chapters.map((ch) => (
            <li key={ch.id} className="cb-front-toc-item">
              <button
                type="button"
                className="cb-front-toc-btn"
                tabIndex={interactive ? 0 : -1}
                onClick={interactive ? () => onEnterEbook?.('guided', ch.id) : undefined}
              >
                <span className="cb-front-toc-num">{ch.number}</span>
                <span className="cb-front-toc-title">
                  {resolveLocalizedText(ch.title, readingLanguage)}
                </span>
                <span className="cb-front-toc-arrow" aria-hidden="true">
                  →
                </span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <div className="cb-front-entry-actions">
        <button
          type="button"
          className="ds-btn-primary cb-front-start-btn"
          tabIndex={interactive ? 0 : -1}
          onClick={interactive ? () => onEnterEbook?.('guided') : undefined}
        >
          {isPt ? 'Começar Leitura (E-Book) →' : 'Start Reading (E-Book) →'}
        </button>

        <div
          className="cb-front-depth-row"
          role="group"
          aria-label={isPt ? 'Escolher profundidade de leitura' : 'Choose reading depth'}
        >
          <button
            type="button"
            className="ds-btn-ghost cb-front-depth-btn"
            tabIndex={interactive ? 0 : -1}
            onClick={interactive ? () => onEnterEbook?.('quick') : undefined}
          >
            {isPt ? 'Rápido · 5 min' : 'Quick · 5 min'}
          </button>
          <button
            type="button"
            className="ds-btn-ghost cb-front-depth-btn"
            tabIndex={interactive ? 0 : -1}
            onClick={interactive ? () => onEnterEbook?.('deep') : undefined}
          >
            {isPt ? 'Técnico Profundo' : 'Deep Technical'}
          </button>
        </div>
      </div>

      <footer className="cb-front-leaf-footer">
        <span>{isPt ? 'Pressione → ou Enter para entrar' : 'Press → or Enter to enter'}</span>
        <span>ii</span>
      </footer>
    </article>
  );
}

/**
 * Editorial Frontispiece (Opening Spread)
 * Replaces the multi-page 3D curl flipbook with a single crisp 2-page hardcover opening spread:
 * - Left leaf: Title leaf, edition colophon, verified repository metrics, and 1-sentence thesis.
 * - Right leaf: Concise preface, interactive chapter TOC, and direct depth entry CTAs
 *   that trigger a smooth Paper-to-Canvas transition into the full E-Book reader.
 */
export function BookFrontispieceSpread({
  book,
  readingLanguage,
  shellVars,
  isTransitioning,
  onEnterEbook,
}: BookFrontispieceSpreadProps) {
  return (
    <div
      className={`notebook-shell story-book-shell cb-frontispiece-shell ${
        isTransitioning ? 'is-entering-ebook' : ''
      }`}
      style={shellVars}
      data-testid="book-frontispiece-spread"
    >
      <div className="spread-pages cb-frontispiece-spread">
        <FrontispieceLeftLeaf book={book} readingLanguage={readingLanguage} />
        <FrontispieceRightLeaf
          book={book}
          readingLanguage={readingLanguage}
          interactive
          onEnterEbook={onEnterEbook}
        />
        <div className="spine-seam" aria-hidden="true" />
      </div>

      {/* Warm paper veil that smoothly expands to match the E-Book canvas during transition */}
      <div
        className={`cb-paper-transition-veil ${isTransitioning ? 'is-active' : ''}`}
        aria-hidden="true"
      />
    </div>
  );
}
