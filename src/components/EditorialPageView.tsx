import type { CSSProperties } from 'react';
import { classificationLabel, uiCopy } from '../lib/i18n';
import {
  resolveLocalizedText,
  type BookVisualIdentity,
  type EditorialBookPart,
  type StoryPage,
} from '../types/storybook';

const PART_ORDER: EditorialBookPart[] = ['architecture', 'features', 'decisions', 'gotchas'];

function inferPart(category: string, part?: EditorialBookPart): EditorialBookPart {
  if (part) return part;
  if (category === 'engineering_challenges' || category === 'unshipped') return 'gotchas';
  if (category === 'technical_decisions' || category === 'decisions') return 'decisions';
  if (
    category === 'product_evolution' ||
    category === 'feature_histories' ||
    category === 'community_collaboration' ||
    category === 'evolution' ||
    category === 'people'
  ) {
    return 'features';
  }
  return 'architecture';
}

function partHeadingLabel(part: EditorialBookPart, lang: string): string {
  const isPt = lang === 'pt-BR';
  switch (part) {
    case 'architecture':
      return isPt ? 'I · ARQUITETURA & CONCEITOS' : 'I · ARCHITECTURE & CONCEPTS';
    case 'features':
      return isPt ? 'II · FEATURES & EVOLUÇÃO' : 'II · FEATURES & EVOLUTION';
    case 'decisions':
      return isPt ? 'III · DECISÕES & TRADE-OFFS' : 'III · DECISIONS & TRADE-OFFS';
    case 'gotchas':
      return isPt ? 'IV · GOTCHAS & LIÇÕES' : 'IV · GOTCHAS & LESSONS';
  }
}

export interface PageMarginInsight {
  lens: 'developer' | 'product';
  badge: string;
  text: string;
}

