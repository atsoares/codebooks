import { useRef, useState, type CSSProperties } from 'react';
import { uiCopy, type ReadingLanguage } from '../lib/i18n';
import {
  resolveLocalizedText,
  type AuthorEditionConfig,
  type StoryBook,
} from '../types/storybook';
import { AuthorEditionStudio } from './AuthorEditionStudio';
import type { BookOriginRect } from './BookOpenCloseStage';
import { CodebooksLogo } from './CodebooksLogo';
import { ColophonDrawer } from './ColophonDrawer';
import { CoverArtwork } from './CoverArtwork';
import { LanguageToggle } from './LanguageToggle';

interface ProjectBookCoverProps {
  book: StoryBook;
  readingLanguage?: ReadingLanguage;
  isRefreshingLive: boolean;
  shareFeedback: string | null;
  activeShareToken?: string | null;
  /** True ONLY when the authenticated user is the repo owner or a listed contributor/co-author. */
  canCustomizeAuthorEdition?: boolean;
  onChangeReadingLanguage?: (lang: ReadingLanguage) => void;
  onApplyAuthorPreview?: (config: AuthorEditionConfig) => void;
  onOpenBook: (originRect?: BookOriginRect | null) => void;
  onRefreshFromGitHub: () => Promise<void>;
  onShareBook: () => void;
  onRevokeShare?: () => void;
  onBackToLibrary: () => void;
}

