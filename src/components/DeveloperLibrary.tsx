import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import type { LibraryThemeId } from '../types/libraryTheme';
import {
  resolveLocalizedText,
  type LibraryBookSummary,
} from '../types/storybook';
import { type ReadingLanguage } from '../lib/i18n';
import {
  fetchCollectionDetail,
  fetchCollections,
  fetchMostReadBooks,
  fetchTrendingRepos,
  type AnalyzeErrorResult,
  type AuthUserProfile,
  type GitHubCollectionDetail,
  type GitHubCollectionSummary,
  type MostReadBookItem,
  type TrendingRepoItem,
} from '../lib/storybookApi';
import type { BookOriginRect } from './BookOpenCloseStage';
import { CodebooksLogo } from './CodebooksLogo';
import { CoverArtwork } from './CoverArtwork';
import { SiteFooter } from './SiteFooter';
import { SiteOverflowMenu } from './SiteOverflowMenu';
import { StripeSpineShelf } from './StripeSpineShelf';
import { getStackBinding } from '../lib/bookBinding';

type SortMode = 'recent' | 'chronological' | 'category' | 'custom';
type CommandMode = 'repo' | 'profile';

const SHELF_ORDER_STORAGE_KEY = 'storybook:shelf-order:v1';
const SHELF_SORT_STORAGE_KEY = 'storybook:shelf-sort:v1';
const RECOMMENDED_STORAGE_KEY = 'storybook:recommended-ids:v1';

const LANGUAGE_COLORS: Record<string, string> = {
  typescript: '#3B82F6',
  javascript: '#F59E0B',
  python: '#60A5FA',
  rust: '#F97316',
  ruby: '#E11D48',
  go: '#06B6D4',
  java: '#EF4444',
  kotlin: '#A855F7',
  swift: '#FB923C',
  'c++': '#8B5CF6',
  c: '#94A3B8',
  'c#': '#22C55E',
  php: '#818CF8',
  shell: '#10B981',
  markdown: '#60A5FA',
};

function getLanguageColor(language?: string | null, fallback?: string): string {
  const key = (language ?? '').trim().toLowerCase();
  if (key && LANGUAGE_COLORS[key]) {
    return LANGUAGE_COLORS[key];
  }
  return fallback || '#60A5FA';
}

function formatStarCount(stars: number): string {
  if (stars >= 1000) {
    return `${(stars / 1000).toFixed(stars >= 10000 ? 0 : 1)}k`;
  }
  return String(stars);
}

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

export interface AnalyzePreviewHint {
  language?: string;
  stars?: number;
  title?: string;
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
  activeCollectionSlug?: string | null;
  onSelectCollectionSlug?: (slug: string | null) => void;
  onOpenCollections?: (slug?: string | null) => void;
  onChangeTheme: (theme: LibraryThemeId) => void;
  onChangeReadingLanguage?: (lang: ReadingLanguage) => void;
  onSelectBook: (book: LibraryBookSummary, originRect?: BookOriginRect | null) => void;
  onAnalyzeRepo: (
    url: string,
    useIllustrativeFallback?: boolean,
    previewHint?: AnalyzePreviewHint
  ) => Promise<void>;
  onShareLibrary: () => void;
  onLoadMyGitHubShelf: () => Promise<void>;
  onExploreProfileShelf: (username: string) => Promise<void>;
  onResetToDefaultLibrary: () => void;
  onLogout: () => Promise<void>;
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
  activeCollectionSlug = null,
  onSelectCollectionSlug,
  onOpenCollections,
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
  const [customOrder] = useState<string[]>(() =>
    typeof window !== 'undefined' ? readStoredStringArray(SHELF_ORDER_STORAGE_KEY) : []
  );
  const [recommendedIds] = useState<string[]>(() =>
    typeof window !== 'undefined' ? readStoredStringArray(RECOMMENDED_STORAGE_KEY) : []
  );
  const [commandMode, setCommandMode] = useState<CommandMode>('repo');
  const [commandInput, setCommandInput] = useState('');
  const [hideForks, setHideForks] = useState(false);
  const [shelfDisplayMode, setShelfDisplayMode] = useState<'spines' | 'grid'>('spines');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [trendingRepos, setTrendingRepos] = useState<TrendingRepoItem[]>([]);
  const [trendingFilter, setTrendingFilter] = useState<'all' | 'published'>('all');
  const [showAllTrending, setShowAllTrending] = useState(false);
  const [collections, setCollections] = useState<GitHubCollectionSummary[]>([]);
  const [activeCollection, setActiveCollection] = useState<GitHubCollectionDetail | null>(null);
  const [mostReadBooks, setMostReadBooks] = useState<MostReadBookItem[]>([]);
  const [isLiveMostRead, setIsLiveMostRead] = useState(false);
  const commandInputRef = useRef<HTMLInputElement | null>(null);
  const isPt = readingLanguage === 'pt-BR';

