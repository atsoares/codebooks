import { uiCopy, type ReadingLanguage } from '../lib/i18n';
import { resolveLocalizedText, type StoryBook } from '../types/storybook';
import { CodebooksLogo } from './CodebooksLogo';
import { LanguageToggle } from './LanguageToggle';
import { ThemeToggle } from './ThemeToggle';

interface MyFootprintViewProps {
  book: StoryBook;
  readingLanguage?: ReadingLanguage;
  shareFeedback: string | null;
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
  review: 'Code Review',
  discussion: 'Discussion',
  documentation: 'Documentation',
};

const TYPE_LABELS_PT: Record<string, string> = {
  pull_request: 'Pull Request',
  issue: 'Issue',
  review: 'Revisão de Código',
  discussion: 'Discussão',
  documentation: 'Documentação',
};

/**
 * Screen 04 — My Footprint.
 * Contextualizes an individual's contributions within the collective story of the project.
 */
export function MyFootprintView({
  book,
  readingLanguage = 'en',
  shareFeedback,
  oauthConfigured = false,
  onChangeReadingLanguage,
  onShareBook,
  onShareFootprint,
  onBackToBook,
  onBackToLibrary,
}: MyFootprintViewProps) {
  const { footprint } = book;
  const isPt = readingLanguage === 'pt-BR';
  const typeLabels = isPt ? TYPE_LABELS_PT : TYPE_LABELS_EN;
  // Always keep contribution timeline in clean reverse-chronological order (newest first)
  const sortedItems = [...footprint.items].sort((a, b) => b.date.localeCompare(a.date));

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
            {onChangeReadingLanguage && (
              <LanguageToggle
                value={readingLanguage}
                onChange={onChangeReadingLanguage}
                variant="study"
              />
            )}
            <ThemeToggle compact />
            <button type="button" className="cb-nav-btn" onClick={onShareBook}>
              {uiCopy(readingLanguage).shareBook}
            </button>
            <button type="button" className="cb-nav-cta" onClick={onShareFootprint}>
              {isPt ? 'Compartilhar Minha Pegada' : 'Share My Footprint'}
            </button>
          </div>
        </div>
      </header>

      {shareFeedback && <div className="cover-share-toast">{shareFeedback}</div>}

      <main className="footprint-sheet">
        <div className="footprint-header">
          <p className="colophon-eyebrow">
            {isPt ? 'MINHA PEGADA' : 'MY FOOTPRINT'} · {book.owner.toUpperCase()} /{' '}
            {book.repo.toUpperCase()}
          </p>
          <h1 className="footprint-title">
            {isPt ? 'Sua contribuição para esta história.' : 'Your contribution to this story.'}
          </h1>
          <p className="footprint-intro">
            {resolveLocalizedText(footprint.relationshipSummary, readingLanguage)}
          </p>

          <div className="footprint-meta-row">
            <span>
              {isPt ? 'Livro:' : 'Book:'}{' '}
              <strong>{resolveLocalizedText(book.title, readingLanguage)}</strong>
            </span>
            <span>
              {isPt ? 'Período:' : 'Period:'} {footprint.period}
            </span>
            {footprint.isIllustrative && (
              <span className="provenance-pill provenance-illustrative_demo">
                {isPt
                  ? 'Prévia Ilustrativa · GitHub OAuth Pronto'
                  : 'Illustrative Preview · GitHub OAuth Ready'}
              </span>
            )}
          </div>

          {footprint.isIllustrative && oauthConfigured && (
            <div style={{ marginTop: 14 }}>
              <a href="/api/auth/github/start" className="ds-btn ds-btn-primary">
                {isPt ? 'Entrar com GitHub para Ver Suas Contribuições →' : 'Sign in with GitHub to View Your Contributions →'}
              </a>
            </div>
          )}
        </div>

        <hr className="ed-editorial-rule" />

        <section aria-label={isPt ? 'Linha do tempo de contribuições' : 'Contribution timeline'}>
          <h2 className="footprint-section-heading">
            {isPt ? 'Linha do Tempo de Contribuições' : 'Contribution Timeline'}
          </h2>
          <ol className="footprint-timeline">
            {sortedItems.map((item) => (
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
        </section>

        <footer className="footprint-collective-note">
          <p>
            {isPt ? (
              <>
                O Livro completo conta a história coletiva de{' '}
                <strong>
                  {book.owner}/{book.repo}
                </strong>
                . Minha Pegada coloca o seu trabalho em contexto ao lado de cada pessoa que ajudou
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
    </div>
  );
}