export function ProjectBookCover({
  book,
  readingLanguage = 'en',
  isRefreshingLive,
  shareFeedback,
  activeShareToken = null,
  canCustomizeAuthorEdition = false,
  onChangeReadingLanguage,
  onApplyAuthorPreview,
  onOpenBook,
  onRefreshFromGitHub,
  onShareBook,
  onRevokeShare,
  onBackToLibrary,
}: ProjectBookCoverProps) {
  const bookButtonRef = useRef<HTMLButtonElement | null>(null);
  const [showColophon, setShowColophon] = useState(false);
  const [showAuthorStudio, setShowAuthorStudio] = useState(false);
  const isPt = readingLanguage === 'pt-BR';

  const handleTriggerOpen = () => {
    const rect = bookButtonRef.current?.getBoundingClientRect();
    onOpenBook(
      rect
        ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
        : null
    );
  };
  const coverVars = {
    '--book-cover': book.visual.coverColor,
    '--book-spine': book.visual.spineColor,
    '--book-text': book.visual.textColor,
    '--book-accent': book.visual.coverAccent,
  } as CSSProperties;

  const copy = uiCopy(readingLanguage);

  const provenanceText = book.isRedactedShare
    ? copy.provenanceRedacted
    : book.isPrivate
      ? copy.provenancePrivate
      : book.provenance === 'live_github'
        ? copy.provenanceLive
        : book.provenance === 'cached_github'
          ? copy.provenanceCached
          : copy.provenanceDemo;

  return (
    <div className="cover-screen">
      <div className="cover-screen-top">
        <button type="button" className="editorial-link-btn" onClick={onBackToLibrary}>
          {copy.backToLibrary}
        </button>

        <div className="cover-screen-top-actions">
          {onChangeReadingLanguage && (
            <LanguageToggle
              value={readingLanguage}
              onChange={onChangeReadingLanguage}
              variant="editorial"
            />
          )}
          <button
            type="button"
            className="editorial-link-btn colophon-trigger-btn"
            onClick={() => setShowColophon(true)}
          >
            {isPt ? 'Colophon & Motor' : 'Colophon & Engine'}
            {book.qualityReport ? ` · ${book.qualityReport.score}/100` : ''}
          </button>
          {activeShareToken && onRevokeShare && (
            <button
              type="button"
              className="editorial-link-btn"
              onClick={onRevokeShare}
            >
              {copy.revokeShareLink}
            </button>
          )}
          {!book.isRedactedShare && (
            <button type="button" className="editorial-link-btn" onClick={onShareBook}>
              {book.isPrivate ? copy.sharePrivateBook : copy.shareBook}
            </button>
          )}
        </div>
      </div>

      {shareFeedback && <div className="cover-share-toast">{shareFeedback}</div>}

      <div className="cover-presentation-grid">
        {/* Clean Physical Coffee-Table Hardcover (NO elastic band per Founder decision) */}
        <div className="cover-object-column">
          <button
            ref={bookButtonRef}
            type="button"
            className="coffee-table-book"
            style={coverVars}
            onClick={handleTriggerOpen}
            aria-label={`Open ${resolveLocalizedText(book.title, readingLanguage)}`}
          >
            <div className="coffee-table-pages" aria-hidden="true" />
            <div className="coffee-table-cover">
              <div className="coffee-table-spine-groove" aria-hidden="true" />

              <div className="coffee-table-top">
                <span className="coffee-table-repo">
                  {book.owner}/{book.repo}
                </span>
                <span className="coffee-table-period">{book.period}</span>
              </div>

              <div className="coffee-table-artwork-wrap">
                <CoverArtwork
                  motif={book.visual.motif}
                  accent={book.visual.coverAccent}
                  className="coffee-table-artwork"
                />
              </div>

              <div className="coffee-table-bottom">
                <h1 className="coffee-table-title">
                  {resolveLocalizedText(book.title, readingLanguage)}
                </h1>
                <p className="coffee-table-subtitle">
                  {resolveLocalizedText(book.subtitle, readingLanguage)}
                </p>
              </div>
            </div>
          </button>
        </div>

        {/* Clean Museum-Grade Editorial Cover (Proposal 01 — Engine telemetry moved to Colophon Drawer) */}
        <section className="cover-colophon" aria-label="Publication introduction">
          <p className="colophon-eyebrow">
            {isPt ? 'PUBLICAÇÃO EDITORIAL' : 'PROJECT PUBLICATION'} · {book.owner.toUpperCase()} /{' '}
            {book.repo.toUpperCase()}
          </p>
          <h2 className="colophon-title">{resolveLocalizedText(book.title, readingLanguage)}</h2>
          <p className="colophon-subtitle">{resolveLocalizedText(book.subtitle, readingLanguage)}</p>

          <p className="colophon-description">
            {resolveLocalizedText(book.description, readingLanguage)}
          </p>

          {book.authorEdition && (
            <div className="author-verified-banner">
              <span className="author-verified-pill">
                {isPt ? 'EDIÇÃO VALIDADA PELO AUTOR' : 'VERIFIED AUTHOR EDITION'}
              </span>
              {book.authorEdition.foreword && (
                <p className="author-foreword-quote">
                  &ldquo;{book.authorEdition.foreword}&rdquo;
                  {book.authorEdition.verifiedBy ? ` — ${book.authorEdition.verifiedBy}` : ''}
                </p>
              )}
            </div>
          )}

          <dl className="ds-stat-strip">
            <div>
              <dt>{isPt ? 'Capítulos' : 'Chapters'}</dt>
              <dd>
                {book.editions.developer.chapters.length}{' '}
                {isPt ? 'capítulos' : 'chapters'} · {book.editions.developer.pages.length}{' '}
                {isPt ? 'páginas' : 'pages'}
              </dd>
            </div>
            <div>
              <dt>{isPt ? 'Lentes de Leitura' : 'Reading Lenses'}</dt>
              <dd>{isPt ? 'Developer & Produto' : 'Developer & Product'}</dd>
            </div>
            <div>
              <dt>{isPt ? 'Período' : 'Period'}</dt>
              <dd>{book.period}</dd>
            </div>
          </dl>

          <div className="colophon-actions">
            <button type="button" className="ds-btn ds-btn-primary" onClick={handleTriggerOpen}>
              {copy.openBook} →
            </button>
            {!book.isRedactedShare && (
              <button
                type="button"
                className="ds-btn ds-btn-secondary"
                disabled={isRefreshingLive}
                onClick={() => void onRefreshFromGitHub()}
              >
                {isRefreshingLive ? (
                  <CodebooksLogo
                    size="sm"
                    variant="light"
                    loading
                    loadingLabel={copy.refreshingFromGithub}
                  />
                ) : (
                  copy.refreshFromGithub
                )}
              </button>
            )}
            {!book.isRedactedShare && canCustomizeAuthorEdition && (
              <button
                type="button"
                className="ds-btn ds-btn-secondary"
                onClick={() => setShowAuthorStudio(true)}
              >
                {isPt ? 'Personalizar Capa (.storybook.json)' : 'Customize Cover (.storybook.json)'}
              </button>
            )}
          </div>

          <p className="colophon-quiet-hint">
            {provenanceText} ·{' '}
            <button
              type="button"
              className="ds-btn-link"
              onClick={() => setShowColophon(true)}
            >
              {isPt ? 'Ver Dossiê do Motor & Qualidade' : 'Inspect Engine Dossier & Quality Gate'}
            </button>
          </p>
        </section>
      </div>

      {showColophon && (
        <ColophonDrawer
          book={book}
          readingLanguage={readingLanguage}
          onClose={() => setShowColophon(false)}
        />
      )}

      {showAuthorStudio && (
        <AuthorEditionStudio
          book={book}
          readingLanguage={readingLanguage}
          onApplyPreview={(cfg) => onApplyAuthorPreview?.(cfg)}
          onClose={() => setShowAuthorStudio(false)}
        />
      )}
    </div>
  );
}
