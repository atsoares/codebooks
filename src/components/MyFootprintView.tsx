import { useEffect, useState } from 'react';
import { uiCopy, type ReadingLanguage } from '../lib/i18n';
import { fetchMyFootprint, type AuthUserProfile } from '../lib/storybookApi';
import { resolveLocalizedText, type MyFootprintData, type StoryBook } from '../types/storybook';
import { CodebooksLogo } from './CodebooksLogo';
import { SiteFooter } from './SiteFooter';
import { ThemeToggle } from './ThemeToggle';

interface MyFootprintViewProps {
  book: StoryBook;
  readingLanguage?: ReadingLanguage;
  shareFeedback: string | null;
  authUser?: AuthUserProfile | null;
  oauthConfigured?: boolean;
  onChangeReadingLanguage?: (lang: ReadingLanguage) => void;
  onShareBook: () => void;
  onShareFootprint: () => void;
  onBackToBook: () => void;
  onBackToLibrary: () => void;
}

const TYPE_LABELS_EN: Record<string, string> = {
  pull_request: 'Pull Request',
  issue: 'Issue',
  review: 'Commit',
  discussion: 'Discussion',
  documentation: 'Documentation',
};

const TYPE_LABELS_PT: Record<string, string> = {
  pull_request: 'Pull Request',
  issue: 'Issue',
  review: 'Commit',
  discussion: 'Discussão',
  documentation: 'Documentação',
};

/**
 * Screen 04 — My Footprint.
 * Contextualizes an authenticated contributor's real commits, PRs, and issues
 * within the collective story of the project.
 */