  useEffect(() => {
    let cancelled = false;
    void fetchTrendingRepos().then((items) => {
      if (!cancelled) setTrendingRepos(items);
    });
    void fetchCollections().then((list) => {
      if (!cancelled) setCollections(list);
    });
    void fetchMostReadBooks().then((result) => {
      if (!cancelled) {
        setMostReadBooks(result.items);
        setIsLiveMostRead(result.isLiveRanking);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!activeCollectionSlug) return;
    if (activeCollection?.slug === activeCollectionSlug) return;
    let cancelled = false;
    void fetchCollectionDetail(activeCollectionSlug).then((detail) => {
      if (!cancelled && detail) {
        setActiveCollection(detail);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeCollectionSlug, activeCollection?.slug]);

  const isDedicatedShelf =
    (shelfSource === 'public-profile' && Boolean(viewingProfile)) ||
    (shelfSource === 'my-github' && Boolean(authUser));
  const shelfOwnerProfile =
    shelfSource === 'public-profile' ? viewingProfile : shelfSource === 'my-github' ? authUser : null;

  useEffect(() => {
    if (isDedicatedShelf && typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [isDedicatedShelf, shelfOwnerProfile?.login]);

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

  const booksBySlug = useMemo(() => {
    const map = new Map<string, LibraryBookSummary>();
    for (const book of books) {
      map.set(`${book.owner}/${book.repo}`.toLowerCase(), book);
    }
    return map;
  }, [books]);

  const publishedTrendingCount = useMemo(
    () => trendingRepos.filter((item) => booksBySlug.has(item.fullName.toLowerCase())).length,
    [trendingRepos, booksBySlug]
  );

  const visibleTrendingCards = useMemo(() => {
    if (trendingFilter === 'published') {
      const onlyPublished = trendingRepos.filter((item) =>
        booksBySlug.has(item.fullName.toLowerCase())
      );
      return onlyPublished.slice(0, 6);
    }
    return trendingRepos.slice(0, 6);
  }, [trendingRepos, trendingFilter, booksBySlug]);

  const activePreview =
    sortedBooks.find((b) => b.id === hoveredId) ?? sortedBooks[0] ?? null;

  const handleUnifiedSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const raw = commandInput.trim();
    if (!raw || isAnalyzing) return;

    const looksLikeProfile =
      commandMode === 'profile' || (raw.startsWith('@') && !raw.includes('/'));

    if (looksLikeProfile) {
      const cleaned = raw
        .replace(/^@/, '')
        .replace(/^https?:\/\/github\.com\//i, '')
        .split('/')[0];
      if (!cleaned) return;
      await onExploreProfileShelf(cleaned);
      return;
    }

    await onAnalyzeRepo(raw);
  };

  const handleOpenMostRead = (item: MostReadBookItem) => {
    const existing = books.find(
      (b) =>
        b.owner.toLowerCase() === item.owner.toLowerCase() &&
        b.repo.toLowerCase() === item.repo.toLowerCase()
    );
    if (existing) {
      onSelectBook(existing);
      return;
    }
    void onAnalyzeRepo(`https://github.com/${item.owner}/${item.repo}`);
  };

  return (
    <div className="cb-home-screen" data-library-theme={libraryTheme}>
      {/* Minimalist Single-Line Editorial Header (GitHub-inspired logged-in Home vs Explore) */}
      <header className="cb-topbar">
        <div className="cb-topbar-inner">
          <div className="cb-topbar-left">
            <button
              type="button"
              className="cb-topbar-brand"
              onClick={() => {
                if (authUser) {
                  void onLoadMyGitHubShelf();
                } else {
                  onResetToDefaultLibrary();
                }
              }}
              aria-label="Codebooks — The Developer Library"
            >
              <CodebooksLogo size="md" variant="dark" showDotDev />
            </button>

            <div
              className="cb-topbar-switch"
              role="tablist"
              aria-label={isPt ? 'Alternar visualização' : 'Switch view'}
            >
              {authUser && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={shelfSource === 'my-github'}
                  className={`cb-topbar-switch-btn ${shelfSource === 'my-github' ? 'is-active' : ''}`}
                  onClick={() => void onLoadMyGitHubShelf()}
                  disabled={isAnalyzing}
                >
                  {isPt ? 'Minha Estante' : 'My Shelf'}
                </button>
              )}
              <button
                type="button"
                role="tab"
                aria-selected={shelfSource === 'local'}
                className={`cb-topbar-switch-btn ${shelfSource === 'local' ? 'is-active' : ''}`}
                onClick={onResetToDefaultLibrary}
              >
                {isPt ? 'Explorar' : 'Explore'}
              </button>
              {onOpenCollections && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={false}
                  className="cb-topbar-switch-btn"
                  onClick={() => onOpenCollections(null)}
                >
                  {isPt ? 'Coleções' : 'Collections'}
                </button>
              )}
            </div>
          </div>

          <nav className="cb-topbar-nav" aria-label="Library controls">
            {authUser ? (
              <button
                type="button"
                className="cb-avatar-trigger cb-avatar-clean"
                onClick={() => void onLoadMyGitHubShelf()}
                title={`@${authUser.login}`}
              >
                {authUser.avatarUrl ? (
                  <img
                    src={authUser.avatarUrl}
                    alt={`@${authUser.login}`}
                    className="cb-avatar-img"
                  />
                ) : (
                  <span className="cb-avatar-fallback" aria-hidden="true">
                    {authUser.login.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span className="cb-avatar-handle">@{authUser.login}</span>
              </button>
            ) : (
              <button
                type="button"
                className="cb-nav-cta cb-nav-cta-clean"
                onClick={() => {
                  setShowLoginModal(true);
                  if (!oauthConfigured) {
                    void onRecheckAuth?.();
                  }
                }}
              >
                {isPt ? 'Entrar' : 'Sign in'}
              </button>
            )}

            <SiteOverflowMenu
              readingLanguage={readingLanguage}
              authUser={authUser}
              activeNav={shelfSource === 'my-github' ? 'my-shelf' : 'explore'}
              onNavigateExplore={onResetToDefaultLibrary}
              onNavigateCollections={onOpenCollections ? () => onOpenCollections(null) : undefined}
              onNavigateMyShelf={authUser ? () => void onLoadMyGitHubShelf() : undefined}
              onChangeReadingLanguage={onChangeReadingLanguage}
              onShareLibrary={authUser ? onShareLibrary : undefined}
              onLogout={authUser ? onLogout : undefined}
              onRequestSignIn={
                !authUser
                  ? () => {
                      setShowLoginModal(true);
                      if (!oauthConfigured) {
                        void onRecheckAuth?.();
                      }
                    }
                  : undefined
              }
            />
          </nav>
        </div>
      </header>

      <div className="cb-container">
        {/* Dedicated Profile / My GitHub Header (immediate top-of-page focus, zero scroll needed!) */}
        {isDedicatedShelf && shelfOwnerProfile && (
          <section className="cb-profile-banner" aria-label="Developer profile bookshelf">
            <div className="cb-profile-banner-left">
              {shelfOwnerProfile.avatarUrl && (
                <img
                  src={shelfOwnerProfile.avatarUrl}
                  alt={`@${shelfOwnerProfile.login}`}
                  className="cb-profile-avatar"
                />
              )}
              <div>
                <p className="cb-section-kicker" style={{ marginBottom: '0.25rem' }}>
                  {shelfSource === 'my-github'
                    ? isPt
                      ? 'MINHA ESTANTE PESSOAL · GITHUB'
                      : 'MY PERSONAL BOOKSHELF · GITHUB'
                    : isPt
                      ? 'ESTANTE PÚBLICA DE DESENVOLVEDOR'
                      : 'PUBLIC DEVELOPER BOOKSHELF'}
                </p>
                <h1 className="cb-profile-name">
                  {shelfOwnerProfile.name || `@${shelfOwnerProfile.login}`}
                  <span className="cb-profile-handle">@{shelfOwnerProfile.login}</span>
                </h1>
                <p className="cb-section-sub">
                  {sortedBooks.length}{' '}
                  {isPt
                    ? sortedBooks.length === 1
                      ? 'repositório pronto para leitura'
                      : 'repositórios prontos para leitura'
                    : sortedBooks.length === 1
                      ? 'repository ready to read'
                      : 'repositories ready to read'}
                </p>
              </div>
            </div>
            <div className="cb-profile-banner-actions">
              <button
                type="button"
                className="cb-share-icon-btn"
                onClick={onShareLibrary}
                aria-label={isPt ? 'Compartilhar Estante' : 'Share Shelf'}
                title={isPt ? 'Compartilhar Estante' : 'Share Shelf'}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
                  <polyline points="16 6 12 2 8 6" />
                  <line x1="12" y1="2" x2="12" y2="15" />
                </svg>
              </button>
            </div>
          </section>
        )}

        {/* Hero & Onboarding URL Command Bar — shown on main Home view */}
        {!isDedicatedShelf && (
        <section className="cb-hero cb-hero-centered" aria-label="GitHub repositories, turned into engineering books">
          <h1 className="cb-hero-title">
            {isPt ? (
              <>
                Repositórios GitHub, transformados em <em>livros de engenharia</em>.
              </>
            ) : (
              <>
                GitHub repositories, turned into <em>engineering books</em>.
              </>
            )}
          </h1>

          <p className="cb-hero-sub">
            {isPt
              ? 'Arquitetura, código e as ideias por trás de cada projeto — prontos para explorar.'
              : 'Architecture, code, and the ideas behind every project — ready to explore.'}
          </p>

          {(viewingProfile || authUser) && (
            <div className="cb-hero-context-row">
              {viewingProfile ? (
                <span className="cb-context-badge">
                  @{viewingProfile.login} · {isPt ? 'Estante Pública' : 'Public Shelf'}
                </span>
              ) : authUser ? (
                <span className="cb-context-badge">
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
            </div>
          )}

          <form className="cb-command-form" onSubmit={handleUnifiedSubmit}>
            <div className="cb-mode-switch" role="group" aria-label="Input mode">
              <button
                type="button"
                className={`cb-mode-btn ${commandMode === 'repo' ? 'is-active' : ''}`}
                aria-pressed={commandMode === 'repo'}
                onClick={() => setCommandMode('repo')}
              >
                Repo URL
              </button>
              <button
                type="button"
                className={`cb-mode-btn ${commandMode === 'profile' ? 'is-active' : ''}`}
                aria-pressed={commandMode === 'profile'}
                onClick={() => setCommandMode('profile')}
              >
                @Profile
              </button>
            </div>

            <input
              ref={commandInputRef}
              type="text"
              className="cb-command-input"
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              placeholder={
                commandMode === 'repo'
                  ? 'github.com/owner/repo'
                  : isPt
                    ? '@usuario para explorar estante pública...'
                    : '@username to browse their public shelf...'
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
              className="cb-command-submit"
              disabled={isAnalyzing || !commandInput.trim()}
            >
              {isAnalyzing
                ? isPt
                  ? 'Gerando…'
                  : 'Generating…'
                : commandMode === 'repo'
                  ? isPt
                    ? 'Gerar Livro →'
                    : 'Generate Book →'
                  : isPt
                    ? 'Ver Estante →'
                    : 'View Shelf →'}
            </button>
          </form>

          <div className="cb-hero-quick-picks" aria-label={isPt ? 'Exemplos rápidos' : 'Quick examples'}>
            <span className="cb-quick-label">{isPt ? 'Experimente:' : 'Try:'}</span>
            {['kalil0321/reverse-api-engineer', 'microsoft/vscode', 'basecamp/fizzy'].map((slug) => (
              <button
                key={slug}
                type="button"
                className="cb-quick-pill"
                disabled={isAnalyzing}
                onClick={() => void onAnalyzeRepo(`https://github.com/${slug}`)}
              >
                {slug}
              </button>
            ))}
          </div>

          {shareFeedback && <div className="cb-toast">{shareFeedback}</div>}

          {analyzeFailure && (
            <div className="cb-error-banner" role="alert">
              <span>{analyzeFailure.error}</span>
              {analyzeFailure.hasIllustrativeFallback &&
                analyzeFailure.owner &&
                analyzeFailure.repo && (
                  <button
                    type="button"
                    className="cb-nav-btn"
                    onClick={() =>
                      void onAnalyzeRepo(
                        `${analyzeFailure.owner}/${analyzeFailure.repo}`,
                        true
                      )
                    }
                  >
                    {isPt
                      ? 'Abrir Demo Ilustrativa'
                      : 'Open Curated Illustrative Demo Instead'}
                  </button>
                )}
            </div>
          )}
        </section>
        )}

        {/* Section 01 · Personal & Curated Bookshelf (Shelf-First Editorial) */}
        <main className="cb-section" aria-label="Project books shelf">
          <div className="cb-section-header">
            <div>
              <p className="cb-section-kicker">
                {viewingProfile
                  ? isPt
                    ? `01 · ESTANTE DE @${viewingProfile.login.toUpperCase()}`
                    : `01 · @${viewingProfile.login.toUpperCase()}'S BOOKSHELF`
                  : shelfSource === 'my-github' && authUser
                    ? isPt
                      ? `01 · MINHA ESTANTE (@${authUser.login.toUpperCase()})`
                      : `01 · MY BOOKSHELF (@${authUser.login.toUpperCase()})`
                    : isPt
                      ? '01 · BIBLIOTECA & COLEÇÃO'
                      : '01 · LIBRARY & COLLECTION'}
              </p>
              <h2 className="cb-section-title">
                {isPt
                  ? `${sortedBooks.length} ${sortedBooks.length === 1 ? 'volume publicado na estante' : 'volumes publicados na estante'}`
                  : `${sortedBooks.length} ${sortedBooks.length === 1 ? 'published volume on the shelf' : 'published volumes on the shelf'}`}
              </h2>
            </div>

            <div className="cb-sort-controls" role="group" aria-label="Sort bookshelf">
              <div className="cb-sort-chips-group">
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
                    className={`cb-sort-chip ${sortMode === id ? 'is-active' : ''}`}
                    aria-pressed={sortMode === id}
                    onClick={() => setSortMode(id)}
                  >
                    {label}
                  </button>
                ))}
                {hasAnyForks && (
                  <button
                    type="button"
                    className={`cb-sort-chip ${hideForks ? 'is-active' : ''}`}
                    aria-pressed={hideForks}
                    onClick={() => setHideForks((v) => !v)}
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
              <div className="cb-shelf-view-toggle" role="group" aria-label={isPt ? 'Formato da estante' : 'Shelf display mode'}>
                <button
                  type="button"
                  className={`cb-sort-chip ${shelfDisplayMode === 'spines' ? 'is-active' : ''}`}
                  aria-pressed={shelfDisplayMode === 'spines'}
                  onClick={() => setShelfDisplayMode('spines')}
                >
                  {isPt ? 'Estante' : 'Spines'}
                </button>
                <button
                  type="button"
                  className={`cb-sort-chip ${shelfDisplayMode === 'grid' ? 'is-active' : ''}`}
                  aria-pressed={shelfDisplayMode === 'grid'}
                  onClick={() => setShelfDisplayMode('grid')}
                >
                  {isPt ? 'Grade' : 'Grid'}
                </button>
              </div>
            </div>
          </div>

          {shelfDisplayMode === 'spines' ? (
            <StripeSpineShelf
              books={sortedBooks}
              readingLanguage={readingLanguage}
              selectedBookId={hoveredId}
              onFocusBook={(book) => setHoveredId(book.id)}
              onOpenBookDetails={onSelectBook}
            />
          ) : (
            <div className="cb-book-grid">
              {sortedBooks.map((book) => {
                const isSelected = activePreview?.id === book.id;
                const binding = getStackBinding(book.primaryLanguage, `${book.owner}/${book.repo}`);
                const titleText = resolveLocalizedText(book.title, readingLanguage);

                return (
                  <button
                    key={book.id}
                    type="button"
                    className={`cb-book-card${isSelected ? ' is-selected' : ''}${binding.isLightCloth ? ' is-light-cloth' : ''}`}
                    style={
                      {
                        '--lang-color': binding.ruleColor,
                        '--cloth-bg': binding.clothColor,
                        '--cloth-ink': binding.inkColor,
                        '--cloth-muted': binding.mutedInkColor,
                        '--cloth-rule': binding.ruleColor,
                      } as CSSProperties
                    }
                    onMouseEnter={() => setHoveredId(book.id)}
                    onFocus={() => setHoveredId(book.id)}
                    onClick={(event) => {
                      const rect = event.currentTarget.getBoundingClientRect();
                      onSelectBook(
                        book,
                        rect.width > 0 && rect.height > 0
                          ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
                          : null
                      );
                    }}
                    aria-label={`Open ${titleText} (${book.owner}/${book.repo})`}
                  >
                    <span className="cb-book-spine-groove" aria-hidden="true" />
                    <div className="cb-book-inner">
                      <div className="cb-book-meta-row">
                        <span className="cb-book-lang">{book.primaryLanguage}</span>
                        {book.hasAuthorEdition ? (
                          <span className="cb-book-badge cb-book-badge-author">
                            {isPt ? 'AUTOR' : 'AUTHOR'}
                          </span>
                        ) : book.isPrivate ? (
                          <span className="cb-book-badge cb-book-badge-private">PRIV</span>
                        ) : book.isFork ? (
                          <span className="cb-book-badge">FORK</span>
                        ) : (
                          <span className="cb-book-badge">{book.period}</span>
                        )}
                      </div>

                      <div className="cb-book-artwork-wrap" aria-hidden="true">
                        <CoverArtwork
                          motif={book.visual.motif}
                          accent={binding.ruleColor}
                          className="cb-book-artwork"
                        />
                      </div>

                      <h3 className="cb-book-title" title={titleText}>
                        {titleText}
                      </h3>
                      <p className="cb-book-repo" title={`${book.owner}/${book.repo}`}>
                        {book.owner}/{book.repo}
                      </p>

                      <div className="cb-book-footer">
                        <span>{book.period}</span>
                        <span className="cb-book-cta-hint">
                          {book.isPrivate
                            ? isPt
                              ? 'Autorizar →'
                              : 'Authorize →'
                            : isPt
                              ? 'Abrir →'
                              : 'Open →'}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}

              <button
                type="button"
                className="cb-book-add-card"
                onClick={() => commandInputRef.current?.focus()}
              >
                <span className="cb-book-add-plus" aria-hidden="true">
                  +
                </span>
                <strong>
                  {isPt ? 'Adicionar repositório' : 'Add your next repository'}
                </strong>
                <span>
                  {isPt
                    ? 'Cole qualquer URL do GitHub acima ou entre para montar sua estante.'
                    : 'Paste any GitHub URL above or sign in to fill your shelf.'}
                </span>
              </button>
            </div>
          )}

          {/* Recommended Reading Sub-shelf (only shown if user has pinned books) */}
          {recommendedBooks.length > 0 && (
            <div className="cb-recommended-wrap">
              <div className="cb-section-header">
                <div>
                  <p className="cb-section-kicker">
                    {isPt ? 'CURADORIA · LEITURAS RECOMENDADAS' : 'CURATED · RECOMMENDED READING'}
                  </p>
                  <h3 className="cb-section-title">
                    {isPt
                      ? `${recommendedBooks.length} ${recommendedBooks.length === 1 ? 'livro recomendado' : 'livros recomendados'}`
                      : `${recommendedBooks.length} pinned`}
                  </h3>
                </div>
              </div>

              <div className="cb-book-grid">
                {recommendedBooks.map((book) => {
                  const langColor = getLanguageColor(book.primaryLanguage, book.visual.coverAccent);
                  const titleText = resolveLocalizedText(book.title, readingLanguage);
                  return (
                    <button
                      key={`rec-${book.id}`}
                      type="button"
                      className="cb-book-card"
                      style={{ '--lang-color': langColor } as CSSProperties}
                      onClick={(event) => {
                        const rect = event.currentTarget.getBoundingClientRect();
                        onSelectBook(
                          book,
                          rect.width > 0 && rect.height > 0
                            ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
                            : null
                        );
                      }}
                      aria-label={`Open recommended ${titleText}`}
                    >
                      <span className="cb-book-topbar" aria-hidden="true" />
                      <span className="cb-book-spine-groove" aria-hidden="true" />
                      <div className="cb-book-inner">
                        <div className="cb-book-meta-row">
                          <span className="cb-book-lang">{book.primaryLanguage}</span>
                          <span className="cb-book-badge cb-book-badge-author">★</span>
                        </div>
                        <h3 className="cb-book-title" title={titleText}>
                          {titleText}
                        </h3>
                        <p className="cb-book-repo" title={`${book.owner}/${book.repo}`}>
                          {book.owner}/{book.repo}
                        </p>
                        <div className="cb-book-footer">
                          <span>{book.period}</span>
                          <span className="cb-book-cta-hint">
                            {isPt ? 'Abrir →' : 'Open →'}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </main>

        {/* Section 02 · GitHub Trending Today (Discovery Cards with Synced Book Titles) */}
        {!isDedicatedShelf && trendingRepos.length > 0 && (
          <section className="cb-section cb-trending-section" aria-label="GitHub Trending Today">
            <div className="cb-section-header">
              <div>
                <p className="cb-section-kicker">
                  {isPt ? '02 · GITHUB TRENDING HOJE' : '02 · GITHUB TRENDING TODAY'}
                </p>
                <h2 className="cb-section-title">
                  {showAllTrending
                    ? isPt
                      ? `Em alta hoje — Todos os ${trendingRepos.length} repositórios`
                      : `Trending today — All ${trendingRepos.length} repositories`
                    : isPt
                      ? 'Em alta no GitHub, prontos para ler'
                      : 'Trending on GitHub, ready to read'}
                </h2>
                <p className="cb-section-sub">
                  {isPt
                    ? 'Sincronizado na ordem do github.com/trending. Edições já publicadas exibem o título real do livro.'
                    : 'Synced in exact github.com/trending order. Published editions display their real book title automatically.'}
                </p>
              </div>
              <div className="cb-trending-header-actions">
                {!showAllTrending && publishedTrendingCount > 0 && (
                  <div className="cb-trending-filter-group" role="group" aria-label={isPt ? 'Filtrar trending' : 'Filter trending'}>
                    <button
                      type="button"
                      className={`cb-trending-filter-btn ${trendingFilter === 'all' ? 'is-active' : ''}`}
                      aria-pressed={trendingFilter === 'all'}
                      onClick={() => setTrendingFilter('all')}
                    >
                      {isPt ? 'Top 6' : 'Top 6'}
                    </button>
                    <button
                      type="button"
                      className={`cb-trending-filter-btn ${trendingFilter === 'published' ? 'is-active' : ''}`}
                      aria-pressed={trendingFilter === 'published'}
                      onClick={() => setTrendingFilter('published')}
                    >
                      {isPt
                        ? `Publicados (${publishedTrendingCount})`
                        : `Published (${publishedTrendingCount})`}
                    </button>
                  </div>
                )}
                {trendingRepos.length > 6 && (
                  <button
                    type="button"
                    className={`cb-nav-btn ${showAllTrending ? 'is-active' : ''}`}
                    onClick={() => setShowAllTrending((v) => !v)}
                  >
                    {showAllTrending
                      ? isPt
                        ? 'Ver Top 6 em Cards'
                        : 'Show Top 6 Cards'
                      : isPt
                        ? `Ver todos os ${trendingRepos.length} em alta →`
                        : `View all ${trendingRepos.length} trending →`}
                  </button>
                )}
              </div>
            </div>

            {!showAllTrending ? (
              <div className="cb-trending-cards-grid" role="list">
                {visibleTrendingCards.map((item) => {
                  const publishedBook = booksBySlug.get(item.fullName.toLowerCase());
                  const isPublished = Boolean(publishedBook);
                  const displayTitle = publishedBook
                    ? resolveLocalizedText(publishedBook.title, readingLanguage)
                    : item.title;
                  const langColor = getLanguageColor(item.language);
                  const swatchColor = publishedBook
                    ? getStackBinding(publishedBook.primaryLanguage, item.fullName).clothColor
                    : langColor;

                  return (
                    <button
                      key={item.fullName}
                      type="button"
                      role="listitem"
                      className={`cb-trending-card${isPublished ? ' is-published' : ''}`}
                      disabled={isAnalyzing}
                      onClick={() => {
                        if (publishedBook) {
                          onSelectBook(publishedBook);
                          return;
                        }
                        void onAnalyzeRepo(item.url, false, {
                          language: item.language,
                          stars: item.stars,
                          title: item.title,
                        });
                      }}
                    >
                      <div className="cb-trending-card-top">
                        <div className="cb-trending-card-meta">
                          <span className={`cb-trending-card-rank${isPublished ? ' is-published' : ''}`}>
                            {String(item.rank).padStart(2, '0')}
                          </span>
                          <span className="cb-trending-card-slug" title={item.fullName}>
                            {item.fullName}
                          </span>
                        </div>
                        <span className={`cb-trending-status-pill${isPublished ? ' is-published' : ''}`}>
                          {isPublished && <span className="cb-trending-status-dot" aria-hidden="true" />}
                          {isPublished
                            ? isPt
                              ? 'Publicado'
                              : 'Published'
                            : isPt
                              ? 'Sob demanda'
                              : 'On demand'}
                        </span>
                      </div>

                      <div className="cb-trending-card-heading">
                        <span
                          className="cb-trending-card-swatch"
                          style={{ backgroundColor: swatchColor }}
                          aria-hidden="true"
                        />
                        <h3
                          className={`cb-trending-card-title${isPublished ? ' is-published' : ''}`}
                          title={displayTitle}
                        >
                          {displayTitle}
                        </h3>
                      </div>

                      <p className="cb-trending-card-desc">{item.description}</p>

                      <div className="cb-trending-card-footer">
                        <div className="cb-trending-card-stats">
                          <span className="cb-trending-lang-dot" style={{ backgroundColor: langColor }} aria-hidden="true" />
                          <span>{item.language}</span>
                          {item.stars > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="cb-trending-card-stars">
                                {formatStarCount(item.stars)} ★
                                {item.starsToday ? ` · +${formatStarCount(item.starsToday)}` : ''}
                              </span>
                            </>
                          )}
                        </div>
                        <span className={`cb-trending-card-cta${isPublished ? ' is-published' : ''}`}>
                          {isPublished
                            ? isPt
                              ? 'Abrir Livro →'
                              : 'Open Book →'
                            : isPt
                              ? 'Gerar Livro →'
                              : 'Generate Book →'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="cb-trending-table" role="list">
                {trendingRepos.map((item) => {
                  const publishedBook = booksBySlug.get(item.fullName.toLowerCase());
                  const isPublished = Boolean(publishedBook);
                  const displayTitle = publishedBook
                    ? resolveLocalizedText(publishedBook.title, readingLanguage)
                    : item.fullName;
                  const langColor = getLanguageColor(item.language);
                  return (
                    <button
                      key={item.fullName}
                      type="button"
                      role="listitem"
                      className="cb-trending-row"
                      disabled={isAnalyzing}
                      onClick={() => {
                        if (publishedBook) {
                          onSelectBook(publishedBook);
                          return;
                        }
                        void onAnalyzeRepo(item.url, false, {
                          language: item.language,
                          stars: item.stars,
                          title: item.title,
                        });
                      }}
                    >
                      <span className="cb-trending-rank">
                        {String(item.rank).padStart(2, '0')}
                      </span>
                      <span
                        className="cb-trending-bar"
                        style={{ backgroundColor: langColor }}
                        aria-hidden="true"
                      />
                      <div className="cb-trending-info">
                        <div className="cb-trending-head">
                          <span className="cb-trending-name">{displayTitle}</span>
                          {isPublished && (
                            <span className="cb-trending-status-pill is-published">
                              <span className="cb-trending-status-dot" aria-hidden="true" />
                              {isPt ? 'Publicado' : 'Published'}
                            </span>
                          )}
                          <span className="cb-trending-lang" style={{ color: langColor }}>
                            {item.language}
                          </span>
                        </div>
                        <p className="cb-trending-desc">{item.description}</p>
                      </div>
                      <div className="cb-trending-metrics">
                        <span>★ {item.stars.toLocaleString()}</span>
                        {item.starsToday ? (
                          <span className="cb-trending-today">
                            +{item.starsToday.toLocaleString()} {isPt ? 'hoje' : 'today'}
                          </span>
                        ) : null}
                        <span className="cb-trending-cta">
                          {isPublished
                            ? isPt
                              ? 'Abrir Livro →'
                              : 'Open Book →'
                            : isPt
                              ? 'Gerar Livro →'
                              : 'Generate Book →'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Curated Gateway to Dedicated /collections Page (Separated: Career Roadmaps vs GitHub Collections) */}
            {collections.length > 0 && (
              <div className="cb-collections-block">
                <div className="cb-section-header" style={{ marginBottom: '0.85rem' }}>
                  <div>
                    <p className="cb-section-kicker">
                      {isPt ? 'TRILHAS & CURADORIAS' : 'ROADMAPS & CURATION'}
                    </p>
                    <h3 className="cb-section-title" style={{ fontSize: '1.2rem' }}>
                      {isPt ? 'Explore por Carreira ou Coleções do GitHub' : 'Explore by Career Track or GitHub Collections'}
                    </h3>
                  </div>
                  {onOpenCollections && (
                    <button
                      type="button"
                      className="cb-nav-btn"
                      onClick={() => onOpenCollections(null)}
                    >
                      {isPt ? 'Ver todas as Coleções →' : 'Browse all Collections →'}
                    </button>
                  )}
                </div>
                <div className="cb-collections-gateway-grid">
                  <button
                    type="button"
                    className="cb-collection-card"
                    style={{ '--col-accent': '#314A68' } as CSSProperties}
                    onClick={() => onOpenCollections?.('ai-systems-infra')}
                  >
                    <span className="cb-collection-kicker">
                      {isPt ? 'JORNADAS & CARREIRAS TECH · 2026–2027' : 'TECH CAREER ROADMAPS · 2026–2027'}
                    </span>
                    <h3 className="cb-collection-title">
                      {isPt ? 'Trilhas de Estudo por Carreira' : 'Career Study Roadmaps'}
                    </h3>
                    <p className="cb-collection-desc">
                      {isPt
                        ? 'Infraestrutura de IA, Segurança & Governança, Produto Agêntico, Robótica, Backend, Frontend, DevOps e Dados.'
                        : 'AI Systems & Infra, AI Security, Agentic Product, Physical AI & Robotics, Backend, Frontend, DevOps, and Data.'}
                    </p>
                    <span className="cb-collection-action">
                      {collections.filter((c) => c.kind === 'career').length}{' '}
                      {isPt ? 'trilhas vivas →' : 'living tracks →'}
                    </span>
                  </button>

                  <button
                    type="button"
                    className="cb-collection-card"
                    style={{ '--col-accent': '#4E5B4C' } as CSSProperties}
                    onClick={() => onOpenCollections?.('made-in-brazil')}
                  >
                    <span className="cb-collection-kicker">GITHUB.COM/COLLECTIONS</span>
                    <h3 className="cb-collection-title">
                      {isPt ? 'GitHub Collections (Oficial)' : 'Official GitHub Collections'}
                    </h3>
                    <p className="cb-collection-desc">
                      {isPt
                        ? 'Made in Brazil, Game Engines, Clean Code Linters, Machine Learning, DevOps Tools, Web Accessibility e dezenas de temas.'
                        : 'Made in Brazil, Game Engines, Clean Code Linters, Machine Learning, DevOps Tools, Web Accessibility, and dozens more.'}
                    </p>
                    <span className="cb-collection-action">
                      {collections.filter((c) => c.kind === 'github').length}{' '}
                      {isPt ? 'coleções oficiais →' : 'official collections →'}
                    </span>
                  </button>
                </div>

                {activeCollection && (
                  <div className="cb-collection-drawer">
                    <div className="cb-collection-drawer-head">
                      <div>
                        <span className="cb-section-kicker">{activeCollection.kicker}</span>
                        <h3 className="cb-section-title" style={{ fontSize: '1.25rem' }}>
                          {isPt ? activeCollection.titlePt : activeCollection.title} ·{' '}
                          {activeCollection.items.length}{' '}
                          {isPt ? 'repositórios' : 'repositories'}
                        </h3>
                      </div>
                      <button
                        type="button"
                        className="cb-nav-btn"
                        onClick={() => {
                          setActiveCollection(null);
                          onSelectCollectionSlug?.(null);
                        }}
                      >
                        {isPt ? 'Fechar' : 'Close'}
                      </button>
                    </div>
                    <div className="cb-trending-table">
                      {activeCollection.items.map((item) => {
                        const langColor = getLanguageColor(item.language);
                        return (
                          <button
                            key={`col-${item.fullName}`}
                            type="button"
                            className="cb-trending-row"
                            disabled={isAnalyzing}
                            onClick={() =>
                              void onAnalyzeRepo(item.url, false, {
                                language: item.language,
                                stars: item.stars,
                                title: item.title,
                              })
                            }
                          >
                            <span className="cb-trending-rank">
                              {String(item.rank).padStart(2, '0')}
                            </span>
                            <span
                              className="cb-trending-bar"
                              style={{ backgroundColor: langColor }}
                              aria-hidden="true"
                            />
                            <div className="cb-trending-info">
                              <div className="cb-trending-head">
                                <span className="cb-trending-name">{item.fullName}</span>
                                <span className="cb-trending-lang" style={{ color: langColor }}>
                                  {item.language}
                                </span>
                              </div>
                              <p className="cb-trending-desc">{item.description}</p>
                            </div>
                            <div className="cb-trending-metrics">
                              {item.stars > 0 && <span>★ {item.stars.toLocaleString()}</span>}
                              <span className="cb-trending-cta">
                                {isPt ? 'Ler Livro →' : 'Read Book →'}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* Section 03 · Most Read on Codebooks (Home view only) */}
        {!isDedicatedShelf && mostReadBooks.length > 0 && (
          <section className="cb-section" aria-label="Most read books on Codebooks">
            <div className="cb-section-header">
              <div>
                <p className="cb-section-kicker">
                  {isPt ? '03 · MAIS LIDOS NO CODEBOOKS' : '03 · MOST READ ON CODEBOOKS'}
                </p>
                <h2 className="cb-section-title">
                  {isLiveMostRead
                    ? isPt
                      ? 'Ranking ao vivo da comunidade'
                      : 'Live community reading ranking'
                    : isPt
                      ? 'Leituras em destaque para começar'
                      : 'Featured editions to start reading'}
                </h2>
              </div>
            </div>

            <div className="cb-most-read-grid">
              {mostReadBooks.map((item, idx) => (
                <button
                  key={item.repoSlug}
                  type="button"
                  className="cb-rank-card"
                  disabled={isAnalyzing}
                  onClick={() => handleOpenMostRead(item)}
                  title={`${item.title} — ${item.repoSlug}`}
                >
                  <span className="cb-rank-num">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div className="cb-rank-body">
                    <div className="cb-rank-title-wrap" data-full-title={item.title}>
                      <h3 className="cb-rank-title" title={item.title}>
                        {item.title}
                      </h3>
                    </div>
                    <p className="cb-rank-repo" title={item.repoSlug}>
                      {item.repoSlug}
                    </p>
                    <div className="cb-rank-stats">
                      <span>{item.language}</span>
                      <span>·</span>
                      <span>
                        {item.reads > 0
                          ? isPt
                            ? `${item.reads} leituras`
                            : `${item.reads} reads`
                          : isPt
                            ? 'Destaque editorial'
                            : 'Editorial pick'}
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        <SiteFooter
          readingLanguage={readingLanguage}
          authUser={authUser}
          onNavigateExplore={onResetToDefaultLibrary}
          onNavigateMyShelf={
            authUser
              ? () => void onLoadMyGitHubShelf()
              : () => {
                  setShowLoginModal(true);
                  if (!oauthConfigured) {
                    void onRecheckAuth?.();
                  }
                }
          }
          onNavigateCollections={onOpenCollections}
          onOpenCodebooksBook={() => {
            void onAnalyzeRepo('https://github.com/atsoares/codebooks');
          }}
          onRequestSignIn={() => {
            setShowLoginModal(true);
            if (!oauthConfigured) {
              void onRecheckAuth?.();
            }
          }}
        />
      </div>

      {/* GitHub Login & Privacy Architecture Modal */}
      {showLoginModal && (
        <div
          className="editorial-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Sign in with GitHub"
        >
          <div className="editorial-modal-card">
            <p className="editorial-modal-eyebrow">
              {isPt ? 'AUTENTICAÇÃO & PRIVACIDADE GITHUB' : 'GITHUB AUTHENTICATION & PRIVACY'}
            </p>
            <h2 className="editorial-modal-title">
              {isPt ? 'Sua Estante Pessoal de Repositórios' : 'Your Personal Repository Bookshelf'}
            </h2>
            <p className="editorial-modal-body">
              {isPt
                ? 'Entre com o GitHub para visualizar seus repositórios públicos e privados como uma biblioteca pessoal. Seu token OAuth vive estritamente na memória RAM do servidor durante a sessão.'
                : 'Sign in with GitHub to preview your public and private repositories as a physical bookshelf. Your OAuth token lives strictly in server RAM for your session.'}
            </p>
            <ul className="editorial-modal-list">
              <li>
                <strong>
                  {isPt ? 'Zero Armazenamento em Disco:' : 'Zero Disk Storage for Private Repos:'}
                </strong>{' '}
                {isPt
                  ? 'Repositórios privados nunca são analisados automaticamente e nunca são gravados em disco ou banco.'
                  : 'Private repositories are never analyzed automatically and never written to disk or cache.'}
              </li>
              <li>
                <strong>
                  {isPt ? 'Consentimento Explícito por Livro:' : 'Explicit Consent Per Book:'}
                </strong>{' '}
                {isPt
                  ? 'Você confirma antes de qualquer repositório privado ser transformado em livro na memória.'
                  : 'You confirm before any private repository is transformed into an in-memory book.'}
              </li>
              <li>
                <strong>
                  {isPt ? 'Compartilhamento Seguro com Redação:' : 'Safe Redacted Sharing:'}
                </strong>{' '}
                {isPt
                  ? 'Links compartilhados opcionais removem URLs privadas de PRs, issues e commits, mantendo apenas perfis públicos.'
                  : 'Optional share links disable all repository, PR, issue, and commit URLs while keeping only public contributor profile links.'}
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
