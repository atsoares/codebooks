import { useState, type CSSProperties } from 'react';
import {
  resolveLocalizedText,
  type BookVisualIdentity,
  type EvidenceClassification,
  type ReadingPerspective,
  type StoryPage,
} from '../types/storybook';

export interface PagePostItNote {
  eyebrow: string;
  body: string;
}

export interface PagePostItData {
  developerSlot: 0 | 1 | 2 | 3;
  productSlot: 0 | 1 | 2 | 3;
  developer: PagePostItNote;
  product: PagePostItNote;
}

interface EditorialPageViewProps {
  page: StoryPage | null;
  visual: BookVisualIdentity;
  side: 'left' | 'right';
  readingLanguage?: string;
  includeTestId?: boolean;
  onNavigateToPage?: (pageNumber: number) => void;
  postIt?: PagePostItData | null;
  highlightLens?: 'developer' | 'product' | null;
  activePerspective?: ReadingPerspective;
}

function classificationTag(c: EvidenceClassification): string {
  switch (c) {
    case 'verified_fact':
      return 'Verified Fact';
    case 'evidence_interpretation':
      return 'Interpretation';
    case 'editorial_summary':
      return 'Editorial Summary';
    case 'illustrative_demo':
      return 'Illustrative Demo';
  }
}

/**
 * Renders varied museum-grade editorial page layouts inside the Flipbook.
 * Every layout preserves generous whitespace, crisp typography, and source traceability.
 */
