import { useRef, type CSSProperties } from 'react';
import { downloadStoryBookMarkdown } from '../lib/exportBookMarkdown';
import { resolveLocalizedText, type StoryBook } from '../types/storybook';
import type { BookOriginRect } from './BookOpenCloseStage';
import { CoverArtwork } from './CoverArtwork';

interface ProjectBookCoverProps {
  book: StoryBook;
  isRefreshingLive: boolean;
  shareFeedback: string | null;
  activeShareToken?: string | null;
  onOpenBook: (originRect?: BookOriginRect | null) => void;
  onRefreshFromGitHub: () => Promise<void>;
  onShareBook: () => void;
  onRevokeShare?: () => void;
  onBackToLibrary: () => void;
}

export function ProjectBookCover({
  book,
  isRefreshingLive,
  shareFeedback,
  activeShareToken = null,
  onOpenBook,
  onRefreshFromGitHub,
  onShareBook,
  onRevokeShare,
  onBackToLibrary,
}: ProjectBookCoverProps) {
  const bookButtonRef = useRef<HTMLButtonElement | null>(null);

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

  const provenanceText = book.isRedactedShare
    ? '🔒 Private Edition · Links Disabled'
    : book.isPrivate
      ? '🔒 Private Repo · Zero Disk Storage'
      : book.provenance === 'live_github'
        ? 'Verified Live GitHub Analysis'
        : book.provenance === 'cached_github'
          ? 'Cached Live GitHub Analysis'
          : 'Illustrative Prototype Edition';

  return (
    <div className="cover-screen">
      <div className="cover-screen-top">
        <button type="button" className="editorial-link-btn" onClick={onBackToLibrary}>
          ← Back to Library
        </button>

        <div className="cover-screen-top-actions">
          <span className={`provenance-pill provenance-${book.provenance}`}>
            {provenanceText}
          </span>
          {activeShareToken && onRevokeShare && (
            <button
              type="button"
              className="editorial-link-btn"
              onClick={onRevokeShare}
            >
              Revoke Share Link
            </button>
          )}
          {!book.isRedactedShare && (
            <button type="button" className="editorial-link-btn" onClick={onShareBook}>
              {book.isPrivate ? 'Share Private Book' : 'Share Book'}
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
            aria-label={`Open ${resolveLocalizedText(book.title)}`}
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
                  {resolveLocalizedText(book.title)}
                </h1>
                <p className="coffee-table-subtitle">
                  {resolveLocalizedText(book.subtitle)}
                </p>
              </div>
            </div>
          </button>
        </div>

        {/* Discreet Editorial Colophon & Actions */}
        <section className="cover-colophon" aria-label="Publication introduction">
          <p className="colophon-eyebrow">
            PROJECT PUBLICATION · {book.owner.toUpperCase()} / {book.repo.toUpperCase()}
          </p>
          <h2 className="colophon-title">{resolveLocalizedText(book.title)}</h2>
          <p className="colophon-subtitle">{resolveLocalizedText(book.subtitle)}</p>

          <p className="colophon-description">
            {resolveLocalizedText(book.description)}
          </p>

          <div className="colophon-provenance-box">
            <strong>Source & Credibility:</strong>{' '}
            {resolveLocalizedText(book.provenanceNote)}
          </div>

          <dl className="colophon-facts">
            <div>
              <dt>Evidence Analyzed</dt>
              <dd>
                {book.provenance === 'illustrative_demo'
                  ? 'Curated illustrative dataset (click Analyze Live below for real GitHub evidence)'
                  : `${book.evidenceSummary.pullRequestsAnalyzed} PRs · ${book.evidenceSummary.issuesAnalyzed} issues · ${book.evidenceSummary.commitsAnalyzed} commits · ${book.evidenceSummary.releasesAnalyzed} releases`}
              </dd>
            </div>
            <div>
              <dt>Collective Contributors</dt>
              <dd>
                {book.contributors.length > 0
                  ? book.contributors
                      .slice(0, 5)
                      .map((c) => `@${c.login}`)
                      .join(', ')
                  : 'Public GitHub contributors'}
              </dd>
            </div>
            <div>
              <dt>Language Architecture</dt>
              <dd>
                Source: <code>{book.sourceLanguage}</code> · Edition:{' '}
                <code>{book.bookLanguage}</code> (multilingual-ready)
              </dd>
            </div>
            {book.livingBook && (
              <div>
                <dt>Living Edition</dt>
                <dd>
                  Edition {book.livingBook.editionNumber} · Indexed {book.livingBook.lastIndexedAt}
                  {book.livingBook.lastIndexedSha !== 'unknown'
                    ? ` (${book.livingBook.lastIndexedSha.slice(0, 7)})`
                    : ''}
                </dd>
              </div>
            )}
            {book.qualityReport && (
              <div>
                <dt>Editorial Quality Gate</dt>
                <dd>
                  {book.qualityReport.passed ? 'Passed' : 'Needs Review'} (
                  {book.qualityReport.score}/100)
                  {book.latestEvidenceDate
                    ? ` · Evidence verified through ${book.latestEvidenceDate}`
                    : ''}
                </dd>
              </div>
            )}
          </dl>

          <div className="colophon-actions">
            <button type="button" className="editorial-primary-btn" onClick={handleTriggerOpen}>
              Open Book →
            </button>
            {!book.isRedactedShare && (
              <button
                type="button"
                className="editorial-secondary-btn"
                disabled={isRefreshingLive}
                onClick={() => void onRefreshFromGitHub()}
              >
                {isRefreshingLive
                  ? 'Fetching Live GitHub…'
                  : book.provenance === 'illustrative_demo'
                    ? 'Analyze Live from GitHub'
                    : 'Refresh Live from GitHub'}
              </button>
            )}
            <button
              type="button"
              className="editorial-secondary-btn"
              onClick={() => downloadStoryBookMarkdown(book, 'developer')}
              title="Experimental evaluation export: download full book text as Markdown"
            >
              Export .md (Eval)
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
