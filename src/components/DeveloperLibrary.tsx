import { useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import {
  LIBRARY_THEMES,
  type LibraryThemeId,
} from '../types/libraryTheme';
import {
  resolveLocalizedText,
  type LibraryBookSummary,
} from '../types/storybook';
import { uiCopy, type ReadingLanguage } from '../lib/i18n';
import type { AnalyzeErrorResult, AuthUserProfile } from '../lib/storybookApi';
import { CoverArtwork } from './CoverArtwork';
import { LanguageToggle } from './LanguageToggle';

type SortMode = 'recent' | 'chronological' | 'category' | 'custom';
type CommandMode = 'repo' | 'profile';

const SHELF_ORDER_STORAGE_KEY = 'storybook:shelf-order:v1';
const SHELF_SORT_STORAGE_KEY = 'storybook:shelf-sort:v1';
const RECOMMENDED_STORAGE_KEY = 'storybook:recommended-ids:v1';

function readStoredSortMode(): SortMode {
  try {
    const raw = window.localStorage.getItem(SHELF_SORT_STORAGE_KEY);
    if (raw === 'recent' || raw === 'chronological' || raw === 'category' || raw === 'custom') {
      return raw;
    }
  } catch {
    // Ignore storage errors
  }
  return 'recent';
}

function readStoredStringArray(key: string): string[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeStoredStringArray(key: string, values: string[]): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(values));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

interface DeveloperLibraryProps {
  books: LibraryBookSummary[];
  libraryTheme: LibraryThemeId;
  readingLanguage?: ReadingLanguage;
  isAnalyzing: boolean;
  analyzeFailure: AnalyzeErrorResult | null;
  shareFeedback: string | null;
  authUser: AuthUserProfile | null;
  oauthConfigured: boolean;
  authChecked?: boolean;
  onRecheckAuth?: () => Promise<void>;
  viewingProfile: AuthUserProfile | null;
  shelfSource: 'local' | 'my-github' | 'public-profile';
  onChangeTheme: (theme: LibraryThemeId) => void;
  onChangeReadingLanguage?: (lang: ReadingLanguage) => void;
  onSelectBook: (book: LibraryBookSummary) => void;
  onAnalyzeRepo: (url: string, useIllustrativeFallback?: boolean) => Promise<void>;
  onShareLibrary: () => void;
  onLoadMyGitHubShelf: () => Promise<void>;
  onExploreProfileShelf: (username: string) => Promise<void>;
  onResetToDefaultLibrary: () => void;
  onLogout: () => Promise<void>;
}

function provenanceLabel(provenance: LibraryBookSummary['provenance']): string {
  if (provenance === 'live_github') return 'Verified Live GitHub';
  if (provenance === 'cached_github') return 'Cached GitHub Analysis';
  return 'Illustrative Demo';
}

function chunkIntoBays(books: LibraryBookSummary[], perBay = 9): LibraryBookSummary[][] {
  if (books.length === 0) return [[]];
  const bays: LibraryBookSummary[][] = [];
  for (let i = 0; i < books.length; i += perBay) {
    bays.push(books.slice(i, i + perBay));
  }
  // Ensure at least 2 architectural bays when there is space so the reading room feels authentic
  if (bays.length === 1 && bays[0].length >= 6) {
    bays.push([]);
  }
  return bays;
}

export function DeveloperLibrary({
  books,
  libraryTheme,
  readingLanguage = 'en',
  isAnalyzing,
  analyzeFailure,
  shareFeedback,
  authUser,
  oauthConfigured,
  authChecked = true,
  onRecheckAuth,
  viewingProfile,
  shelfSource,
  onChangeTheme,
  onChangeReadingLanguage,
  onSelectBook,
  onAnalyzeRepo,
  onShareLibrary,
  onLoadMyGitHubShelf,
  onExploreProfileShelf,
  onResetToDefaultLibrary,
  onLogout,
}: DeveloperLibraryProps) {
  const [sortMode, setSortModeState] = useState<SortMode>(() =>
    typeof window !== 'undefined' ? readStoredSortMode() : 'recent'
  );
  const setSortMode = (next: SortMode) => {
    setSortModeState(next);
    try {
      window.localStorage.setItem(SHELF_SORT_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  };
  const [customOrder, setCustomOrder] = useState<string[]>(() =>
    typeof window !== 'undefined' ? readStoredStringArray(SHELF_ORDER_STORAGE_KEY) : []
  );
  const [recommendedIds, setRecommendedIds] = useState<string[]>(() =>
    typeof window !== 'undefined' ? readStoredStringArray(RECOMMENDED_STORAGE_KEY) : []
  );
  const [commandMode, setCommandMode] = useState<CommandMode>('repo');
  const [commandInput, setCommandInput] = useState('');
  const [hideForks, setHideForks] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [showThemeSettings, setShowThemeSettings] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const commandInputRef = useRef<HTMLInputElement | null>(null);
  const isPt = readingLanguage === 'pt-BR';

  const hasAnyForks = useMemo(() => books.some((b) => Boolean(b.isFork)), [books]);

  const sortedBooks = useMemo(() => {
    const copy = hideForks ? books.filter((b) => !b.isFork) : [...books];
    if (sortMode === 'custom' && customOrder.length > 0) {
      const rank = new Map(customOrder.map((id, idx) => [id, idx]));
      copy.sort((a, b) => {
        const ra = rank.get(a.id) ?? Number.MAX_SAFE_INTEGER;
        const rb = rank.get(b.id) ?? Number.MAX_SAFE_INTEGER;
        if (ra !== rb) return ra - rb;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
    } else if (sortMode === 'chronological') {
      copy.sort((a, b) => a.period.localeCompare(b.period));
    } else if (sortMode === 'category') {
      copy.sort((a, b) => a.visual.category.localeCompare(b.visual.category));
    } else {
      copy.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    }
    return copy;
  }, [books, sortMode, customOrder, hideForks]);

  const recommendedSet = useMemo(() => new Set(recommendedIds), [recommendedIds]);
  const recommendedBooks = useMemo(
    () => sortedBooks.filter((b) => recommendedSet.has(b.id)),
    [sortedBooks, recommendedSet]
  );

  const moveBookOnShelf = (bookId: string, delta: -1 | 1) => {
    const ids = sortedBooks.map((b) => b.id);
    const idx = ids.indexOf(bookId);
    const targetIdx = idx + delta;
    if (idx < 0 || targetIdx < 0 || targetIdx >= ids.length) return;
    [ids[idx], ids[targetIdx]] = [ids[targetIdx], ids[idx]];
    setHoveredId(bookId);
    setCustomOrder(ids);
    setSortMode('custom');
    writeStoredStringArray(SHELF_ORDER_STORAGE_KEY, ids);
  };

  const toggleRecommended = (bookId: string) => {
    setRecommendedIds((prev) => {
      const next = prev.includes(bookId)
        ? prev.filter((id) => id !== bookId)
        : [...prev, bookId];
      writeStoredStringArray(RECOMMENDED_STORAGE_KEY, next);
      return next;
    });
  };

  const activePreview =
    sortedBooks.find((b) => b.id === hoveredId) ?? sortedBooks[0] ?? null;

  const shelfBays = useMemo(() => chunkIntoBays(sortedBooks, 9), [sortedBooks]);

  const handleUnifiedSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const raw = commandInput.trim();
    if (!raw || isAnalyzing) return;

    const looksLikeProfile =
      commandMode === 'profile' || (raw.startsWith('@') && !raw.includes('/'));

    if (looksLikeProfile) {
      const cleaned = raw.replace(/^@/, '').replace(/^https?:\/\/github\.com\//i, '').split('/')[0];
      if (!cleaned) return;
      await onExploreProfileShelf(cleaned);
      return;
    }

    await onAnalyzeRepo(raw);
  };

  return (
    <div className="study-library-screen" data-library-theme={libraryTheme}>
      {/* Concept 01 — The Green Reading Room Top Bar */}
      <header className="study-top-bar">
        <div className="study-brand">
          <h1 className="study-brand-title">
            Codebooks{' '}
            <span className="study-brand-sep" aria-hidden="true">
              —
            </span>{' '}
            <span className="study-brand-edition">
              {isPt ? 'A Biblioteca do Desenvolvedor' : 'The Developer Library'}
            </span>
          </h1>
          <p className="study-brand-sub">
            {isPt ? 'Uma trajetória em repositórios.' : 'A lifetime in repositories.'}
            {viewingProfile ? (
              <span className="study-context-pill">
                @{viewingProfile.login} · {isPt ? 'Estante Pública' : 'Public Shelf'}
              </span>
            ) : authUser ? (
              <span className="study-context-pill study-context-personal">
                @{authUser.login} · {books.length}{' '}
                {isPt
                  ? books.length === 1
                    ? 'livro'
                    : 'livros'
                  : books.length === 1
                    ? 'book'
                    : 'books'}
              </span>
            ) : null}
          </p>
        </div>

        <nav className="study-top-nav" aria-label="Library controls">
          <button
            type="button"
            className={`study-pill-btn ${shelfSource === 'local' ? 'is-active' : ''}`}
            onClick={onResetToDefaultLibrary}
          >
            {isPt ? 'A Estante' : 'The Shelf'}
          </button>

          <button
            type="button"
            className="study-pill-btn"
            onClick={() => setShowThemeSettings((v) => !v)}
            aria-expanded={showThemeSettings}
          >
            {isPt ? 'Tema: Estúdio' : 'Theme: Study'}
          </button>

          <button type="button" className="study-pill-btn" onClick={onShareLibrary}>
            {uiCopy(readingLanguage).shareLibrary}
          </button>

          {onChangeReadingLanguage && (
            <LanguageToggle
              value={readingLanguage}
              onChange={onChangeReadingLanguage}
              variant="study"
            />
          )}

          {authUser ? (
            <>
              <button
                type="button"
                className={`study-pill-btn ${shelfSource === 'my-github' ? 'is-active' : ''}`}
                onClick={() => void onLoadMyGitHubShelf()}
                disabled={isAnalyzing}
              >
                {uiCopy(readingLanguage).shelfMyGithub}
              </button>
              <button
                type="button"
                className="study-pill-btn"
                onClick={() => void onLogout()}
              >
                {uiCopy(readingLanguage).signOut}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="study-cta-pill"
              onClick={() => {
                setShowLoginModal(true);
                if (!oauthConfigured) {
                  void onRecheckAuth?.();
                }
              }}
            >
              {uiCopy(readingLanguage).signInGithub}
            </button>
          )}

          {showThemeSettings && (
            <div
              className="library-theme-popover study-theme-popover"
              role="dialog"
              aria-label="Library Theme Settings"
            >
              <div className="theme-popover-title">Library Presentation Theme</div>
              <p className="theme-popover-note">
                Changes only the library atmosphere. Book covers and contents stay consistent.
              </p>
              <div className="theme-option-list">
                {LIBRARY_THEMES.map((theme) => (
                  <button
                    key={theme.id}
                    type="button"
                    className="theme-option-btn"
                    aria-pressed={libraryTheme === theme.id}
                    disabled={!theme.implemented}
                    onClick={() => {
                      if (theme.implemented) {
                        onChangeTheme(theme.id);
                        setShowThemeSettings(false);
                      }
                    }}
                  >
                    <span className="theme-option-name">
                      {theme.name}
                      {!theme.implemented && <em className="theme-soon-tag"> · Coming soon</em>}
                    </span>
                    <span className="theme-option-desc">{theme.description}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </nav>
      </header>

      {/* Unified Command Bar (Repo URL | @Profile + Sort) */}
      <section className="study-command-bar" aria-label="Add repository or explore public profile">
        <form className="study-command-shell" onSubmit={handleUnifiedSubmit}>
          <div className="study-mode-switch" role="group" aria-label="Input mode">
            <button
              type="button"
              className={`study-mode-btn ${commandMode === 'repo' ? 'is-active' : ''}`}
              aria-pressed={commandMode === 'repo'}
              onClick={() => setCommandMode('repo')}
            >
              Repo URL
            </button>
            <button
              type="button"
              className={`study-mode-btn ${commandMode === 'profile' ? 'is-active' : ''}`}
              aria-pressed={commandMode === 'profile'}
              onClick={() => setCommandMode('profile')}
            >
              @Profile
            </button>
          </div>

          <input
            ref={commandInputRef}
            type="text"
            className="study-command-input"
            value={commandInput}
            onChange={(e) => setCommandInput(e.target.value)}
            placeholder={
              commandMode === 'repo'
                ? 'https://github.com/reactjs/rfcs or paste any repository...'
                : 'Enter any GitHub @username to browse their public shelf...'
            }
            aria-label={
              commandMode === 'repo'
                ? 'GitHub repository URL'
                : 'GitHub username to explore public shelf'
            }
            disabled={isAnalyzing}
          />

          <button
            type="submit"
            className="study-command-submit"
            disabled={isAnalyzing || !commandInput.trim()}
          >
            {isAnalyzing
              ? isPt
                ? 'Analisando…'
                : 'Analyzing…'
              : commandMode === 'repo'
                ? isPt
                  ? 'Criar Livro'
                  : 'Create Book'
                : isPt
                  ? 'Ver Estante'
                  : 'View Shelf'}
          </button>
        </form>

        <div className="study-sort-group" role="group" aria-label="Sort bookshelf">
          <span className="study-sort-label">{isPt ? 'ORDENAR:' : 'SORT:'}</span>
          {(
            [
              ['recent', isPt ? 'Recentes' : 'Recent'],
              ['chronological', isPt ? 'Cronológico' : 'Chronological'],
              ['category', isPt ? 'Categoria' : 'Category'],
              ['custom', isPt ? 'Minha Ordem' : 'Custom'],
            ] as Array<[SortMode, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`study-sort-btn ${sortMode === id ? 'is-active' : ''}`}
              aria-pressed={sortMode === id}
              onClick={() => setSortMode(id)}
            >
              {label}
            </button>
          ))}
          {hasAnyForks && (
            <button
              type="button"
              className={`study-sort-btn ${hideForks ? 'is-active' : ''}`}
              aria-pressed={hideForks}
              onClick={() => setHideForks((v) => !v)}
              title={
                isPt
                  ? 'Ocultar repositórios forkados da sua estante'
                  : 'Hide forked repositories from your shelf'
              }
            >
              {hideForks
                ? isPt
                  ? 'Forks Ocultos'
                  : 'Forks Hidden'
                : isPt
                  ? 'Ocultar Forks'
                  : 'Hide Forks'}
            </button>
          )}
        </div>
      </section>

      {shareFeedback && <div className="study-toast">{shareFeedback}</div>}

      {analyzeFailure && (
        <div className="study-error-wrap">
          <div className="library-error-banner" role="alert">
            <span>{analyzeFailure.error}</span>
            {analyzeFailure.hasIllustrativeFallback &&
              analyzeFailure.owner &&
              analyzeFailure.repo && (
                <button
                  type="button"
                  className="library-fallback-btn"
                  onClick={() =>
                    void onAnalyzeRepo(`${analyzeFailure.owner}/${analyzeFailure.repo}`, true)
                  }
                >
                  Open Curated Illustrative Demo Instead
                </button>
              )}
          </div>
        </div>
      )}

      {/* Forest-Green Architectural Bookcase with Brass Under-Shelf Lighting & Walnut Ledges */}
      <main className="study-bookcase" aria-label="Project books shelf">
        {shelfBays.map((bayBooks, bayIdx) => {
          const isLastBay = bayIdx === shelfBays.length - 1;
          return (
            <section key={bayIdx} className="study-shelf-bay" aria-label={`Bookshelf row ${bayIdx + 1}`}>
              <div className="study-brass-light" aria-hidden="true" />
              {bayIdx === 0 && (
                <div className="study-shelf-plaque">
                  <span className="study-shelf-plaque-label">
                    {isPt
                      ? 'PRATELEIRA I · MEUS REPOSITÓRIOS & BIBLIOTECA'
                      : 'SHELF I · MY REPOSITORIES & COLLECTION'}
                  </span>
                  <span className="study-shelf-plaque-count">
                    {sortedBooks.length}{' '}
                    {isPt
                      ? sortedBooks.length === 1
                        ? 'volume'
                        : 'volumes'
                      : sortedBooks.length === 1
                        ? 'volume'
                        : 'volumes'}
                  </span>
                </div>
              )}

              <div className="study-bay-books">
                {bayBooks.map((book) => {
                  const isSelected = activePreview?.id === book.id;
                  const spineHeight = Math.max(236, Math.min(308, book.visual.spineHeight - 18));
                  const spineWidth = Math.max(54, Math.min(72, book.visual.spineWidth + 10));
                  const spineStyle = {
                    '--spine-bg': book.visual.spineColor,
                    '--spine-text': book.visual.textColor,
                    '--spine-accent': book.visual.coverAccent,
                    height: `${spineHeight}px`,
                    width: `${spineWidth}px`,
                  } as CSSProperties;

                  return (
                    <button
                      key={book.id}
                      type="button"
                      className={`study-book-spine${isSelected ? ' is-selected' : ''}${book.hasAuthorEdition ? ' is-author-edition' : ''}`}
                      style={spineStyle}
                      onMouseEnter={() => setHoveredId(book.id)}
                      onFocus={() => setHoveredId(book.id)}
                      onClick={() => onSelectBook(book)}
                      aria-label={`Open ${resolveLocalizedText(book.title, readingLanguage)} (${book.owner}/${book.repo})`}
                    >
                      {book.hasAuthorEdition ? (
                        <span
                          className="study-spine-author-badge"
                          title={isPt ? 'Edição Oficial do Autor (.storybook.json)' : 'Official Author Edition (.storybook.json)'}
                        >
                          {isPt ? 'AUTOR' : 'AUTHOR'}
                        </span>
                      ) : book.isPrivate ? (
                        <span className="study-spine-priv" title="Private repository">
                          PRIV
                        </span>
                      ) : book.isFork ? (
                        <span className="study-spine-priv" title={isPt ? 'Repositório Fork' : 'Forked repository'}>
                          FORK
                        </span>
                      ) : (
                        <span className="study-spine-band" aria-hidden="true" />
                      )}
                      <span className="study-spine-title">
                        {resolveLocalizedText(book.title, readingLanguage)}
                      </span>
                      <span className="study-spine-owner">{book.owner}</span>
                    </button>
                  );
                })}

                {isLastBay && (
                  <button
                    type="button"
                    className="study-empty-slot"
                    onClick={() => commandInputRef.current?.focus()}
                  >
                    <span className="study-empty-title">
                      {isPt ? 'Espaço para o seu próximo repositório' : 'Space for your next repository'}
                    </span>
                    <span className="study-empty-sub">
                      {isPt
                        ? 'Cole qualquer URL do GitHub acima ou entre para preencher sua estante'
                        : 'Paste any GitHub URL above or sign in to fill your shelf'}
                    </span>
                  </button>
                )}
              </div>

              <div className="study-walnut-ledge" aria-hidden="true" />
            </section>
          );
        })}

        {/* Prateleira II — Leituras Recomendadas */}
        <section
          className="study-shelf-bay study-shelf-recommended"
          aria-label={isPt ? 'Prateleira de Leituras Recomendadas' : 'Recommended Reading Shelf'}
        >
          <div className="study-brass-light" aria-hidden="true" />
          <div className="study-shelf-plaque">
            <span className="study-shelf-plaque-label">
              {isPt
                ? 'PRATELEIRA II · LEITURAS RECOMENDADAS'
                : 'SHELF II · RECOMMENDED READING'}
            </span>
            <span className="study-shelf-plaque-count">
              {recommendedBooks.length}{' '}
              {isPt
                ? recommendedBooks.length === 1
                  ? 'recomendado'
                  : 'recomendados'
                : 'pinned'}
            </span>
          </div>

          <div className="study-bay-books study-bay-recommended">
            {recommendedBooks.length > 0 ? (
              recommendedBooks.map((book) => {
                const isSelected = activePreview?.id === book.id;
                const spineStyle = {
                  '--spine-bg': book.visual.spineColor,
                  '--spine-text': book.visual.textColor,
                  '--spine-accent': book.visual.coverAccent,
                  height: `${Math.max(220, Math.min(284, book.visual.spineHeight - 24))}px`,
                  width: `${Math.max(54, Math.min(68, book.visual.spineWidth + 8))}px`,
                } as CSSProperties;

                return (
                  <button
                    key={`rec-${book.id}`}
                    type="button"
                    className={`study-book-spine${isSelected ? ' is-selected' : ''}${book.hasAuthorEdition ? ' is-author-edition' : ''}`}
                    style={spineStyle}
                    onMouseEnter={() => setHoveredId(book.id)}
                    onFocus={() => setHoveredId(book.id)}
                    onClick={() => onSelectBook(book)}
                    aria-label={`Open recommended ${resolveLocalizedText(book.title, readingLanguage)}`}
                  >
                    {book.hasAuthorEdition ? (
                      <span className="study-spine-author-badge">
                        {isPt ? 'AUTOR' : 'AUTHOR'}
                      </span>
                    ) : (
                      <span className="study-spine-star" aria-hidden="true">
                        ★
                      </span>
                    )}
                    <span className="study-spine-title">
                      {resolveLocalizedText(book.title, readingLanguage)}
                    </span>
                    <span className="study-spine-owner">{book.owner}</span>
                  </button>
                );
              })
            ) : (
              <div className="study-recommended-empty">
                <span className="study-empty-title">
                  {isPt
                    ? 'Curadoria pessoal de leituras essenciais'
                    : 'Curate your essential reading shelf'}
                </span>
                <span className="study-empty-sub">
                  {isPt
                    ? 'Selecione qualquer livro acima e clique em "★ Recomendados" no painel inferior para fixá-lo aqui.'
                    : 'Select any book above and click "★ Recommend" in the reading desk below to pin it here.'}
                </span>
              </div>
            )}
          </div>

          <div className="study-walnut-ledge" aria-hidden="true" />
        </section>
      </main>

      {/* Bottom Reading Desk Inspector Dock */}
      {activePreview && (
        <aside className="study-reading-dock" aria-label="Selected book details">
          <div className="study-dock-left">
            <button
              type="button"
              className="study-dock-cover"
              style={
                {
                  '--book-cover': activePreview.visual.coverColor,
                  '--book-spine': activePreview.visual.spineColor,
                  '--book-text': activePreview.visual.textColor,
                  '--book-accent': activePreview.visual.coverAccent,
                } as CSSProperties
              }
              onClick={() => onSelectBook(activePreview)}
              aria-label={`Inspect ${resolveLocalizedText(activePreview.title, readingLanguage)}`}
            >
              <span className="study-dock-cover-repo">
                {activePreview.owner}/{activePreview.repo}
              </span>
              <CoverArtwork
                motif={activePreview.visual.motif}
                accent={activePreview.visual.coverAccent}
                className="study-dock-cover-art"
              />
              <div className="study-dock-cover-bottom">
                <span className="study-dock-cover-title">
                  {resolveLocalizedText(activePreview.title, readingLanguage)}
                </span>
                <span className="study-dock-cover-period">{activePreview.period}</span>
              </div>
            </button>

            <div className="study-dock-meta">
              <div className="study-dock-badges">
                {activePreview.hasAuthorEdition && (
                  <span className="study-author-edition-pill">
                    ★ {isPt ? 'Edição Oficial do Autor' : 'Official Author Edition'}
                  </span>
                )}
                {activePreview.isPrivate ? (
                  <span className="provenance-pill provenance-private">
                    🔒 Private · Zero Disk Storage
                  </span>
                ) : (
                  <span className={`provenance-pill provenance-${activePreview.provenance}`}>
                    {provenanceLabel(activePreview.provenance)} · {activePreview.period}
                  </span>
                )}
                <span className="study-dock-lang">{activePreview.primaryLanguage}</span>
              </div>

              <h2 className="study-dock-title">
                {resolveLocalizedText(activePreview.title, readingLanguage)}
              </h2>
              <p className="study-dock-desc">
                {resolveLocalizedText(activePreview.description, readingLanguage)}
              </p>
              <p className="study-dock-rel">
                {resolveLocalizedText(activePreview.userRelationship, readingLanguage)}
                {activePreview.userContributionsLabel
                  ? ` · ${activePreview.userContributionsLabel}`
                  : ''}
              </p>
            </div>
          </div>

          <div className="study-dock-actions">
            <button
              type="button"
              className="study-cta-pill study-dock-primary"
              onClick={() => onSelectBook(activePreview)}
            >
              {activePreview.isPrivate
                ? isPt
                  ? 'Autorizar & Abrir →'
                  : 'Authorize & Open →'
                : isPt
                  ? 'Ver Publicação →'
                  : 'Inspect Publication →'}
            </button>
            <div className="study-dock-shelf-tools">
              <button
                type="button"
                className={`study-pill-btn study-dock-tool-btn ${recommendedSet.has(activePreview.id) ? 'is-active' : ''}`}
                onClick={() => toggleRecommended(activePreview.id)}
                title={isPt ? 'Fixar ou remover das Leituras Recomendadas' : 'Pin or unpin from Recommended Reading'}
              >
                {recommendedSet.has(activePreview.id)
                  ? isPt
                    ? '★ Recomendado'
                    : '★ Pinned'
                  : isPt
                    ? '+ Recomendados'
                    : '+ Recommend'}
              </button>
              <button
                type="button"
                className="study-pill-btn study-dock-move-btn"
                onClick={() => moveBookOnShelf(activePreview.id, -1)}
                aria-label={isPt ? 'Mover livro para a esquerda' : 'Move book left on shelf'}
                title={isPt ? 'Mover para a esquerda' : 'Move left'}
              >
                ◀
              </button>
              <button
                type="button"
                className="study-pill-btn study-dock-move-btn"
                onClick={() => moveBookOnShelf(activePreview.id, 1)}
                aria-label={isPt ? 'Mover livro para a direita' : 'Move book right on shelf'}
                title={isPt ? 'Mover para a direita' : 'Move right'}
              >
                ▶
              </button>
            </div>
            <button
              type="button"
              className="study-pill-btn study-dock-secondary"
              onClick={onShareLibrary}
            >
              {isPt ? 'Compartilhar Estante' : 'Share Shelf'}
            </button>
          </div>
        </aside>
      )}

      {/* GitHub Login & Privacy Architecture Modal */}
      {showLoginModal && (
        <div
          className="editorial-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Sign in with GitHub"
        >
          <div className="editorial-modal-card">
            <p className="editorial-modal-eyebrow">GITHUB AUTHENTICATION &amp; PRIVACY</p>
            <h2 className="editorial-modal-title">Your Personal Repository Bookshelf</h2>
            <p className="editorial-modal-body">
              Sign in with GitHub to preview your public and private repositories as a physical
              bookshelf. Your OAuth token lives strictly in server RAM for your session.
            </p>
            <ul className="editorial-modal-list">
              <li>
                <strong>Zero Disk Storage for Private Repos:</strong> Private repositories are never
                analyzed automatically and never written to disk or cache.
              </li>
              <li>
                <strong>Explicit Consent Per Book:</strong> You confirm before any private
                repository is transformed into an in-memory book.
              </li>
              <li>
                <strong>Safe Redacted Sharing:</strong> Optional share links disable all repository,
                PR, issue, and commit URLs while keeping only public contributor profile links.
              </li>
            </ul>

            {authChecked && !oauthConfigured && (
              <p className="editorial-modal-warning">
                {isPt ? (
                  <>
                    OAuth do servidor ainda não está configurado. Adicione{' '}
                    <code>GITHUB_OAUTH_CLIENT_ID</code> e <code>GITHUB_OAUTH_CLIENT_SECRET</code> nas
                    variáveis de ambiente (callback:{' '}
                    <code>
                      {typeof window !== 'undefined' ? window.location.origin : ''}/api/auth/github/callback
                    </code>
                    ), ou use <strong>@Profile</strong> acima para explorar qualquer estante pública.
                  </>
                ) : (
                  <>
                    Server OAuth is not configured yet. Add{' '}
                    <code>GITHUB_OAUTH_CLIENT_ID</code> and <code>GITHUB_OAUTH_CLIENT_SECRET</code> to
                    your server environment (callback:{' '}
                    <code>
                      {typeof window !== 'undefined' ? window.location.origin : ''}/api/auth/github/callback
                    </code>
                    ), or switch to <strong>@Profile</strong> above to explore any public GitHub shelf
                    without signing in.
                  </>
                )}
              </p>
            )}

            <div className="editorial-modal-actions">
              <a
                href="/api/auth/github/start"
                className={`ds-btn ds-btn-primary ${authChecked && !oauthConfigured ? 'is-disabled-link' : ''}`}
                aria-disabled={authChecked && !oauthConfigured}
                onClick={(e) => {
                  if (authChecked && !oauthConfigured) e.preventDefault();
                }}
              >
                {isPt ? 'Continuar com GitHub OAuth →' : 'Continue with GitHub OAuth →'}
              </a>
              <button
                type="button"
                className="ds-btn ds-btn-secondary"
                onClick={() => setShowLoginModal(false)}
              >
                {isPt ? 'Cancelar' : 'Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
