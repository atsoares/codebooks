import { useMemo, useState, type CSSProperties, type FormEvent } from 'react';
import {
  LIBRARY_THEMES,
  type LibraryThemeId,
} from '../types/libraryTheme';
import {
  resolveLocalizedText,
  type LibraryBookSummary,
} from '../types/storybook';
import type { AnalyzeErrorResult } from '../lib/storybookApi';
import { CoverArtwork } from './CoverArtwork';

type SortMode = 'recent' | 'chronological' | 'category';

interface DeveloperLibraryProps {
  books: LibraryBookSummary[];
  libraryTheme: LibraryThemeId;
  isAnalyzing: boolean;
  analyzeFailure: AnalyzeErrorResult | null;
  shareFeedback: string | null;
  onChangeTheme: (theme: LibraryThemeId) => void;
  onSelectBook: (book: LibraryBookSummary) => void;
  onAnalyzeRepo: (url: string, useIllustrativeFallback?: boolean) => Promise<void>;
  onShareLibrary: () => void;
}

function provenanceLabel(provenance: LibraryBookSummary['provenance']): string {
  if (provenance === 'live_github') return 'Live GitHub Analysis';
  if (provenance === 'cached_github') return 'Cached GitHub Analysis';
  return 'Illustrative Demo';
}

