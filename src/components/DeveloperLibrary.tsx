import { useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import {
  LIBRARY_THEMES,
  type LibraryThemeId,
} from '../types/libraryTheme';
import {
  resolveLocalizedText,
  type LibraryBookSummary,
} from '../types/storybook';
import type { AnalyzeErrorResult, AuthUserProfile } from '../lib/storybookApi';
import { CoverArtwork } from './CoverArtwork';

type SortMode = 'recent' | 'chronological' | 'category';
type CommandMode = 'repo' | 'profile';

interface DeveloperLibraryProps {
  books: LibraryBookSummary[];
  libraryTheme: LibraryThemeId;
  isAnalyzing: boolean;
  analyzeFailure: AnalyzeErrorResult | null;
  shareFeedback: string | null;
  authUser: AuthUserProfile | null;
  oauthConfigured: boolean;
  viewingProfile: AuthUserProfile | null;
  shelfSource: 'local' | 'my-github' | 'public-profile';
  onChangeTheme: (theme: LibraryThemeId) => void;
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
  isAnalyzing,
  analyzeFailure,
  shareFeedback,
  authUser,
  oauthConfigured,
  viewingProfile,
  shelfSource,
  onChangeTheme,
  onSelectBook,
  onAnalyzeRepo,
  onShareLibrary,
  onLoadMyGitHubShelf,
  onExploreProfileShelf,
  onResetToDefaultLibrary,
  onLogout,
}: DeveloperLibraryProps) {
  const [sortMode, setSortMode] = useState<SortMode>('recent');
  const [commandMode, setCommandMode] = useState<CommandMode>('repo');
  const [commandInput, setCommandInput] = useState('');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [showThemeSettings, setShowThemeSettings] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const commandInputRef = useRef<HTMLInputElement | null>(null);

  const sortedBooks = useMemo(() => {
    const copy = [...books];
    if (sortMode === 'chronological') {
      copy.sort((a, b) => a.period.localeCompare(b.period));
    } else if (sortMode === 'category') {
      copy.sort((a, b) => a.visual.category.localeCompare(b.visual.category));
    } else {
      copy.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    }
    return copy;
  }, [books, sortMode]);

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
          <h1 className="study-brand-title">The Developer Library</h1>
          <p className="study-brand-sub">
            A lifetime in repositories.
            {viewingProfile ? (
              <span className="study-context-pill">@{viewingProfile.login} · Public Shelf</span>
            ) : authUser ? (
              <span className="study-context-pill study-context-personal">
                @{authUser.login} · {books.length} {books.length === 1 ? 'book' : 'books'}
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
            The Shelf
          </button>

          <button
            type="button"
            className="study-pill-btn"
            onClick={() => setShowThemeSettings((v) => !v)}
            aria-expanded={showThemeSettings}
          >
            Theme: Study
          </button>

          <button type="button" className="study-pill-btn" onClick={onShareLibrary}>
            Share Library
          </button>

          {authUser ? (
            <>
              <button
                type="button"
                className={`study-pill-btn ${shelfSource === 'my-github' ? 'is-active' : ''}`}
                onClick={() => void onLoadMyGitHubShelf()}
                disabled={isAnalyzing}
              >
                My GitHub
              </button>
              <button
                type="button"
                className="study-pill-btn"
                onClick={() => void onLogout()}
              >
                Sign Out
              </button>
            </>
          ) : (
            <button
              type="button"
              className="study-cta-pill"
              onClick={() => setShowLoginModal(true)}
            >
              Sign in with GitHub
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
              ? 'Analyzing…'
              : commandMode === 'repo'
                ? 'Create Book'
                : 'View Shelf'}
          </button>
        </form>

        <div className="study-sort-group" role="group" aria-label="Sort bookshelf">
          <span className="study-sort-label">SORT:</span>
          {(
            [
              ['recent', 'Recent'],
              ['chronological', 'Chronological'],
              ['category', 'Category'],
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
                      className={`study-book-spine${isSelected ? ' is-selected' : ''}`}
                      style={spineStyle}
                      onMouseEnter={() => setHoveredId(book.id)}
                      onFocus={() => setHoveredId(book.id)}
                      onClick={() => onSelectBook(book)}
                      aria-label={`Open ${resolveLocalizedText(book.title)} (${book.owner}/${book.repo})`}
                    >
                      {book.isPrivate ? (
                        <span className="study-spine-priv" title="Private repository">
                          PRIV
                        </span>
                      ) : (
                        <span className="study-spine-band" aria-hidden="true" />
                      )}
                      <span className="study-spine-title">
                        {resolveLocalizedText(book.title)}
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
                    <span className="study-empty-title">Space for your next repository</span>
                    <span className="study-empty-sub">
                      Paste any GitHub URL above or sign in to fill your shelf
                    </span>
                  </button>
                )}
              </div>

              <div className="study-walnut-ledge" aria-hidden="true" />
            </section>
          );
        })}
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
              aria-label={`Inspect ${resolveLocalizedText(activePreview.title)}`}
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
                  {resolveLocalizedText(activePreview.title)}
                </span>
                <span className="study-dock-cover-period">{activePreview.period}</span>
              </div>
            </button>

            <div className="study-dock-meta">
              <div className="study-dock-badges">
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
                {resolveLocalizedText(activePreview.title)}
              </h2>
              <p className="study-dock-desc">
                {resolveLocalizedText(activePreview.description)}
              </p>
              <p className="study-dock-rel">
                {resolveLocalizedText(activePreview.userRelationship)}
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
              {activePreview.isPrivate ? 'Authorize & Open →' : 'Inspect Publication →'}
            </button>
            <button
              type="button"
              className="study-pill-btn study-dock-secondary"
              onClick={onShareLibrary}
            >
              Share Shelf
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

            {!oauthConfigured && (
              <p className="editorial-modal-warning">
                Local server OAuth is not configured yet. Add{' '}
                <code>GITHUB_OAUTH_CLIENT_ID</code> and <code>GITHUB_OAUTH_CLIENT_SECRET</code> to
                your local <code>.env</code> (callback:{' '}
                <code>http://127.0.0.1:3002/api/auth/github/callback</code>), or switch to{' '}
                <strong>@Profile</strong> above to explore any public GitHub shelf without signing
                in.
              </p>
            )}

            <div className="editorial-modal-actions">
              <a
                href="/api/auth/github/start"
                className={`library-primary-btn ${!oauthConfigured ? 'is-disabled-link' : ''}`}
                aria-disabled={!oauthConfigured}
                onClick={(e) => {
                  if (!oauthConfigured) e.preventDefault();
                }}
              >
                Continue with GitHub OAuth →
              </a>
              <button
                type="button"
                className="library-ghost-btn"
                onClick={() => setShowLoginModal(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
