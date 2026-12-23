import { useEffect, useMemo, useState } from 'react';
import { getStackBinding } from '../lib/bookBinding';
import { type ReadingLanguage } from '../lib/i18n';
import {
  fetchCollectionDetail,
  fetchCollections,
  type AuthUserProfile,
  type CollectionKind,
  type GitHubCollectionCategory,
  type GitHubCollectionDetail,
  type GitHubCollectionSummary,
} from '../lib/storybookApi';
import { CodebooksLogo } from './CodebooksLogo';
import { SiteFooter } from './SiteFooter';
import { SiteOverflowMenu } from './SiteOverflowMenu';

interface CollectionsDirectoryProps {
  readingLanguage: ReadingLanguage;
  activeSlug: string | null;
  authUser: AuthUserProfile | null;
  isAnalyzing: boolean;
  onSelectCollectionSlug: (slug: string | null) => void;
  onAnalyzeRepo: (url: string) => Promise<void>;
  onGoToMyShelf: () => void;
  onGoToExplore: () => void;
}

const GITHUB_CATEGORY_LABELS: Array<{
  id: 'all' | GitHubCollectionCategory;
  en: string;
  pt: string;
}> = [
  { id: 'all', en: 'All', pt: 'Todas' },
  { id: 'engineering', en: 'Engineering & Tools', pt: 'Engenharia & Ferramentas' },
  { id: 'ai-data', en: 'AI, Data & Science', pt: 'IA, Dados & Ciência' },
  { id: 'learning', en: 'Learning & Community', pt: 'Aprendizado & Comunidade' },
  { id: 'games-creative', en: 'Games & Creative', pt: 'Games & Criatividade' },
  { id: 'made-in-world', en: 'Made in World', pt: 'Made in World' },
];

const STAGE_LABELS: Record<'foundation' | 'production' | 'frontier', { en: string; pt: string }> = {
  foundation: { en: 'Foundation', pt: 'Fundamentos' },
  production: { en: 'Production', pt: 'Produção' },
  frontier: { en: 'Frontier', pt: 'Fronteira' },
};

const INITIAL_GITHUB_VISIBLE = 12;

