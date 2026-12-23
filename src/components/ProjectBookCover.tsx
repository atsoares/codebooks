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
import { ThemeToggle } from './ThemeToggle';

interface ProjectBookCoverProps {
  book: StoryBook;
  readingLanguage?: ReadingLanguage;
  isRefreshingLive: boolean;
  shareFeedback: string | null;
  activeShareToken?: string | null;
  isAuthenticated?: boolean;
  oauthConfigured?: boolean;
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

const COVER_LANG_COLORS: Record<string, string> = {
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

function coverLanguageColor(lang?: string | null, fallback?: string): string {
  const key = (lang ?? '').trim().toLowerCase();
  return (key && COVER_LANG_COLORS[key]) || fallback || '#60A5FA';
}

export function ProjectBookCover({
  book,
  readingLanguage = 'en',
  isRefreshingLive,
  shareFeedback,
  activeShareToken = null,
  isAuthenticated = false,
  oauthConfigured = false,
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
  const customCoverColor = book.authorEdition?.coverColor;
  const langAccent =
    book.authorEdition?.coverAccent ||
    coverLanguageColor(book.primaryLanguage, book.visual.coverAccent);
  const coverVars = {
    '--book-cover': customCoverColor ?? book.visual.coverColor,
    '--book-spine': customCoverColor ?? book.visual.spineColor,
    '--book-text': book.visual.textColor,
    '--book-accent': langAccent,
    '--lang-color': langAccent,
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
    <div className="cover-screen cb-cover-dark">
      <header className="cb-topbar">
        <div className="cb-topbar-inner">
          <div className="cb-cover-nav-left">
            <button
              type="button"
              className="cb-topbar-brand"
              onClick={onBackToLibrary}
              aria-label="Codebooks — Back to Library"
            >
              <CodebooksLogo size="sm" variant="dark" showDotDev />
            </button>
            <span className="cb-topbar-divider" aria-hidden="true" />
            <button type="button" className="cb-nav-btn" onClick={onBackToLibrary}>
              {copy.backToLibrary}
            </button>
          </div>

          <div className="cb-topbar-nav">
            <ThemeToggle compact />
            <button
              type="button"
              className="cb-nav-btn"
              onClick={() => setShowColophon(true)}
            >
              {isPt ? 'Colophon' : 'Colophon'}
              {book.qualityReport ? ` · ${book.qualityReport.score}` : ''}
            </button>
            {activeShareToken && onRevokeShare && (
              <button
                type="button"
                className="cb-nav-btn"
                onClick={onRevokeShare}
              >
                {copy.revokeShareLink}
              </button>
            )}
            {!book.isRedactedShare && (
              <button
                type="button"
                className="cb-share-icon-btn"
                onClick={onShareBook}
                aria-label={book.isPrivate ? copy.sharePrivateBook : copy.shareBook}
                title={book.isPrivate ? copy.sharePrivateBook : copy.shareBook}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
                  <polyline points="16 6 12 2 8 6" />
                  <line x1="12" y1="2" x2="12" y2="15" />
                </svg>
              </button>
            )}
          </div>
        </div>
      </header>

      {shareFeedback && <div className="cover-share-toast">{shareFeedback}</div>}

      <div className="cover-presentation-grid cb-cover-grid">
        {/* Collectible Dark Mode 3D Hardcover (Artboard 09) */}
        <div className="cover-object-column">
          <button
            ref={bookButtonRef}
            type="button"
            className={`coffee-table-book cb-cover-hardcover${customCoverColor ? ' is-author-custom' : ''}`}
            data-finish={book.authorEdition?.finish ?? 'matte'}
            data-font-style={book.authorEdition?.fontStyle ?? 'editorial-serif'}
            style={coverVars}
            onClick={handleTriggerOpen}
            aria-label={`Open ${resolveLocalizedText(book.title, readingLanguage)}`}
          >
            <span className="cb-cover-hardcover-bar" aria-hidden="true" />
            <div className="coffee-table-pages" aria-hidden="true" />
            <div className="coffee-table-cover cb-cover-hardcover-face">
              <div className="coffee-table-spine-groove" aria-hidden="true" />

              <div className="coffee-table-top">
                <span className="cb-cover-hardcover-lang">
                  {book.primaryLanguage.toUpperCase()}
                </span>
                <span className="coffee-table-period">{book.period}</span>
              </div>

              <div className="coffee-table-artwork-wrap cb-cover-hardcover-art">
                <CoverArtwork
                  motif={book.visual.motif}
                  accent={langAccent}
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
          </button>
        </div>

        {/* Clean Dark Studio Editorial Colophon */}
        <section className="cover-colophon cb-cover-colophon" aria-label="Publication introduction">
          <p className="cb-cover-eyebrow">
            <span className="cb-cover-eyebrow-pill">
              {isPt ? 'PUBLICAÇÃO EDITORIAL' : 'PROJECT PUBLICATION'}
            </span>
            <span>
              {book.owner.toUpperCase()} / {book.repo.toUpperCase()}
            </span>
          </p>
          <h2 className="colophon-title cb-cover-title">
            {resolveLocalizedText(book.title, readingLanguage)}
          </h2>
          <p className="colophon-subtitle cb-cover-subtitle">
            {resolveLocalizedText(book.subtitle, readingLanguage)}
          </p>

          <p className="colophon-description cb-cover-desc">
            {resolveLocalizedText(book.description, readingLanguage)}
          </p>

          {book.authorEdition && (
            <div className="author-verified-banner cb-cover-author-banner">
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

          <dl className="ds-stat-strip cb-cover-stats">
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

          {onChangeReadingLanguage && (
            <div className="cb-cover-edition-bar" role="group" aria-label={isPt ? 'Idioma da edição' : 'Edition language'}>
              <span className="cb-cover-edition-label">
                {isPt ? 'Idioma de leitura:' : 'Reading edition:'}
              </span>
              <div className="cb-cover-edition-pills">
                <button
                  type="button"
                  className={`cb-cover-edition-pill ${readingLanguage === 'pt-BR' ? 'is-active' : ''}`}
                  aria-pressed={readingLanguage === 'pt-BR'}
                  onClick={() => onChangeReadingLanguage('pt-BR')}
                >
                  Português (PT-BR)
                </button>
                <button
                  type="button"
                  className={`cb-cover-edition-pill ${readingLanguage === 'en' ? 'is-active' : ''}`}
                  aria-pressed={readingLanguage === 'en'}
                  onClick={() => onChangeReadingLanguage('en')}
                >
                  English (EN)
                </button>
              </div>
            </div>
          )}

          <div className="colophon-actions">
            <button type="button" className="cb-nav-cta cb-cover-open-btn" onClick={handleTriggerOpen}>
              {copy.openBook} →
            </button>
            {!book.isRedactedShare && (
              <button
                type="button"
                className="cb-nav-btn cb-cover-sec-btn"
                disabled={isRefreshingLive}
                onClick={() => void onRefreshFromGitHub()}
              >
                {isRefreshingLive ? (
                  <CodebooksLogo
                    size="sm"
                    variant="dark"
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
                className="cb-nav-btn cb-cover-sec-btn"
                onClick={() => setShowAuthorStudio(true)}
              >
                {isPt ? 'Personalizar Capa (.storybook.json)' : 'Customize Cover (.storybook.json)'}
              </button>
            )}
          </div>

          {!book.isRedactedShare && canCustomizeAuthorEdition && !book.authorEdition && (
            <div className="cb-author-callout">
              <div>
                <p className="cb-author-callout-kicker">
                  ★ {isPt ? 'VOCÊ É AUTOR DESTE REPOSITÓRIO' : 'YOU ARE AN AUTHOR OF THIS REPOSITORY'}
                </p>
                <p className="cb-author-callout-text">
                  {isPt
                    ? 'Personalize a capa, assine com o selo Validado pelo Autor (.storybook.json) e adicione o badge oficial ao seu README.'
                    : 'Customize the cover, sign with the Verified Author seal (.storybook.json), and embed the official badge in your README.'}
                </p>
              </div>
              <div className="cb-author-callout-actions">
                <button
                  type="button"
                  className="cb-nav-cta"
                  onClick={() => setShowAuthorStudio(true)}
                >
                  {isPt ? 'Personalizar & Assinar Capa →' : 'Customize & Sign Cover →'}
                </button>
                <button
                  type="button"
                  className="cb-nav-btn"
                  onClick={onShareBook}
                >
                  {isPt ? 'Compartilhar Livro' : 'Share Book'}
                </button>
              </div>
            </div>
          )}

          {!isAuthenticated && oauthConfigured && !book.isRedactedShare && (
            <p className="cb-cover-contrib-hint">
              {isPt ? (
                <>
                  Contribuiu para este projeto?{' '}
                  <a href="/api/auth/github/start" className="cb-cover-dossier-link">
                    Entre com GitHub para ver suas contribuições nesta e em outras histórias →
                  </a>
                </>
              ) : (
                <>
                  Contributed to this repository?{' '}
                  <a href="/api/auth/github/start" className="cb-cover-dossier-link">
                    Sign in with GitHub to see your contributions across stories →
                  </a>
                </>
              )}
            </p>
          )}

          <p className="colophon-quiet-hint cb-cover-quiet-hint">
            {book.editorialEngine?.mode === 'llm_editorial' && (
              <>
                <span className="cb-llm-badge">
                  ✦ {isPt ? 'Edição Narrativa' : 'Narrative Edition'}
                </span>{' '}
                ·{' '}
              </>
            )}
            {provenanceText} ·{' '}
            <button
              type="button"
              className="cb-cover-dossier-link"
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