interface EditorialPageViewProps {
  page: StoryPage | null;
  visual: BookVisualIdentity;
  side: 'left' | 'right';
  readingLanguage?: string;
  includeTestId?: boolean;
  onNavigateToPage?: (pageNumber: number) => void;
  marginInsight?: PageMarginInsight | null;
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
  marginInsight = null,
}: EditorialPageViewProps) {
  const renderHighlightedLead = (text: string, insight: PageMarginInsight | null) => {
    if (!insight) return text;
    return (
      <mark
        className={`ed-highlighter ed-highlighter-${insight.lens}`}
        data-highlight-lens={insight.lens}
        data-testid={includeTestId ? `margin-highlight-${insight.lens}` : undefined}
        tabIndex={0}
      >
        {text}
        <span className="ed-margin-tooltip" role="tooltip">
          <span className="ed-margin-tooltip-badge">{insight.badge}</span>
          <span className="ed-margin-tooltip-body">{insight.text}</span>
        </span>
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
          {classificationLabel(page.classification, readingLanguage)}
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
            {page.architectureFlow && page.architectureFlow.length >= 2 && (
              <div
                className="ed-arch-flow"
                aria-label={readingLanguage === 'pt-BR' ? 'Diagrama de camadas' : 'Architecture layer flow'}
              >
                {page.architectureFlow.map((node, idx) => (
                  <div key={`${node}-${idx}`} className="ed-arch-flow-step">
                    <span className="ed-arch-node">{node}</span>
                    {idx < page.architectureFlow!.length - 1 && (
                      <span className="ed-arch-arrow" aria-hidden="true">
                        →
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
            {page.body?.map((para, i) => (
              <p key={i} className="ed-body-para">
                {resolveLocalizedText(para, readingLanguage)}
              </p>
            ))}
            {page.editorialCallouts && page.editorialCallouts.length > 0 && (
              <div className="ed-callout-stack">
                {page.editorialCallouts.map((callout, idx) => (
                  <aside
                    key={idx}
                    className={`ed-oreilly-callout ed-oreilly-${callout.kind}`}
                  >
                    <div className="ed-oreilly-callout-head">
                      <span className="ed-oreilly-tag">
                        {callout.kind === 'tip'
                          ? 'TIP'
                          : callout.kind === 'warning'
                            ? 'WARNING'
                            : 'NOTE'}
                      </span>
                      <span className="ed-oreilly-title">
                        {resolveLocalizedText(callout.title, readingLanguage)}
                      </span>
                    </div>
                    <p className="ed-oreilly-body">
                      {resolveLocalizedText(callout.body, readingLanguage)}
                    </p>
                  </aside>
                ))}
              </div>
            )}
          </div>
        )}

        {page.layout === 'table-of-contents' && (() => {
          const entries = page.tocEntries ?? [];
          // Render 4-Part section headers ONLY when entries are already in monotonic Part order
          // (all newly generated books are sorted by Part before numbering). Never scramble
          // chapter numbers or page numbers on legacy cached books!
          const partRank: Record<EditorialBookPart, number> = {
            architecture: 0,
            features: 1,
            decisions: 2,
            gotchas: 3,
          };
          let isMonotonicByPart = entries.length > 0;
          let maxRankSeen = -1;
          for (const e of entries) {
            const r = partRank[inferPart(e.category, e.part)];
            if (r < maxRankSeen) {
              isMonotonicByPart = false;
              break;
            }
            maxRankSeen = r;
          }

          const renderEntryRow = (entry: NonNullable<StoryPage['tocEntries']>[number]) => {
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
          };

          return (
            <div className="ed-toc-layout">
              <h2 className="ed-page-heading">
                {resolveLocalizedText(page.headline, readingLanguage)}
              </h2>
              {page.lead && (
                <p className="ed-page-lead">
                  {renderHighlightedLead(
                    resolveLocalizedText(page.lead, readingLanguage),
                    marginInsight
                  )}
                </p>
              )}
              <div className="ed-toc-grouped">
                {isMonotonicByPart ? (
                  PART_ORDER.map((partKey) => {
                    const items = entries.filter(
                      (e) => inferPart(e.category, e.part) === partKey
                    );
                    if (items.length === 0) return null;
                    return (
                      <div key={partKey} className="ed-toc-part-group">
                        <div className={`ed-toc-part-label ed-toc-part-${partKey}`}>
                          {partHeadingLabel(partKey, readingLanguage)}
                        </div>
                        <ol className="ed-toc-list">{items.map(renderEntryRow)}</ol>
                      </div>
                    );
                  })
                ) : (
                  <ol className="ed-toc-list">{entries.map(renderEntryRow)}</ol>
                )}
              </div>
            </div>
          );
        })()}

        {page.layout === 'reader-orientation' && page.orientation && (
          <div className="ed-orientation-layout">
            <h2 className="ed-page-heading">
              {resolveLocalizedText(page.headline, readingLanguage)}
            </h2>
            {page.lead && (
              <p className="ed-page-lead">
                {renderHighlightedLead(
                  resolveLocalizedText(page.lead, readingLanguage),
                  marginInsight
                )}
              </p>
            )}
            <div className="ed-orientation-grid">
              <div className="ed-orientation-block">
                <div className="ed-decision-label">{uiCopy(readingLanguage).intendedAudience}</div>
                <p className="ed-body-para">
                  {resolveLocalizedText(page.orientation.audience, readingLanguage)}
                </p>
              </div>
              <div className="ed-orientation-block">
                <div className="ed-decision-label">{uiCopy(readingLanguage).prerequisites}</div>
                <p className="ed-body-para">
                  {resolveLocalizedText(page.orientation.prerequisites, readingLanguage)}
                </p>
              </div>
              {page.orientation.learningOutcomes.length > 0 && (
                <div className="ed-orientation-block">
                  <div className="ed-decision-label">{uiCopy(readingLanguage).whatYouWillLearn}</div>
                  <ul className="ed-clean-list">
                    {page.orientation.learningOutcomes.map((item, idx) => (
                      <li key={idx}>{resolveLocalizedText(item, readingLanguage)}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <div className="ed-orientation-freshness">
              <span>
                {readingLanguage === 'pt-BR' ? 'Última evidência verificada: ' : 'Latest verified evidence: '}
                {page.orientation.latestEvidenceDate}
              </span>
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
                  marginInsight
                )}
              </p>
            )}
            <ol className="ed-ref-list">
              {page.referenceIndex?.map((ref, idx) => (
                <li key={ref.id} className="ed-ref-item">
                  <span className="ed-ref-num">{String(idx + 1).padStart(2, '0')}</span>
                  {ref.url ? (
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
                  ) : (
                    <span
                      className="ed-ref-link ed-link-redacted"
                      title="Private repository source link disabled in shared edition"
                    >
                      <span className="ed-ref-label">🔒 {ref.label}</span>
                      <span className="ed-ref-meta">
                        {ref.kind.replace('_', ' ')}
                        {ref.date ? ` · ${ref.date}` : ''} · private
                      </span>
                    </span>
                  )}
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
                  marginInsight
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
                  marginInsight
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
              <div className="ed-decision-label">{uiCopy(readingLanguage).evidenceQuestion}</div>
              <p className="ed-decision-question">
                {renderHighlightedLead(
                  resolveLocalizedText(page.decision.question, readingLanguage),
                  marginInsight
                )}
              </p>

              <div className="ed-decision-label">
                {readingLanguage === 'pt-BR' ? 'Contexto' : 'Context'}
              </div>
              <p className="ed-body-para">
                {resolveLocalizedText(page.decision.context, readingLanguage)}
              </p>

              {page.decision.alternatives.length > 0 && (
                <>
                  <div className="ed-decision-label">
                    {readingLanguage === 'pt-BR' ? 'Alternativas & Caminhos' : 'Alternatives & Paths'}
                  </div>
                  <ul className="ed-clean-list">
                    {page.decision.alternatives.map((alt, i) => (
                      <li key={i}>{resolveLocalizedText(alt, readingLanguage)}</li>
                    ))}
                  </ul>
                </>
              )}

              <div className="ed-decision-label">{uiCopy(readingLanguage).recordedOutcome}</div>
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
                  marginInsight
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
                  marginInsight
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
                  marginInsight
                )}
              </p>
            )}
            {page.architectureFlow && page.architectureFlow.length >= 2 && (
              <div
                className="ed-arch-flow"
                aria-label={readingLanguage === 'pt-BR' ? 'Diagrama de camadas' : 'Architecture layer flow'}
              >
                {page.architectureFlow.map((node, idx) => (
                  <div key={`${node}-${idx}`} className="ed-arch-flow-step">
                    <span className="ed-arch-node">{node}</span>
                    {idx < page.architectureFlow!.length - 1 && (
                      <span className="ed-arch-arrow" aria-hidden="true">
                        →
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
            {page.body?.map((para, i) => (
              <p key={i} className="ed-body-para">
                {resolveLocalizedText(para, readingLanguage)}
              </p>
            ))}
            {page.editorialCallouts && page.editorialCallouts.length > 0 && (
              <div className="ed-callout-stack">
                {page.editorialCallouts.map((callout, idx) => (
                  <aside
                    key={idx}
                    className={`ed-oreilly-callout ed-oreilly-${callout.kind}`}
                  >
                    <div className="ed-oreilly-callout-head">
                      <span className="ed-oreilly-tag">
                        {callout.kind === 'tip'
                          ? 'TIP'
                          : callout.kind === 'warning'
                            ? 'WARNING'
                            : 'NOTE'}
                      </span>
                      <span className="ed-oreilly-title">
                        {resolveLocalizedText(callout.title, readingLanguage)}
                      </span>
                    </div>
                    <p className="ed-oreilly-body">
                      {resolveLocalizedText(callout.body, readingLanguage)}
                    </p>
                  </aside>
                ))}
              </div>
            )}
            {page.codeSnippet && (
              <figure className="ed-code-figure">
                <figcaption className="ed-code-caption">
                  {resolveLocalizedText(page.codeSnippet.caption, readingLanguage)}
                </figcaption>
                <pre className="ed-code-block">
                  <code>
                    {readingLanguage === 'pt-BR' && page.codeSnippet.language === 'text'
                      ? page.codeSnippet.code
                          .replace(/Documented purpose and problem space/g, 'Propósito documentado e espaço do problema')
                          .replace(/How the repository structure organizes its core[^.\n]*/g, 'Como a estrutura do repositório organiza seus módulos centrais')
                          .replace(/What remains undocumented about day-one origins/g, 'O que permanece sem documentação sobre a origem inicial')
                          .replace(/Core module topology and workspace boundaries/g, 'Topologia central de módulos e fronteiras do workspace')
                          .replace(/Key external dependencies and toolchain scripts/g, 'Principais dependências externas e scripts de build/testes')
                          .replace(/Documented architectural conventions and unknowns/g, 'Convenções arquiteturais documentadas e lacunas em aberto')
                      : page.codeSnippet.code}
                  </code>
                </pre>
              </figure>
            )}
          </div>
        )}
      </div>

      {/* Footer: Source Evidence Links + Page Number */}
      <footer className="ed-sheet-footer">
        <div className="ed-evidence-strip">
          {page.evidence.slice(0, 2).map((ev) =>
            ev.url ? (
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
            ) : (
              <span
                key={ev.id}
                className="ed-evidence-link ed-link-redacted"
                title="Private repository link disabled in shared edition"
              >
                🔒 {ev.label}
              </span>
            )
          )}
        </div>
        <span className="ed-page-num">{page.pageNumber}</span>
      </footer>
    </article>
  );
}