export function MyFootprintView({
  book,
  readingLanguage = 'en',
  shareFeedback,
  authUser = null,
  oauthConfigured = false,
  onShareBook,
  onShareFootprint,
  onBackToBook,
  onBackToLibrary,
}: MyFootprintViewProps) {
  const [liveFootprint, setLiveFootprint] = useState<MyFootprintData | null>(null);
  const [loadingLive, setLoadingLive] = useState(false);

  useEffect(() => {
    if (!authUser) {
      setLiveFootprint(null);
      setLoadingLive(false);
      return;
    }
    let cancelled = false;
    setLoadingLive(true);
    void fetchMyFootprint(book.owner, book.repo)
      .then((data) => {
        if (!cancelled) setLiveFootprint(data);
      })
      .finally(() => {
        if (!cancelled) setLoadingLive(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authUser, book.owner, book.repo]);

  const isAuthenticated = Boolean(authUser);
  const activeFootprint: MyFootprintData =
    isAuthenticated && liveFootprint ? liveFootprint : book.footprint;
  const showIllustrative = !isAuthenticated && activeFootprint.isIllustrative;

  const isPt = readingLanguage === 'pt-BR';
  const typeLabels = isPt ? TYPE_LABELS_PT : TYPE_LABELS_EN;
  const visibleItems = isAuthenticated
    ? liveFootprint
      ? [...liveFootprint.items].sort((a, b) => b.date.localeCompare(a.date))
      : []
    : [...activeFootprint.items].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="footprint-screen cb-footprint-screen">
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
            <button type="button" className="cb-nav-btn" onClick={onBackToBook}>
              {isPt ? '← Voltar ao Livro' : '← Return to Book'}
            </button>
            <button type="button" className="cb-nav-btn" onClick={onBackToLibrary}>
              {isPt ? 'Biblioteca' : 'Developer Library'}
            </button>
          </div>

          <div className="cb-topbar-nav">
            <ThemeToggle compact />
            <button
              type="button"
              className="cb-share-icon-btn"
              onClick={onShareBook}
              aria-label={uiCopy(readingLanguage).shareBook}
              title={uiCopy(readingLanguage).shareBook}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
                <polyline points="16 6 12 2 8 6" />
                <line x1="12" y1="2" x2="12" y2="15" />
              </svg>
            </button>
            <button type="button" className="cb-nav-cta" onClick={onShareFootprint}>
              {isPt ? 'Compartilhar Contribuições' : 'Share My Footprint'}
            </button>
          </div>
        </div>
      </header>

      {shareFeedback && <div className="cover-share-toast">{shareFeedback}</div>}

      <main className="footprint-sheet">
        <div className="footprint-header">
          <p className="colophon-eyebrow">
            {isPt ? 'MINHAS CONTRIBUIÇÕES' : 'MY FOOTPRINT'} · {book.owner.toUpperCase()} /{' '}
            {book.repo.toUpperCase()}
          </p>
          <h1 className="footprint-title">
            {isPt ? 'Sua contribuição para esta história.' : 'Your contribution to this story.'}
          </h1>
          <p className="footprint-intro">
            {isAuthenticated && loadingLive
              ? isPt
                ? `Buscando suas contribuições reais (@${authUser?.login}) em ${book.owner}/${book.repo}…`
                : `Loading your verified contributions (@${authUser?.login}) in ${book.owner}/${book.repo}…`
              : resolveLocalizedText(activeFootprint.relationshipSummary, readingLanguage)}
          </p>

          <div className="footprint-meta-row">
            <span>
              {isPt ? 'Livro:' : 'Book:'}{' '}
              <strong>{resolveLocalizedText(book.title, readingLanguage)}</strong>
            </span>
            <span>
              {isPt ? 'Período:' : 'Period:'} {activeFootprint.period}
            </span>
            {isAuthenticated && authUser ? (
              <span className="provenance-pill provenance-live_github">
                ✓ @{authUser.login} · {isPt ? 'Sessão GitHub Verificada' : 'Verified GitHub Session'}
              </span>
            ) : showIllustrative ? (
              <span className="provenance-pill provenance-illustrative_demo">
                {isPt
                  ? 'Prévia Ilustrativa · GitHub OAuth Pronto'
                  : 'Illustrative Preview · GitHub OAuth Ready'}
              </span>
            ) : null}
          </div>

          {showIllustrative && oauthConfigured && (
            <div style={{ marginTop: 14 }}>
              <a href="/api/auth/github/start" className="ds-btn ds-btn-primary">
                {isPt
                  ? 'Entrar com GitHub para Ver Suas Contribuições →'
                  : 'Sign in with GitHub to View Your Contributions →'}
              </a>
            </div>
          )}
        </div>

        <hr className="ed-editorial-rule" />

        <section aria-label={isPt ? 'Linha do tempo de contribuições' : 'Contribution timeline'}>
          <h2 className="footprint-section-heading">
            {isPt ? 'Linha do Tempo de Contribuições' : 'Contribution Timeline'}
          </h2>

          {isAuthenticated && loadingLive ? (
            <div className="footprint-empty-state">
              <p>
                {isPt
                  ? 'Consultando commits, pull requests e issues da sua conta no GitHub…'
                  : 'Fetching your commits, pull requests, and issues from GitHub…'}
              </p>
            </div>
          ) : visibleItems.length === 0 ? (
            <div className="footprint-empty-state">
              <p>
                {isPt
                  ? `Nenhuma contribuição de @${authUser?.login ?? ''} foi encontrada em ${book.owner}/${book.repo} ainda.`
                  : `No commits, pull requests, or issues authored by @${authUser?.login ?? ''} were found in ${book.owner}/${book.repo} yet.`}
              </p>
            </div>
          ) : (
            <ol className="footprint-timeline">
              {visibleItems.map((item) => (
                <li key={item.id} className="footprint-item">
                  <div className="footprint-item-aside">
                    <span className="footprint-item-date">{item.date}</span>
                    <span className="footprint-item-type">
                      {typeLabels[item.type] ?? item.type}
                    </span>
                  </div>

                  <div className="footprint-item-body">
                    <h3 className="footprint-item-title">{item.title}</h3>
                    <p className="footprint-item-desc">
                      {resolveLocalizedText(item.description, readingLanguage)}
                    </p>
                    {item.milestoneConnection && (
                      <p className="footprint-milestone">
                        <strong>
                          {isPt ? 'Contexto no Marco do Projeto:' : 'Project Milestone Context:'}
                        </strong>{' '}
                        {resolveLocalizedText(item.milestoneConnection, readingLanguage)}
                      </p>
                    )}
                    <div className="footprint-item-footer">
                      {item.collaborators && item.collaborators.length > 0 && (
                        <span className="footprint-collab">
                          {isPt ? 'Junto com ' : 'Alongside '}
                          {item.collaborators.map((c) => `@${c}`).join(', ')}
                        </span>
                      )}
                      <a
                        href={item.evidenceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ed-evidence-link"
                      >
                        ↗ {item.evidenceLabel}
                      </a>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>

        <footer className="footprint-collective-note">
          <p>
            {isPt ? (
              <>
                O Livro completo conta a história coletiva de{' '}
                <strong>
                  {book.owner}/{book.repo}
                </strong>
                . Minhas Contribuições coloca o seu trabalho em contexto ao lado de cada pessoa que ajudou
                a construir este projeto.
              </>
            ) : (
              <>
                The complete Project Book tells the collective story of{' '}
                <strong>
                  {book.owner}/{book.repo}
                </strong>
                . My Footprint places your work in context alongside every collaborator who helped
                shape it.
              </>
            )}
          </p>
        </footer>
      </main>
      <div className="cb-container">
        <SiteFooter
          readingLanguage={readingLanguage}
          onNavigateExplore={onBackToLibrary}
        />
      </div>
    </div>
  );
}
