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
  if (provenance === 'live_github') return 'LIVE GITHUB';
  if (provenance === 'cached_github') return 'CACHED GITHUB';
  return 'ILLUSTRATIVE DEMO';
}

function chunkBooksIntoTiers(books: LibraryBookSummary[], perTier = 7): LibraryBookSummary[][] {
  if (books.length === 0) return [[]];
  const tiers: LibraryBookSummary[][] = [];
  for (let i = 0; i < books.length; i += perTier) {
    tiers.push(books.slice(i, i + perTier));
  }
  return tiers;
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

  const shelfTiers = useMemo(() => chunkBooksIntoTiers(sortedBooks, 7), [sortedBooks]);

  const handleUnifiedSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const raw = commandInput.trim();
    if (!raw || isAnalyzing) return;

    // Smart detection: if user explicitly switched to @Profile mode OR typed "@username" without "/"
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

  const activeThemeLabel =
    LIBRARY_THEMES.find((t) => t.id === libraryTheme)?.name ?? 'Midnight Atelier';

  return (
    <div className="atelier-library-screen" data-library-theme={libraryTheme}>
      {/* Concept 03 — Midnight Atelier Top Bar */}
      <header className="atelier-top-bar">
        <div className="atelier-brand-group">
          <span className="atelier-brass-dot" aria-hidden="true" />
          <span className="atelier-brand-title">ATELIER LIBRARY</span>
          <span className="atelier-brand-sep" aria-hidden="true">/</span>
          {viewingProfile?.avatarUrl || authUser?.avatarUrl ? (
            <img
              src={viewingProfile?.avatarUrl ?? authUser?.avatarUrl}
              alt={viewingProfile?.login ?? authUser?.login ?? 'GitHub user'}
              className="atelier-mini-avatar"
            />
          ) : null}
          <span className="atelier-brand-user">
            @{viewingProfile?.login ?? authUser?.login ?? 'developer'}
          </span>
          {shelfSource === 'public-profile' && (
            <span className="shelf-mode-badge">Public Shelf</span>
          )}
          {shelfSource === 'my-github' && (
            <span className="shelf-mode-badge shelf-mode-personal">My GitHub</span>
          )}
        </div>

        <div className="atelier-top-actions">
          <button
            type="button"
            className="atelier-outline-btn"
            onClick={() => setShowThemeSettings((v) => !v)}
            aria-expanded={showThemeSettings}
          >
            Theme: {activeThemeLabel}
          </button>
          <button
            type="button"
            className="atelier-outline-btn"
            onClick={onShareLibrary}
          >
            Share
          </button>
          {authUser ? (
            <>
              <button
                type="button"
                className={`atelier-outline-btn ${shelfSource === 'my-github' ? 'is-active' : ''}`}
                onClick={() => void onLoadMyGitHubShelf()}
                disabled={isAnalyzing}
              >
                My Shelf
              </button>
              <button
                type="button"
                className="atelier-outline-btn"
                onClick={() => void onLogout()}
              >
                Sign Out
              </button>
            </>
          ) : (
            <button
              type="button"
              className="atelier-light-cta"
              onClick={() => setShowLoginModal(true)}
            >
              Sign in with GitHub
            </button>
          )}

          {showThemeSettings && (
            <div
              className="library-theme-popover atelier-theme-popover"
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
        </div>
      </header>

      {/* Unified Aligned Command Ribbon (Repo URL | @Profile) */}
      <section className="atelier-command-ribbon" aria-label="Analyze repository or explore public profile">
        <form className="atelier-command-shell" onSubmit={handleUnifiedSubmit}>
          <div className="atelier-mode-switch" role="group" aria-label="Input mode">
            <button
              type="button"
              className={`atelier-mode-btn ${commandMode === 'repo' ? 'is-active' : ''}`}
              aria-pressed={commandMode === 'repo'}
              onClick={() => setCommandMode('repo')}
            >
              Repo URL
            </button>
            <button
              type="button"
              className={`atelier-mode-btn ${commandMode === 'profile' ? 'is-active' : ''}`}
              aria-pressed={commandMode === 'profile'}
              onClick={() => setCommandMode('profile')}
            >
              @Profile
            </button>
          </div>

          <span className="atelier-command-prefix" aria-hidden="true">
            {commandMode === 'repo' ? 'github.com/' : '@'}
          </span>

          <input
            ref={commandInputRef}
            type="text"
            className="atelier-command-input"
            value={commandInput}
            onChange={(e) => setCommandInput(e.target.value)}
            placeholder={
              commandMode === 'repo'
                ? 'owner/repo or full URL to generate a book (e.g. reactjs/rfcs)'
                : 'username to browse their public repositories as a bookshelf'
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
            className="atelier-brass-cta"
            disabled={isAnalyzing || !commandInput.trim()}
          >
            {isAnalyzing
              ? 'Working…'
              : commandMode === 'repo'
                ? 'Generate / Open'
                : 'View Public Shelf'}
          </button>
        </form>

        {shelfSource !== 'local' && (
          <button
            type="button"
            className="atelier-outline-btn"
            onClick={onResetToDefaultLibrary}
          >
            Reset Shelf
          </button>
        )}
      </section>

      {shareFeedback && <div className="atelier-toast">{shareFeedback}</div>}

      {analyzeFailure && (
        <div className="atelier-error-wrap">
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

      {/* Spotlight "On the Reading Table" Hero Section */}
      {activePreview && (
        <section className="atelier-spotlight" aria-label="Selected publication spotlight">
          <button
            type="button"
            className="atelier-spotlight-book"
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
            <div className="atelier-spotlight-book-top">
              <span>
                {activePreview.owner}/{activePreview.repo}
              </span>
              <span>{activePreview.period}</span>
            </div>
            <div className="atelier-spotlight-book-art">
              <CoverArtwork
                motif={activePreview.visual.motif}
                accent={activePreview.visual.coverAccent}
                className="atelier-spotlight-artwork-svg"
              />
            </div>
            <div className="atelier-spotlight-book-bottom">
              <span className="atelier-spotlight-book-rule" aria-hidden="true" />
              <span className="atelier-spotlight-book-title">
                {resolveLocalizedText(activePreview.title)}
              </span>
              <span className="atelier-spotlight-book-sub">
                {resolveLocalizedText(activePreview.subtitle)}
              </span>
            </div>
          </button>

          <div className="atelier-spotlight-details">
            <div className="atelier-spotlight-eyebrow-row">
              <span className="atelier-spotlight-eyebrow">ON THE READING TABLE</span>
              {activePreview.isPrivate ? (
                <span className="provenance-pill provenance-private">
                  🔒 PRIVATE · ZERO DISK STORAGE
                </span>
              ) : (
                <span className={`provenance-pill provenance-${activePreview.provenance}`}>
                  {provenanceLabel(activePreview.provenance)}
                </span>
              )}
            </div>

            <h1 className="atelier-spotlight-title">
              {resolveLocalizedText(activePreview.title)}
            </h1>

            <p className="atelier-spotlight-copy">
              {resolveLocalizedText(activePreview.description)}
            </p>

            <div className="atelier-spotlight-chips">
              <span className="atelier-chip">{activePreview.primaryLanguage}</span>
              <span className="atelier-chip">{activePreview.period}</span>
              <span className="atelier-chip">
                {resolveLocalizedText(activePreview.userRelationship)}
              </span>
              {activePreview.userContributionsLabel && (
                <span className="atelier-chip">{activePreview.userContributionsLabel}</span>
              )}
            </div>

            <div className="atelier-spotlight-actions">
              <button
                type="button"
                className="atelier-light-cta atelier-light-cta-lg"
                onClick={() => onSelectBook(activePreview)}
              >
                {activePreview.isPrivate ? 'Authorize & Open →' : 'Inspect Publication →'}
              </button>
              <button
                type="button"
                className="atelier-outline-btn atelier-outline-btn-lg"
                onClick={onShareLibrary}
              >
                Share Shelf
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Multi-Tier Full-Width Dark-Brass Bookshelf (Zero Horizontal Scrollbar) */}
      <main className="atelier-archive-section" aria-label="Project books shelf">
        <div className="atelier-archive-header">
          <div className="atelier-archive-heading-group">
            <span className="atelier-archive-eyebrow">
              COLLECTION ARCHIVE · {books.length} {books.length === 1 ? 'VOLUME' : 'VOLUMES'}
            </span>
            <span className="atelier-archive-tagline">A lifetime in repositories.</span>
          </div>

          <div className="atelier-sort-tabs" role="group" aria-label="Arrange shelf">
            {(
              [
                ['recent', 'RECENT'],
                ['chronological', 'CHRONOLOGICAL'],
                ['category', 'CATEGORY'],
              ] as Array<[SortMode, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`atelier-sort-tab ${sortMode === id ? 'is-active' : ''}`}
                aria-pressed={sortMode === id}
                onClick={() => setSortMode(id)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="atelier-tiers-stack">
          {shelfTiers.map((tierBooks, tierIdx) => {
            const isLastTier = tierIdx === shelfTiers.length - 1;
            const globalOffset = tierIdx * 7;
            return (
              <div key={tierIdx} className="atelier-tier">
                <div className="atelier-tier-books">
                  {tierBooks.map((book, idxInTier) => {
                    const isSelected = activePreview?.id === book.id;
                    const volNum = String(globalOffset + idxInTier + 1).padStart(2, '0');

                    if (book.isPrivate) {
                      return (
                        <button
                          key={book.id}
                          type="button"
                          className={`atelier-faceout-book${isSelected ? ' is-active' : ''}`}
                          style={
                            {
                              '--book-cover': book.visual.coverColor,
                              '--book-spine': book.visual.spineColor,
                              '--book-text': book.visual.textColor,
                              '--book-accent': book.visual.coverAccent,
                            } as CSSProperties
                          }
                          onMouseEnter={() => setHoveredId(book.id)}
                          onFocus={() => setHoveredId(book.id)}
                          onClick={() => onSelectBook(book)}
                          aria-label={`Open ${resolveLocalizedText(book.title)} (${book.owner}/${book.repo})`}
                        >
                          <div className="atelier-faceout-top">
                            <span>🔒 PRIVATE</span>
                            <span>ZERO DISK</span>
                          </div>
                          <div className="atelier-faceout-bottom">
                            <span className="atelier-faceout-title">
                              {resolveLocalizedText(book.title)}
                            </span>
                            <span className="atelier-faceout-sub">
                              Click to authorize in-memory book
                            </span>
                          </div>
                        </button>
                      );
                    }

                    const spineHeight = Math.max(228, Math.min(286, book.visual.spineHeight - 38));
                    const spineWidth = Math.max(58, Math.min(74, book.visual.spineWidth + 12));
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
                        className={`atelier-spine${isSelected ? ' is-active' : ''}`}
                        style={spineStyle}
                        onMouseEnter={() => setHoveredId(book.id)}
                        onFocus={() => setHoveredId(book.id)}
                        onClick={() => onSelectBook(book)}
                        aria-label={`Open ${resolveLocalizedText(book.title)} (${book.owner}/${book.repo})`}
                      >
                        <span className="atelier-spine-num">{volNum}</span>
                        <span className="atelier-spine-title">
                          {resolveLocalizedText(book.title)}
                        </span>
                        <span className="atelier-spine-owner">{book.owner}</span>
                      </button>
                    );
                  })}

                  {isLastTier && (
                    <button
                      type="button"
                      className="atelier-add-slot"
                      onClick={() => commandInputRef.current?.focus()}
                    >
                      <div className="atelier-add-slot-copy">
                        <span className="atelier-add-slot-title">
                          Add any GitHub repository or public profile
                        </span>
                        <span className="atelier-add-slot-sub">
                          Public repos cache locally · Private repos stay 100% in memory
                        </span>
                      </div>
                      <span className="atelier-add-slot-pill">+ Add Book</span>
                    </button>
                  )}
                </div>

                <div className="atelier-brass-ledge" aria-hidden="true" />
                <div className="atelier-walnut-base" aria-hidden="true" />
              </div>
            );
          })}
        </div>
      </main>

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