export function DeveloperLibrary({
  books,
  libraryTheme,
  isAnalyzing,
  analyzeFailure,
  shareFeedback,
  onChangeTheme,
  onSelectBook,
  onAnalyzeRepo,
  onShareLibrary,
}: DeveloperLibraryProps) {
  const [sortMode, setSortMode] = useState<SortMode>('recent');
  const [repoUrlInput, setRepoUrlInput] = useState('');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [showThemeSettings, setShowThemeSettings] = useState(false);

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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!repoUrlInput.trim() || isAnalyzing) return;
    await onAnalyzeRepo(repoUrlInput.trim());
  };

  return (
    <div className="library-screen" data-library-theme={libraryTheme}>
      {/* Editorial Header */}
      <header className="library-header">
        <div className="library-header-left">
          <p className="library-eyebrow">YOUR DEVELOPER LIBRARY</p>
          <h1 className="library-headline">A lifetime in repositories.</h1>
          <p className="library-subcopy">
            A collection of projects, ideas, decisions and things you helped build.
          </p>
        </div>

        <div className="library-header-meta">
          <div className="library-identity">
            <span className="library-avatar" aria-hidden="true">
              GH
            </span>
            <div>
              <div className="library-username">@developer</div>
              <div className="library-stats">
                {books.length} {books.length === 1 ? 'book' : 'books'} · 2015–2026
              </div>
            </div>
          </div>

          <div className="library-header-actions">
            <button
              type="button"
              className="library-ghost-btn"
              onClick={() => setShowThemeSettings((v) => !v)}
              aria-expanded={showThemeSettings}
            >
              Library Theme
            </button>
            <button
              type="button"
              className="library-ghost-btn"
              onClick={onShareLibrary}
            >
              Share Library
            </button>
          </div>

          {showThemeSettings && (
            <div className="library-theme-popover" role="dialog" aria-label="Library Theme Settings">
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

      {shareFeedback && <div className="library-toast">{shareFeedback}</div>}

      {/* Dynamic GitHub Repository URL Input (Live GitHub API Primary) */}
      <section className="library-ingest-bar" aria-label="Analyze any public GitHub repository">
        <form className="library-ingest-form" onSubmit={handleSubmit}>
          <input
            type="text"
            className="library-url-input"
            value={repoUrlInput}
            onChange={(e) => setRepoUrlInput(e.target.value)}
            placeholder="Paste any public GitHub repository URL (e.g. https://github.com/reactjs/rfcs)"
            aria-label="GitHub repository URL"
            disabled={isAnalyzing}
          />
          <button
            type="submit"
            className="library-primary-btn"
            disabled={isAnalyzing || !repoUrlInput.trim()}
          >
            {isAnalyzing ? 'Analyzing GitHub…' : 'Create Book from GitHub'}
          </button>
        </form>

        {analyzeFailure && (
          <div className="library-error-banner" role="alert">
            <span>{analyzeFailure.error}</span>
            {analyzeFailure.hasIllustrativeFallback && analyzeFailure.owner && analyzeFailure.repo && (
              <button
                type="button"
                className="library-fallback-btn"
                onClick={() =>
                  void onAnalyzeRepo(
                    `${analyzeFailure.owner}/${analyzeFailure.repo}`,
                    true
                  )
                }
              >
                Open Curated Illustrative Demo Instead
              </button>
            )}
          </div>
        )}
      </section>

      {/* Secondary Sort / Filter Bar */}
      <div className="library-controls" role="group" aria-label="Organize books">
        <span className="library-controls-label">Arrange shelf:</span>
        {(
          [
            ['recent', 'Recently Updated'],
            ['chronological', 'Chronological'],
            ['category', 'Category'],
          ] as Array<[SortMode, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className="library-filter-btn"
            aria-pressed={sortMode === id}
            onClick={() => setSortMode(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Main Gallery: Physical Bookshelf Spines + Focused Editorial Book Preview */}
      <main className="library-gallery-stage">
        <section className="bookshelf-stage" aria-label="Project books shelf">
          <div className="bookshelf-row">
            {sortedBooks.map((book) => {
              const isSelected = activePreview?.id === book.id;
              const spineStyle = {
                '--spine-bg': book.visual.spineColor,
                '--spine-text': book.visual.textColor,
                '--spine-accent': book.visual.coverAccent,
                height: `${book.visual.spineHeight}px`,
                width: `${book.visual.spineWidth}px`,
              } as CSSProperties;

              return (
                <button
                  key={book.id}
                  type="button"
                  className={`book-spine${isSelected ? ' is-active' : ''}`}
                  style={spineStyle}
                  onMouseEnter={() => setHoveredId(book.id)}
                  onFocus={() => setHoveredId(book.id)}
                  onClick={() => onSelectBook(book)}
                  aria-label={`Open ${resolveLocalizedText(book.title)} (${book.owner}/${book.repo})`}
                >
                  <span className="book-spine-band" aria-hidden="true" />
                  <span className="book-spine-title">
                    {resolveLocalizedText(book.title)}
                  </span>
                  <span className="book-spine-owner">{book.owner}</span>
                </button>
              );
            })}
          </div>
          <div className="bookshelf-ledge" aria-hidden="true" />
        </section>

        {/* Discreet Hover / Selected Book Editorial Inspector */}
        {activePreview && (
          <aside className="library-preview-panel" aria-label="Selected book details">
            <button
              type="button"
              className="preview-mini-cover"
              style={
                {
                  '--book-cover': activePreview.visual.coverColor,
                  '--book-text': activePreview.visual.textColor,
                  '--book-accent': activePreview.visual.coverAccent,
                } as CSSProperties
              }
              onClick={() => onSelectBook(activePreview)}
            >
              <span className="mini-cover-repo">
                {activePreview.owner}/{activePreview.repo}
              </span>
              <CoverArtwork
                motif={activePreview.visual.motif}
                accent={activePreview.visual.coverAccent}
                className="mini-cover-art"
              />
              <span className="mini-cover-title">
                {resolveLocalizedText(activePreview.title)}
              </span>
            </button>

            <div className="preview-meta">
              <div className="preview-provenance-row">
                <span className={`provenance-pill provenance-${activePreview.provenance}`}>
                  {provenanceLabel(activePreview.provenance)}
                </span>
                <span className="preview-period">{activePreview.period}</span>
              </div>

              <h2 className="preview-title">
                {resolveLocalizedText(activePreview.title)}
              </h2>
              <p className="preview-subtitle">
                {resolveLocalizedText(activePreview.subtitle)}
              </p>
              <p className="preview-relationship">
                {resolveLocalizedText(activePreview.userRelationship)}
                {activePreview.userContributionsLabel
                  ? ` · ${activePreview.userContributionsLabel}`
                  : ''}
              </p>

              <div className="preview-actions">
                <button
                  type="button"
                  className="library-primary-btn"
                  onClick={() => onSelectBook(activePreview)}
                >
                  Inspect Publication →
                </button>
              </div>
            </div>
          </aside>
        )}
      </main>
    </div>
  );
}