export function CollectionsDirectory({
  readingLanguage,
  activeSlug,
  authUser,
  isAnalyzing,
  onSelectCollectionSlug,
  onAnalyzeRepo,
  onGoToMyShelf,
  onGoToExplore,
}: CollectionsDirectoryProps) {
  const isPt = readingLanguage === 'pt-BR';
  const [collections, setCollections] = useState<GitHubCollectionSummary[]>([]);
  const [activeTab, setActiveTab] = useState<CollectionKind>('career');
  const [githubCategory, setGithubCategory] = useState<'all' | GitHubCollectionCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleGithubCount, setVisibleGithubCount] = useState(INITIAL_GITHUB_VISIBLE);
  const [activeDetail, setActiveDetail] = useState<GitHubCollectionDetail | null>(null);
  const [loadingSlug, setLoadingSlug] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetchCollections().then((list) => {
      if (!cancelled) setCollections(list);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Hydrate detail when URL points directly to /collections/:slug
  useEffect(() => {
    if (!activeSlug) {
      setActiveDetail(null);
      return;
    }
    let cancelled = false;
    setLoadingSlug(activeSlug);
    void fetchCollectionDetail(activeSlug).then((detail) => {
      if (cancelled) return;
      setLoadingSlug(null);
      if (detail) {
        setActiveDetail(detail);
        setActiveTab(detail.kind);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeSlug]);

  const careerCollections = useMemo(
    () => collections.filter((c) => c.kind === 'career'),
    [collections]
  );

  const githubCollections = useMemo(
    () => collections.filter((c) => c.kind === 'github'),
    [collections]
  );

  const filteredGithubCollections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return githubCollections.filter((item) => {
      if (githubCategory !== 'all' && item.category !== githubCategory) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.titlePt.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.descriptionPt.toLowerCase().includes(q) ||
        item.slug.toLowerCase().includes(q)
      );
    });
  }, [githubCollections, githubCategory, searchQuery]);

  const visibleGithubCollections = useMemo(
    () => filteredGithubCollections.slice(0, visibleGithubCount),
    [filteredGithubCollections, visibleGithubCount]
  );

  const handleOpenCollection = (slug: string) => {
    if (activeSlug === slug) {
      onSelectCollectionSlug(null);
      setActiveDetail(null);
      return;
    }
    onSelectCollectionSlug(slug);
  };

  return (
    <div className="cb-home-screen cb-collections-page">
      {/* Unified Minimal Top Bar */}
      <header className="cb-topbar">
        <div className="cb-topbar-inner">
          <div className="cb-topbar-left">
            <button
              type="button"
              className="cb-topbar-brand"
              onClick={onGoToExplore}
              aria-label="Codebooks — Explore"
            >
              <CodebooksLogo size="md" variant="dark" showDotDev />
            </button>

            <div className="cb-topbar-switch" role="tablist" aria-label={isPt ? 'Navegação principal' : 'Primary navigation'}>
              {authUser && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={false}
                  className="cb-topbar-switch-btn"
                  onClick={onGoToMyShelf}
                >
                  {isPt ? 'Minha Estante' : 'My Shelf'}
                </button>
              )}
              <button
                type="button"
                role="tab"
                aria-selected={false}
                className="cb-topbar-switch-btn"
                onClick={onGoToExplore}
              >
                {isPt ? 'Explorar' : 'Explore'}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={true}
                className="cb-topbar-switch-btn is-active"
                onClick={() => onSelectCollectionSlug(null)}
              >
                {isPt ? 'Coleções' : 'Collections'}
              </button>
            </div>
          </div>

          <nav className="cb-topbar-nav" aria-label="Collections controls">
            {authUser ? (
              <button
                type="button"
                className="cb-avatar-trigger cb-avatar-clean"
                onClick={onGoToMyShelf}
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
              <a
                href="/api/auth/github/start"
                className="cb-nav-cta cb-nav-cta-clean"
                style={{ textDecoration: 'none' }}
              >
                {isPt ? 'Entrar' : 'Sign in'}
              </a>
            )}
            <SiteOverflowMenu
              readingLanguage={readingLanguage}
              authUser={authUser}
              activeNav="collections"
              onNavigateExplore={onGoToExplore}
              onNavigateCollections={() => onSelectCollectionSlug(null)}
              onNavigateMyShelf={authUser ? onGoToMyShelf : undefined}
            />
          </nav>
        </div>
      </header>

      <main className="cb-container cb-collections-main">
        {/* Hero Header */}
        <section className="cb-collections-hero">
          <p className="cb-section-kicker">
            {isPt ? 'CURADORIA & TRILHAS DE ESTUDO' : 'CURATED LISTS & STUDY ROADMAPS'}
          </p>
          <h1 className="cb-collections-title">
            {isPt
              ? 'Estude Engenharia Real Através dos Melhores Repositórios'
              : 'Study Real-World Engineering Through Landmark Repositories'}
          </h1>
          <p className="cb-collections-subtitle">
            {isPt
              ? 'Duas curadorias separadas: trilhas vivas de carreira tech para orientar seus estudos e as coleções oficiais do GitHub por tema e país.'
              : 'Two distinct worlds: living tech career study roadmaps and official GitHub Collections organized by topic and community.'}
          </p>

          {/* Two Separated Worlds Switch */}
          <div className="cb-col-world-tabs" role="tablist" aria-label={isPt ? 'Tipo de coleção' : 'Collection type'}>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'career'}
              className={`cb-col-world-tab ${activeTab === 'career' ? 'is-active' : ''}`}
              onClick={() => {
                setActiveTab('career');
                if (activeDetail && activeDetail.kind !== 'career') {
                  onSelectCollectionSlug(null);
                }
              }}
            >
              <span>{isPt ? 'Jornadas & Carreiras Tech' : 'Tech Career Roadmaps'}</span>
              <span className="cb-col-world-count">{careerCollections.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'github'}
              className={`cb-col-world-tab ${activeTab === 'github' ? 'is-active' : ''}`}
              onClick={() => {
                setActiveTab('github');
                if (activeDetail && activeDetail.kind !== 'github') {
                  onSelectCollectionSlug(null);
                }
              }}
            >
              <span>{isPt ? 'GitHub Collections (Oficial)' : 'GitHub Collections (Official)'}</span>
              <span className="cb-col-world-count">{githubCollections.length}</span>
            </button>
          </div>
        </section>

        {/* Active Collection Detail Panel */}
        {activeDetail && (
          <section className="cb-collection-detail-panel" aria-label={isPt ? activeDetail.titlePt : activeDetail.title}>
            <div className="cb-collection-detail-head">
              <div>
                <p className="cb-section-kicker">
                  {activeDetail.kind === 'career'
                    ? isPt
                      ? `TRILHA DE CARREIRA · ${activeDetail.updatedTag ?? 'ATUALIZÁVEL'}`
                      : `CAREER STUDY ROADMAP · ${activeDetail.updatedTag ?? 'LIVING TRACK'}`
                    : activeDetail.kicker}
                </p>
                <h2 className="cb-section-title">
                  {isPt ? activeDetail.titlePt : activeDetail.title}
                </h2>
                <p className="cb-collection-detail-desc">
                  {isPt ? activeDetail.descriptionPt : activeDetail.description}
                </p>
              </div>
              <div className="cb-collection-detail-actions">
                {activeDetail.kind === 'github' && (
                  <a
                    href={activeDetail.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cb-nav-btn"
                  >
                    {isPt ? 'Ver no GitHub ↗' : 'View on GitHub ↗'}
                  </a>
                )}
                <button
                  type="button"
                  className="cb-nav-btn"
                  onClick={() => onSelectCollectionSlug(null)}
                >
                  ← {isPt ? 'Voltar às Coleções' : 'All Collections'}
                </button>
              </div>
            </div>

            <div className="cb-trending-table">
              {activeDetail.items.map((item) => {
                const binding = getStackBinding(item.language, item.fullName);
                const stageMeta = item.studyStage ? STAGE_LABELS[item.studyStage] : null;
                return (
                  <button
                    key={`${activeDetail.slug}-${item.fullName}`}
                    type="button"
                    className="cb-trending-row"
                    disabled={isAnalyzing}
                    onClick={() => void onAnalyzeRepo(item.url)}
                  >
                    <span className="cb-trending-rank">
                      {String(item.rank).padStart(2, '0')}
                    </span>
                    <span
                      className="cb-trending-bar"
                      style={{ backgroundColor: binding.clothColor }}
                      aria-hidden="true"
                    />
                    <div className="cb-trending-info">
                      <div className="cb-trending-head">
                        <span className="cb-trending-name">{item.fullName}</span>
                        <span className="cb-trending-lang" style={{ color: binding.mutedInkColor }}>
                          {item.language}
                        </span>
                        {stageMeta && (
                          <span className="cb-col-stage-pill">
                            {isPt ? stageMeta.pt : stageMeta.en}
                          </span>
                        )}
                      </div>
                      <p className="cb-trending-desc cb-col-study-desc">
                        {isPt && item.descriptionPt ? item.descriptionPt : item.description}
                      </p>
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
          </section>
        )}

        {/* TAB 1: CAREER ROADMAPS */}
        {activeTab === 'career' && (
          <section className="cb-col-section" aria-label={isPt ? 'Trilhas de carreira' : 'Career study tracks'}>
            <div className="cb-col-section-head">
              <div>
                <p className="cb-section-kicker">
                  {isPt ? 'ROTEIROS VIVOS DE ESTUDO · 2026–2027' : 'LIVING STUDY ROADMAPS · 2026–2027'}
                </p>
                <h2 className="cb-section-title">
                  {isPt ? 'Escolha uma Carreira para Estudar por Código Real' : 'Pick a Tech Career Track to Study'}
                </h2>
              </div>
            </div>

            <div className="cb-col-career-grid">
              {careerCollections.map((track) => {
                const isSelected = activeDetail?.slug === track.slug;
                const isLoading = loadingSlug === track.slug;
                return (
                  <button
                    key={track.slug}
                    type="button"
                    className={`cb-col-card is-career${isSelected ? ' is-active' : ''}`}
                    style={{ '--col-accent': track.accentColor } as React.CSSProperties}
                    onClick={() => handleOpenCollection(track.slug)}
                  >
                    <div className="cb-col-card-top">
                      <span className="cb-col-card-tag">{track.updatedTag ?? 'Roadmap'}</span>
                      {track.itemCount && (
                        <span className="cb-col-card-count">
                          {track.itemCount} {isPt ? 'livros' : 'books'}
                        </span>
                      )}
                    </div>
                    <h3 className="cb-col-card-title">{isPt ? track.titlePt : track.title}</h3>
                    <p className="cb-col-card-desc">
                      {isPt ? track.descriptionPt : track.description}
                    </p>
                    <span className="cb-col-card-cta">
                      {isLoading
                        ? isPt
                          ? 'Carregando trilha...'
                          : 'Loading track...'
                        : isSelected
                          ? isPt
                            ? 'Trilha aberta ↑'
                            : 'Track open ↑'
                          : isPt
                            ? 'Explorar trilha →'
                            : 'Explore roadmap →'}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* TAB 2: OFFICIAL GITHUB COLLECTIONS */}
        {activeTab === 'github' && (
          <section className="cb-col-section" aria-label="Official GitHub Collections">
            <div className="cb-col-section-head">
              <div>
                <p className="cb-section-kicker">GITHUB.COM/COLLECTIONS</p>
                <h2 className="cb-section-title">
                  {isPt ? 'Coleções Oficiais do GitHub' : 'Official GitHub Collections'}
                </h2>
              </div>
              <input
                type="search"
                className="cb-col-search-input"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisibleGithubCount(INITIAL_GITHUB_VISIBLE);
                }}
                placeholder={
                  isPt
                    ? 'Buscar coleção (ex: Brazil, Game, ML, Security)...'
                    : 'Filter collections (e.g. Brazil, Game, ML, Security)...'
                }
                aria-label={isPt ? 'Filtrar coleções do GitHub' : 'Filter GitHub collections'}
              />
            </div>

            <div className="cb-col-filter-row" role="group" aria-label={isPt ? 'Categorias' : 'Categories'}>
              {GITHUB_CATEGORY_LABELS.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`cb-sort-chip ${githubCategory === cat.id ? 'is-active' : ''}`}
                  aria-pressed={githubCategory === cat.id}
                  onClick={() => {
                    setGithubCategory(cat.id);
                    setVisibleGithubCount(INITIAL_GITHUB_VISIBLE);
                  }}
                >
                  {isPt ? cat.pt : cat.en}
                </button>
              ))}
            </div>

            <div className="cb-col-github-grid">
              {visibleGithubCollections.map((col) => {
                const isSelected = activeDetail?.slug === col.slug;
                const isLoading = loadingSlug === col.slug;
                return (
                  <button
                    key={col.slug}
                    type="button"
                    className={`cb-col-card${isSelected ? ' is-active' : ''}`}
                    style={{ '--col-accent': col.accentColor } as React.CSSProperties}
                    onClick={() => handleOpenCollection(col.slug)}
                  >
                    <div className="cb-col-card-top">
                      <span className="cb-col-card-slug">#{col.slug}</span>
                    </div>
                    <h3 className="cb-col-card-title">{isPt ? col.titlePt : col.title}</h3>
                    <p className="cb-col-card-desc">
                      {isPt ? col.descriptionPt : col.description}
                    </p>
                    <span className="cb-col-card-cta">
                      {isLoading
                        ? isPt
                          ? 'Buscando no GitHub...'
                          : 'Fetching from GitHub...'
                        : isPt
                          ? 'Abrir coleção →'
                          : 'Open collection →'}
                    </span>
                  </button>
                );
              })}
            </div>

            {visibleGithubCollections.length < filteredGithubCollections.length && (
              <div className="cb-col-load-more-wrap">
                <button
                  type="button"
                  className="cb-nav-btn cb-col-load-more-btn"
                  onClick={() => setVisibleGithubCount((n) => n + 12)}
                >
                  {isPt
                    ? `Carregar mais coleções (${filteredGithubCollections.length - visibleGithubCollections.length} restantes)`
                    : `Load more collections (${filteredGithubCollections.length - visibleGithubCollections.length} more)`}
                </button>
              </div>
            )}
          </section>
        )}
      </main>
      <div className="cb-container">
        <SiteFooter
          readingLanguage={readingLanguage}
          authUser={authUser}
          onNavigateExplore={onGoToExplore}
          onNavigateMyShelf={onGoToMyShelf}
          onNavigateCollections={(slug) => onSelectCollectionSlug(slug ?? null)}
          onOpenCodebooksBook={() => {
            void onAnalyzeRepo('https://github.com/atsoares/codebooks');
          }}
        />
      </div>
    </div>
  );
}