export function EditorialPageView({
  page,
  visual,
  side,
  readingLanguage = 'en',
  includeTestId = false,
  onNavigateToPage,
  postIt = null,
  highlightLens = null,
}: EditorialPageViewProps) {
  const [devExpanded, setDevExpanded] = useState(false);
  const [prodExpanded, setProdExpanded] = useState(false);

  const renderHighlightedLead = (text: string, lens: 'developer' | 'product' | null) => {
    if (!lens) return text;
    const tooltip =
      lens === 'developer'
        ? 'Developer insight — open the blue Dev Note post-it for details'
        : 'Product / Business insight — open the amber Product Note post-it for details';
    return (
      <mark
        className={`ed-highlighter ed-highlighter-${lens}`}
        data-highlight-lens={lens}
        data-tooltip={tooltip}
        title={tooltip}
      >
        {text}
      </mark>
    );
  };

  const accentVars = {
    '--page-accent': visual.accentInk,
    '--cover-accent': visual.coverAccent,
  } as CSSProperties;

  if (!page) {
    return (
      <div className={`ed-sheet ed-sheet-${side}`} style={accentVars}>
        <div className="ed-sheet-empty">
          <span className="ed-colophon-mark">❦</span>
        </div>
      </div>
    );
  }

  return (
    <article
      className={`ed-sheet ed-sheet-${side} ed-layout-${page.layout}`}
      style={accentVars}
      data-testid={includeTestId ? `story-page-${side}` : undefined}
    >
      {/* Quiet running header */}
      <header className="ed-sheet-header">
        <span className="ed-running-eyebrow">
          {page.eyebrow ? resolveLocalizedText(page.eyebrow, readingLanguage) : ''}
        </span>
        <span className={`ed-class-tag ed-class-${page.classification}`}>
          {classificationTag(page.classification)}
        </span>
      </header>

      {/* Main editorial body varying by page layout */}
      <div className="ed-sheet-body">
        {page.layout === 'opening' && (
          <div className="ed-opening-layout">
            <h1 className="ed-opening-title">
              {resolveLocalizedText(page.headline, readingLanguage)}
            </h1>
            {page.lead && (
              <p className="ed-opening-lead">
                {resolveLocalizedText(page.lead, readingLanguage)}
              </p>
            )}
            <hr className="ed-editorial-rule" />
            {page.body?.map((para, i) => (
              <p key={i} className="ed-body-para">
                {resolveLocalizedText(para, readingLanguage)}
              </p>
            ))}
          </div>
        )}

        {page.layout === 'table-of-contents' && (
          <div className="ed-toc-layout">
            <h2 className="ed-page-heading">
              {resolveLocalizedText(page.headline, readingLanguage)}
            </h2>
            {page.lead && (
              <p className="ed-page-lead">
                {renderHighlightedLead(
                  resolveLocalizedText(page.lead, readingLanguage),
                  highlightLens
                )}
              </p>
            )}
            <ol className="ed-toc-list">
              {page.tocEntries?.map((entry) => {
                const titleText = resolveLocalizedText(entry.title, readingLanguage);
                return (
                  <li key={entry.chapterId} className="ed-toc-item">
                    <button
                      type="button"
                      className="ed-toc-link"
                      data-toc-page={entry.startPageNumber}
                      aria-label={`Go to Chapter ${entry.chapterNumber}: ${titleText}, page ${entry.startPageNumber}`}
                      onClick={() => onNavigateToPage?.(entry.startPageNumber)}
                    >
                      <span className="ed-toc-num">{entry.chapterNumber}</span>
                      <div className="ed-toc-info">
                        <span className="ed-toc-title">{titleText}</span>
                        <span className="ed-toc-period">{entry.period}</span>
                      </div>
                      <span className="ed-toc-page">p. {entry.startPageNumber}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        {page.layout === 'reader-orientation' && page.orientation && (
          <div className="ed-orientation-layout">
            <h2 className="ed-page-heading">
              {resolveLocalizedText(page.headline, readingLanguage)}
            </h2>
            {page.lead && (
              <p className="ed-page-lead">
                {renderHighlightedLead(
                  resolveLocalizedText(page.lead, readingLanguage),
                  highlightLens
                )}
              </p>
            )}
            <div className="ed-orientation-grid">
              <div className="ed-orientation-block">
                <div className="ed-decision-label">Intended Audience</div>
                <p className="ed-body-para">
                  {resolveLocalizedText(page.orientation.audience, readingLanguage)}
                </p>
              </div>
              <div className="ed-orientation-block">
                <div className="ed-decision-label">Prerequisites</div>
                <p className="ed-body-para">
                  {resolveLocalizedText(page.orientation.prerequisites, readingLanguage)}
                </p>
              </div>
              {page.orientation.learningOutcomes.length > 0 && (
                <div className="ed-orientation-block">
                  <div className="ed-decision-label">What You Will Explore</div>
                  <ul className="ed-clean-list">
                    {page.orientation.learningOutcomes.map((item, idx) => (
                      <li key={idx}>{resolveLocalizedText(item, readingLanguage)}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <div className="ed-orientation-freshness">
              <span>Latest verified evidence: {page.orientation.latestEvidenceDate}</span>
            </div>
          </div>
        )}

        {page.layout === 'reference-index' && (
          <div className="ed-ref-layout">
            <h2 className="ed-page-heading">
              {resolveLocalizedText(page.headline, readingLanguage)}
            </h2>
            {page.lead && (
              <p className="ed-page-lead">
                {renderHighlightedLead(
                  resolveLocalizedText(page.lead, readingLanguage),
                  highlightLens
                )}
              </p>
            )}
            <ol className="ed-ref-list">
              {page.referenceIndex?.map((ref, idx) => (
                <li key={ref.id} className="ed-ref-item">
                  <span className="ed-ref-num">{String(idx + 1).padStart(2, '0')}</span>
                  <a
                    href={ref.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ed-ref-link"
                  >
                    <span className="ed-ref-label">{ref.label}</span>
                    <span className="ed-ref-meta">
                      {ref.kind.replace('_', ' ')}
                      {ref.date ? ` · ${ref.date}` : ''} ↗
                    </span>
                  </a>
                </li>
              ))}
            </ol>
          </div>
        )}

        {page.layout === 'chapter-opening' && (
          <div className="ed-chapter-opening">
            <span className="ed-chapter-numeral">{page.chapterNumber ?? '01'}</span>
            <hr className="ed-editorial-rule" />
            <h2 className="ed-chapter-title">
              {resolveLocalizedText(page.headline, readingLanguage)}
            </h2>
            {page.lead && (
              <p className="ed-chapter-lead">
                {renderHighlightedLead(
                  resolveLocalizedText(page.lead, readingLanguage),
                  highlightLens
                )}
              </p>
            )}
          </div>
        )}

        {page.layout === 'timeline' && (
          <div className="ed-timeline-layout">
            <h2 className="ed-page-heading">
              {resolveLocalizedText(page.headline, readingLanguage)}
            </h2>
            {page.lead && (
              <p className="ed-page-lead">
                {renderHighlightedLead(
                  resolveLocalizedText(page.lead, readingLanguage),
                  highlightLens
                )}
              </p>
            )}
            <div className="ed-timeline-rail">
              {page.timelineEvents?.map((ev, idx) => (
                <div key={idx} className="ed-timeline-item">
                  <span className="ed-timeline-date">{ev.date}</span>
                  <div className="ed-timeline-content">
                    <div className="ed-timeline-title">
                      {resolveLocalizedText(ev.title, readingLanguage)}
                    </div>
                    <p className="ed-timeline-detail">
                      {resolveLocalizedText(ev.detail, readingLanguage)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {page.layout === 'decision' && page.decision && (
          <div className="ed-decision-layout">
            <h2 className="ed-page-heading">
              {resolveLocalizedText(page.headline, readingLanguage)}
            </h2>
            <div className="ed-decision-card">
              <div className="ed-decision-label">Question / Proposal</div>
              <p className="ed-decision-question">
                {resolveLocalizedText(page.decision.question, readingLanguage)}
              </p>

              <div className="ed-decision-label">Context</div>
              <p className="ed-body-para">
                {resolveLocalizedText(page.decision.context, readingLanguage)}
              </p>

              {page.decision.alternatives.length > 0 && (
                <>
                  <div className="ed-decision-label">Alternatives & Paths</div>
                  <ul className="ed-clean-list">
                    {page.decision.alternatives.map((alt, i) => (
                      <li key={i}>{resolveLocalizedText(alt, readingLanguage)}</li>
                    ))}
                  </ul>
                </>
              )}

              <div className="ed-decision-label">Recorded Outcome</div>
              <p className="ed-decision-outcome">
                {resolveLocalizedText(page.decision.outcome, readingLanguage)}
              </p>
            </div>
          </div>
        )}

        {page.layout === 'discussion' && (
          <div className="ed-discussion-layout">
            <h2 className="ed-page-heading">
              {resolveLocalizedText(page.headline, readingLanguage)}
            </h2>
            {page.lead && (
              <p className="ed-page-lead">
                {renderHighlightedLead(
                  resolveLocalizedText(page.lead, readingLanguage),
                  highlightLens
                )}
              </p>
            )}
            <div className="ed-discussion-list">
              {page.discussions?.map((disc, i) => (
                <blockquote key={i} className="ed-discussion-quote">
                  <p className="ed-quote-text">&ldquo;{disc.originalQuote}&rdquo;</p>
                  <footer className="ed-quote-meta">
                    <span>@{disc.author}</span> ·{' '}
                    <span>{resolveLocalizedText(disc.context, readingLanguage)}</span>
                  </footer>
                </blockquote>
              ))}
            </div>
          </div>
        )}

        {page.layout === 'evolution' && page.evolution && (
          <div className="ed-evolution-layout">
            <h2 className="ed-page-heading">
              {resolveLocalizedText(page.headline, readingLanguage)}
            </h2>
            <div className="ed-evolution-pair">
              <div className="ed-evolution-box">
                <div className="ed-decision-label">
                  {resolveLocalizedText(page.evolution.beforeLabel, readingLanguage)}
                </div>
                <p className="ed-body-para">
                  {resolveLocalizedText(page.evolution.beforeText, readingLanguage)}
                </p>
              </div>
              <div className="ed-evolution-box ed-evolution-after">
                <div className="ed-decision-label">
                  {resolveLocalizedText(page.evolution.afterLabel, readingLanguage)}
                </div>
                <p className="ed-body-para">
                  {resolveLocalizedText(page.evolution.afterText, readingLanguage)}
                </p>
              </div>
            </div>
            <p className="ed-evolution-note">
              {resolveLocalizedText(page.evolution.whyItChanged, readingLanguage)}
            </p>
          </div>
        )}

        {page.layout === 'people' && (
          <div className="ed-people-layout">
            <h2 className="ed-page-heading">
              {resolveLocalizedText(page.headline, readingLanguage)}
            </h2>
            {page.lead && (
              <p className="ed-page-lead">
                {renderHighlightedLead(
                  resolveLocalizedText(page.lead, readingLanguage),
                  highlightLens
                )}
              </p>
            )}
            <ul className="ed-people-grid">
              {page.contributors?.map((person) => {
                const profileHref =
                  person.profileUrl || `https://github.com/${encodeURIComponent(person.login)}`;
                return (
                  <li key={person.login} className="ed-person-row">
                    <span className="ed-person-monogram" aria-hidden="true">
                      {person.login.slice(0, 2).toUpperCase()}
                    </span>
                    <div className="ed-person-details">
                      <a
                        href={profileHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ed-person-login ed-person-link"
                        title={`Open @${person.login} on GitHub`}
                      >
                        @{person.login} ↗
                      </a>
                      <span className="ed-person-role">
                        {resolveLocalizedText(person.roleLabel, readingLanguage)}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {(page.layout === 'narrative' ||
          page.layout === 'technical' ||
          page.layout === 'closing') && (
          <div className={`ed-${page.layout}-layout`}>
            <h2 className="ed-page-heading">
              {resolveLocalizedText(page.headline, readingLanguage)}
            </h2>
            {page.lead && (
              <p className="ed-page-lead">
                {renderHighlightedLead(
                  resolveLocalizedText(page.lead, readingLanguage),
                  highlightLens
                )}
              </p>
            )}
            {page.body?.map((para, i) => (
              <p key={i} className="ed-body-para">
                {resolveLocalizedText(para, readingLanguage)}
              </p>
            ))}
            {page.codeSnippet && (
              <figure className="ed-code-figure">
                <figcaption className="ed-code-caption">
                  {resolveLocalizedText(page.codeSnippet.caption, readingLanguage)}
                </figcaption>
                <pre className="ed-code-block">
                  <code>{page.codeSnippet.code}</code>
                </pre>
              </figure>
            )}
          </div>
        )}
      </div>

      {/* Dual Physical Post-It Margin Notes stuck directly onto this page in distinct positions */}
      {postIt && (
        <>
          <aside
            className={`page-postit page-postit-${side} page-postit-slot-${postIt.developerSlot}`}
            data-postit-page={page.pageNumber}
            data-perspective="developer"
            data-expanded={devExpanded ? 'true' : 'false'}
            data-testid={includeTestId ? 'perspective-postit-developer' : undefined}
            aria-label="Developer perspective margin note"
          >
            <button
              type="button"
              className="page-postit-tab"
              data-postit-action="open"
              onClick={() => setDevExpanded(true)}
              aria-label="Expand Developer margin note"
            >
              <span className="page-postit-tab-fold" aria-hidden="true" />
              <span className="page-postit-tab-label">Dev Note</span>
            </button>

            <div className="page-postit-card">
              <div className="postit-tape" aria-hidden="true" />
              <div className="postit-header">
                <span className="postit-badge">Developer Lens</span>
                <div className="postit-actions">
                  <button
                    type="button"
                    className="postit-mini-btn"
                    data-postit-action="close"
                    onClick={() => setDevExpanded(false)}
                    aria-label="Close Developer margin note"
                    title="Fold note back to tab"
                  >
                    –
                  </button>
                </div>
              </div>
              <div className="postit-eyebrow">{postIt.developer.eyebrow}</div>
              <p className="postit-body">{postIt.developer.body}</p>
              <div className="postit-corner-curl" aria-hidden="true" />
            </div>
          </aside>

          <aside
            className={`page-postit page-postit-${side} page-postit-slot-${postIt.productSlot}`}
            data-postit-page={page.pageNumber}
            data-perspective="product"
            data-expanded={prodExpanded ? 'true' : 'false'}
            data-testid={includeTestId ? 'perspective-postit-product' : undefined}
            aria-label="Product and Business perspective margin note"
          >
            <button
              type="button"
              className="page-postit-tab"
              data-postit-action="open"
              onClick={() => setProdExpanded(true)}
              aria-label="Expand Product and Business margin note"
            >
              <span className="page-postit-tab-fold" aria-hidden="true" />
              <span className="page-postit-tab-label">Product Note</span>
            </button>

            <div className="page-postit-card">
              <div className="postit-tape" aria-hidden="true" />
              <div className="postit-header">
                <span className="postit-badge">Product / Business Lens</span>
                <div className="postit-actions">
                  <button
                    type="button"
                    className="postit-mini-btn"
                    data-postit-action="close"
                    onClick={() => setProdExpanded(false)}
                    aria-label="Close Product and Business margin note"
                    title="Fold note back to tab"
                  >
                    –
                  </button>
                </div>
              </div>
              <div className="postit-eyebrow">{postIt.product.eyebrow}</div>
              <p className="postit-body">{postIt.product.body}</p>
              <div className="postit-corner-curl" aria-hidden="true" />
            </div>
          </aside>
        </>
      )}

      {/* Footer: Source Evidence Links + Page Number */}
      <footer className="ed-sheet-footer">
        <div className="ed-evidence-strip">
          {page.evidence.slice(0, 2).map((ev) => (
            <a
              key={ev.id}
              href={ev.url}
              target="_blank"
              rel="noopener noreferrer"
              className="ed-evidence-link"
              title={ev.note ? resolveLocalizedText(ev.note, readingLanguage) : ev.label}
            >
              ↗ {ev.label}
            </a>
          ))}
        </div>
        <span className="ed-page-num">{page.pageNumber}</span>
      </footer>
    </article>
  );
}
