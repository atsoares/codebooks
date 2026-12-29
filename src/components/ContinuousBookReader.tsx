import { useEffect, useMemo, useState } from 'react';
import { uiCopy, type ReadingLanguage } from '../lib/i18n';
import { canExportBookAsPdf, exportBookAsClientPdf } from '../lib/pdfExport';
import {
  resolveLocalizedText,
  type EditorialBookPart,
  type EvidenceReference,
  type ReadingDepth,
  type ReadingPerspective,
  type StoryBook,
  type StoryPage,
} from '../types/storybook';
import { ChapterExplainerPanel } from './ChapterExplainerPanel';
import { DiagramCard } from './DiagramCard';
import type { PageMarginInsight } from './EditorialPageView';
import { RealityCheckCard } from './RealityCheckCard';

function formatEvidenceLabel(ev: EvidenceReference): string {
  if (ev.lineRange && ev.lineRange.start > 0 && !/:L\d+/.test(ev.label)) {
    const suffix =
      ev.lineRange.end > ev.lineRange.start
        ? `:L${ev.lineRange.start}-L${ev.lineRange.end}`
        : `:L${ev.lineRange.start}`;
    return `${ev.label}${suffix}`;
  }
  return ev.label;
}

function formatEvidenceUrl(ev: EvidenceReference): string {
  if (ev.lineRange && ev.lineRange.start > 0 && !/#L\d+/.test(ev.url)) {
    const hash =
      ev.lineRange.end > ev.lineRange.start
        ? `#L${ev.lineRange.start}-L${ev.lineRange.end}`
        : `#L${ev.lineRange.start}`;
    return `${ev.url}${hash}`;
  }
  return ev.url;
}

interface ContinuousBookReaderProps {
  book: StoryBook;
  perspective: ReadingPerspective;
  readingLanguage: ReadingLanguage;
  isMobile: boolean;
  notesEnabled: boolean;
  initialPageNumber?: number;
  initialDepth?: ReadingDepth;
  initialChapterId?: string | null;
  marginInsightsByPageIndex: Map<number, PageMarginInsight>;
}

const PART_ORDER: EditorialBookPart[] = ['architecture', 'features', 'decisions', 'gotchas'];

function partTitle(part: EditorialBookPart, isPt: boolean): string {
  switch (part) {
    case 'architecture':
      return isPt ? 'I · Arquitetura & Conceitos' : 'I · Architecture & Concepts';
    case 'features':
      return isPt ? 'II · Features & Evolução' : 'II · Features & Evolution';
    case 'decisions':
      return isPt ? 'III · Decisões & Trade-Offs' : 'III · Decisions & Trade-Offs';
    case 'gotchas':
      return isPt ? 'IV · Gotchas & Lições' : 'IV · Gotchas & Lessons';
  }
}

function inferPart(category: string): EditorialBookPart {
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

function isSafeHttpUrl(url: string | undefined): url is string {
  return Boolean(url && /^https?:\/\//i.test(url.trim()));
}

function resolveCodeSnippet(page: StoryPage, lang: ReadingLanguage): string {
  if (!page.codeSnippet) return '';
  if (page.codeSnippet.codeTranslations?.[lang]) {
    return page.codeSnippet.codeTranslations[lang]!;
  }
  return page.codeSnippet.code;
}

/**
 * Proposal C — Kindle / E-Book Continuous Reader (Light #FBF7EE & Dark #141311).
 * Matches the generated client-side PDF (`src/lib/pdfExport.ts`) 1:1 with zero boxed
 * flipbook page cards, clean editorial typography, and clickable evidence links.
 */
export function ContinuousBookReader({
  book,
  perspective,
  readingLanguage,
  isMobile,
  notesEnabled,
  initialPageNumber = 1,
  initialDepth,
  initialChapterId = null,
  marginInsightsByPageIndex,
}: ContinuousBookReaderProps) {
  const isPt = readingLanguage === 'pt-BR';
  const edition = book.editions[perspective];

  useEffect(() => {
    if (!initialPageNumber || initialPageNumber <= 1 || initialChapterId) return;
    const el = document.querySelector(`[data-pdf-page="${initialPageNumber}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'auto', block: 'start' });
    }
  }, [initialPageNumber, initialChapterId, book.id]);

  const [activeChapterId, setActiveChapterId] = useState<string | null>(
    initialChapterId ?? edition.chapters[0]?.id ?? null
  );
  const [readingDepth, setReadingDepth] = useState<ReadingDepth>(initialDepth ?? 'guided');
  const [showMobileToc, setShowMobileToc] = useState(false);

  useEffect(() => {
    if (initialDepth) {
      setReadingDepth(initialDepth);
    }
  }, [initialDepth]);

  useEffect(() => {
    if (!initialChapterId) return;
    setActiveChapterId(initialChapterId);
    window.requestAnimationFrame(() => {
      const el =
        document.getElementById(`pdf-ch-${initialChapterId}`) ??
        document.getElementById(`quick-ch-${initialChapterId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'auto', block: 'start' });
      }
    });
  }, [initialChapterId, book.id]);

  const handleDepthChange = (nextDepth: ReadingDepth, targetChapterId?: string) => {
    const anchorChapterId = targetChapterId ?? activeChapterId;
    setReadingDepth(nextDepth);
    if (anchorChapterId) {
      setActiveChapterId(anchorChapterId);
      window.requestAnimationFrame(() => {
        const el =
          document.getElementById(`pdf-ch-${anchorChapterId}`) ??
          document.getElementById(`quick-ch-${anchorChapterId}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    }
  };

  const primaryDiagram = useMemo(
    () => edition.pages.find((p) => Boolean(p.diagram))?.diagram ?? null,
    [edition.pages]
  );

  const chapterById = useMemo(
    () => new Map(edition.chapters.map((ch) => [ch.id, ch])),
    [edition.chapters]
  );
  const [showPdfGate, setShowPdfGate] = useState(false);
  const [redactUrls, setRedactUrls] = useState(Boolean(book.isPrivate || book.isRedactedShare));
  const [includeWatermark, setIncludeWatermark] = useState(
    Boolean(book.isPrivate || book.isRedactedShare)
  );
  const [pdfFeedback, setPdfFeedback] = useState<string | null>(null);

  // Security invariant: always resync redaction & watermark defaults when switching books
  useEffect(() => {
    const mustProtect = Boolean(book.isPrivate || book.isRedactedShare);
    setRedactUrls(mustProtect);
    setIncludeWatermark(mustProtect);
  }, [book.id, book.isPrivate, book.isRedactedShare]);

  const pdfPolicy = useMemo(() => canExportBookAsPdf(book), [book]);

  const canonicalPartByChapterNumber = useMemo(() => {
    const map = new Map<string, EditorialBookPart>();
    for (const p of edition.pages) {
      if (p.layout === 'table-of-contents' && p.tocEntries) {
        for (const entry of p.tocEntries) {
          if (entry.part) {
            map.set(entry.chapterNumber, entry.part);
          }
        }
      }
    }
    return map;
  }, [edition.pages]);

  // Exclude redundant internal TOC & opening duplicate pages from the E-Book stream
  const streamPages = useMemo(
    () =>
      edition.pages
        .map((page, idx) => ({ page, idx }))
        .filter(({ page }) => page.layout !== 'table-of-contents' && page.layout !== 'opening'),
    [edition.pages]
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') return;
    const chapterEls = edition.chapters
      .map((ch) => document.getElementById(`pdf-ch-${ch.id}`))
      .filter((el): el is HTMLElement => Boolean(el));
    if (chapterEls.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        const topId = visible[0]?.target.id.replace(/^pdf-ch-/, '');
        if (topId) setActiveChapterId(topId);
      },
      { rootMargin: '-18% 0px -65% 0px', threshold: 0 }
    );
    chapterEls.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [edition.chapters]);

  const scrollToChapter = (chapterId: string) => {
    setActiveChapterId(chapterId);
    setShowMobileToc(false);
    const el = document.getElementById(`pdf-ch-${chapterId}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const triggerPdfDownload = () => {
    if (!pdfPolicy.allowed) {
      setPdfFeedback(pdfPolicy.reason ?? 'PDF export disabled.');
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    const watermarkText = includeWatermark
      ? isPt
        ? `CONFIDENCIAL · @${book.owner} · ${today} · ZERO ARMAZENAMENTO NO SERVIDOR`
        : `CONFIDENTIAL · @${book.owner} · ${today} · ZERO SERVER STORAGE`
      : undefined;

    const effectiveRedactUrls = book.isRedactedShare ? true : redactUrls;
    const result = exportBookAsClientPdf(book, {
      perspective,
      readingLanguage,
      redactPrivateUrls: effectiveRedactUrls,
      watermarkText,
    });
    if (!result.ok && result.error) {
      setPdfFeedback(result.error);
    } else {
      setShowPdfGate(false);
      setPdfFeedback(
        isPt
          ? 'PDF baixado diretamente no seu dispositivo (zero envio ao servidor).'
          : 'PDF downloaded directly to your device (zero server upload).'
      );
      window.setTimeout(() => setPdfFeedback(null), 3500);
    }
  };

  const handleExportButtonClick = () => {
    if (book.isPrivate || book.isRedactedShare || !pdfPolicy.allowed) {
      setShowPdfGate(true);
      return;
    }
    triggerPdfDownload();
  };

  const tocContent = (
    <div className="cb-dual-toc-sections">
      <div className="cb-dual-toc-heading">{isPt ? 'CAPÍTULOS' : 'CHAPTERS'}</div>
      {PART_ORDER.map((partKey) => {
        const items = edition.chapters
          .filter(
            (c) =>
              (canonicalPartByChapterNumber.get(c.number) ?? inferPart(c.category)) === partKey
          )
          .sort((a, b) => Number(a.number) - Number(b.number));
        if (items.length === 0) return null;
        return (
          <div key={partKey} className="cb-dual-toc-group">
            <div className={`ed-toc-part-label ed-toc-part-${partKey}`}>
              {partTitle(partKey, isPt)}
            </div>
            {items.map((ch) => (
              <button
                key={ch.id}
                type="button"
                className={`cb-dual-toc-btn ${activeChapterId === ch.id ? 'is-active' : ''}`}
                onClick={() => scrollToChapter(ch.id)}
              >
                <span className="cb-dual-toc-num">{ch.number}</span>
                <span className="cb-dual-toc-label">
                  {resolveLocalizedText(ch.title, readingLanguage)}
                </span>
              </button>
            ))}
          </div>
        );
      })}
    </div>
  );

  const isPublicLinksAllowed = !book.isPrivate && !book.isRedactedShare;

  return (
    <div className={`cb-ebook-shell ${isMobile ? 'is-mobile' : ''}`}>
      {pdfFeedback && <div className="cover-share-toast">{pdfFeedback}</div>}

      <div className="cb-ebook-layout">
        {!isMobile && (
          <aside
            className="cb-ebook-toc-rail"
            aria-label={isPt ? 'Sumário de capítulos' : 'Chapter table of contents'}
          >
            {tocContent}
          </aside>
        )}

        <main className="cb-ebook-main">
          {/* Top E-Book Utility Strip */}
          <div className="cb-ebook-toolbar">
            {book.isPrivate ? (
              <span className="pdf-private-shield-pill">
                {isPt
                  ? '🔒 Repositório Privado · Leitura Efêmera em RAM'
                  : '🔒 Private Repository · Ephemeral RAM Reading'}
              </span>
            ) : (
              <span className="cb-ebook-crumb">
                {book.owner}/{book.repo} · {edition.chapters.length}{' '}
                {isPt ? 'capítulos' : 'chapters'}
              </span>
            )}

            <div
              className="ds-depth-switcher"
              role="tablist"
              aria-label={isPt ? 'Profundidade de leitura' : 'Reading depth'}
            >
              {(
                [
                  { id: 'quick', labelEn: 'Quick · 5 min', labelPt: 'Rápido · 5 min' },
                  { id: 'guided', labelEn: 'Guided · 20–30 min', labelPt: 'Guiado · 20–30 min' },
                  { id: 'deep', labelEn: 'Deep Technical', labelPt: 'Técnico Profundo' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={readingDepth === opt.id}
                  className={`ds-pill ds-depth-tab ${readingDepth === opt.id ? 'is-active' : ''}`}
                  onClick={() => handleDepthChange(opt.id)}
                >
                  {isPt ? opt.labelPt : opt.labelEn}
                </button>
              ))}
            </div>

            <button
              type="button"
              className={`pdf-export-btn ${book.isPrivate ? 'is-private' : ''}`}
              onClick={handleExportButtonClick}
            >
              {book.isPrivate
                ? isPt
                  ? 'Exportar PDF Protegido ↓'
                  : 'Export Protected PDF ↓'
                : isPt
                  ? 'Baixar PDF ↓'
                  : 'Download PDF ↓'}
            </button>
          </div>

          {/* Continuous Proposal C E-Book Manuscript (1:1 Parity with PDF) */}
          <article className="cb-ebook-manuscript">
            {/* Manuscript Title Header (matches PDF Cover Page) */}
            <header className="cb-ebook-title-block">
              <p className="cb-ebook-kicker">
                {book.owner.toUpperCase()} / {book.repo.toUpperCase()} · {book.period} ·{' '}
                {book.primaryLanguage.toUpperCase()}
              </p>
              <h1 className="cb-ebook-book-title">
                {resolveLocalizedText(book.title, readingLanguage)}
              </h1>
              <p className="cb-ebook-book-subtitle">
                {resolveLocalizedText(book.subtitle, readingLanguage)}
              </p>
              <p className="cb-ebook-book-desc">
                {resolveLocalizedText(book.description, readingLanguage)}
              </p>
              {book.authorEdition?.foreword && (
                <blockquote className="cb-ebook-foreword">
                  &ldquo;{book.authorEdition.foreword}&rdquo;
                  {book.authorEdition.verifiedBy && (
                    <footer>— {book.authorEdition.verifiedBy}</footer>
                  )}
                </blockquote>
              )}
            </header>

            {/* Deterministic Reality Check & Practical Literacy Card */}
            {book.realityCheck && (
              <RealityCheckCard
                key={`${book.id}-${readingDepth}`}
                profile={book.realityCheck}
                readingLanguage={readingLanguage}
                defaultExpanded={readingDepth === 'quick'}
              />
            )}

            {/* Quick Understanding (5 min) Executive View */}
            {readingDepth === 'quick' ? (
              <div className="ds-quick-view">
                {primaryDiagram && (
                  <DiagramCard
                    diagram={primaryDiagram}
                    readingLanguage={readingLanguage}
                    allowExternalLinks={isPublicLinksAllowed}
                  />
                )}
                <div className="ds-quick-chapters">
                  <h2 className="ds-quick-heading">
                    {isPt
                      ? 'Mapa Rápido dos Capítulos (5 minutos)'
                      : '5-Minute Chapter Map'}
                  </h2>
                  {edition.chapters.map((ch) => (
                    <article
                      key={ch.id}
                      id={`quick-ch-${ch.id}`}
                      className="ds-quick-chapter-card"
                    >
                      <div className="ds-quick-chapter-top">
                        <span className="ds-quick-chapter-num">
                          {isPt ? `CAPÍTULO ${ch.number}` : `CHAPTER ${ch.number}`}
                        </span>
                        <span className="ds-quick-chapter-meta">
                          {ch.evidenceCount} {isPt ? 'evidências' : 'sources'}
                        </span>
                      </div>
                      <h3 className="ds-quick-chapter-title">
                        {resolveLocalizedText(ch.title, readingLanguage)}
                      </h3>
                      <p className="ds-quick-chapter-takeaway">
                        {resolveLocalizedText(
                          ch.quickTakeaway ?? ch.introduction,
                          readingLanguage
                        )}
                      </p>
                      <div className="ds-quick-chapter-actions">
                        <button
                          type="button"
                          className="ds-btn ds-btn-secondary ds-diagram-toggle"
                          onClick={() => handleDepthChange('guided', ch.id)}
                        >
                          {isPt ? 'Explorar capítulo (Guiado) →' : 'Explore chapter (Guided) →'}
                        </button>
                        <button
                          type="button"
                          className="ds-btn ds-btn-ghost ds-diagram-toggle"
                          onClick={() => handleDepthChange('deep', ch.id)}
                        >
                          {isPt ? 'Ver técnico profundo →' : 'Open Deep Technical →'}
                        </button>
                      </div>
                      {ch.explainer && (
                        <ChapterExplainerPanel
                          chapterNumber={ch.number}
                          explainer={ch.explainer}
                          readingLanguage={readingLanguage}
                          allowExternalLinks={isPublicLinksAllowed}
                        />
                      )}
                    </article>
                  ))}
                </div>
              </div>
            ) : (
            /* Continuous Editorial Sections (Guided & Deep Technical) */
            streamPages.map(({ page, idx }) => {
              const insight = notesEnabled
                ? (marginInsightsByPageIndex.get(idx) ?? null)
                : null;
              const isChapterStart = page.layout === 'chapter-opening';
              const rawEyebrowText = page.eyebrow
                ? resolveLocalizedText(page.eyebrow, readingLanguage)
                : '';
              const eyebrowText =
                isChapterStart && page.chapterNumber
                  ? rawEyebrowText
                      .replace(
                        new RegExp(
                          `\\s*[·•-]\\s*(?:chapter|cap[ií]tulo)\\s+0?${Number(page.chapterNumber)}\\s*$`,
                          'i'
                        ),
                        ''
                      )
                      .trim()
                  : rawEyebrowText;
              const headlineText = resolveLocalizedText(page.headline, readingLanguage);
              const leadText = page.lead ? resolveLocalizedText(page.lead, readingLanguage) : '';

              return (
                <section
                  key={page.id}
                  id={
                    isChapterStart && page.chapterId
                      ? `pdf-ch-${page.chapterId}`
                      : `pdf-page-${page.pageNumber}`
                  }
                  data-pdf-page={page.pageNumber}
                  className={`cb-ebook-section ${isChapterStart ? 'is-chapter-start' : ''}`}
                >
                  {isChapterStart && page.chapterNumber ? (
                    <p className="cb-ebook-chapter-label">
                      {isPt ? `CAPÍTULO ${page.chapterNumber}` : `CHAPTER ${page.chapterNumber}`}
                      {eyebrowText ? ` · ${eyebrowText}` : ''}
                    </p>
                  ) : eyebrowText ? (
                    <p className="cb-ebook-section-eyebrow">{eyebrowText}</p>
                  ) : null}

                  {isChapterStart ? (
                    <h2 className="cb-ebook-chapter-title">{headlineText}</h2>
                  ) : (
                    <h3 className="cb-ebook-section-title">{headlineText}</h3>
                  )}

                  {leadText && <p className="cb-ebook-lead">{leadText}</p>}

                  {/* Experimental "Explain this chapter" 4-Lens Panel (P2) */}
                  {isChapterStart && page.chapterId && chapterById.get(page.chapterId)?.explainer && (
                    <ChapterExplainerPanel
                      chapterNumber={page.chapterNumber ?? chapterById.get(page.chapterId)!.number}
                      explainer={chapterById.get(page.chapterId)!.explainer!}
                      readingLanguage={readingLanguage}
                      allowExternalLinks={isPublicLinksAllowed}
                    />
                  )}

                  {/* Reader Orientation Block */}
                  {page.orientation && (
                    <div className="cb-ebook-orientation">
                      <div>
                        <span className="cb-ebook-meta-label">
                          {isPt ? 'PÚBLICO-ALVO' : 'INTENDED AUDIENCE'}
                        </span>
                        <p>{resolveLocalizedText(page.orientation.audience, readingLanguage)}</p>
                      </div>
                      <div>
                        <span className="cb-ebook-meta-label">
                          {isPt ? 'PRÉ-REQUISITOS' : 'PREREQUISITES'}
                        </span>
                        <p>{resolveLocalizedText(page.orientation.prerequisites, readingLanguage)}</p>
                      </div>
                      {page.orientation.learningOutcomes.length > 0 && (
                        <div>
                          <span className="cb-ebook-meta-label">
                            {isPt ? 'O QUE VOCÊ VAI APRENDER' : 'WHAT YOU WILL LEARN'}
                          </span>
                          <ul className="cb-ebook-list">
                            {page.orientation.learningOutcomes.map((item, i) => (
                              <li key={i}>{resolveLocalizedText(item, readingLanguage)}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Body Paragraphs */}
                  {page.body && page.body.length > 0 && (
                    <div className="cb-ebook-prose">
                      {page.body.map((para, i) => (
                        <p key={i}>{resolveLocalizedText(para, readingLanguage)}</p>
                      ))}
                    </div>
                  )}

                  {/* Deterministic Architecture / Execution Flow Diagram */}
                  {page.diagram && (
                    <DiagramCard
                      diagram={page.diagram}
                      readingLanguage={readingLanguage}
                      allowExternalLinks={isPublicLinksAllowed}
                    />
                  )}

                  {/* Architecture Flow Strip */}
                  {page.architectureFlow && page.architectureFlow.length > 0 && (
                    <div className="cb-ebook-flow-box">
                      {page.architectureFlow.join('  →  ')}
                    </div>
                  )}

                  {/* Pull Quote */}
                  {page.pullQuote && (
                    <blockquote className="cb-ebook-quote">
                      <p>&ldquo;{page.pullQuote.text}&rdquo;</p>
                      <footer>— {page.pullQuote.attribution}</footer>
                    </blockquote>
                  )}

                  {/* Decision Block */}
                  {page.decision && (
                    <div className="cb-ebook-decision">
                      <span className="cb-ebook-meta-label">
                        {isPt ? 'DECISÃO ARQUITETURAL' : 'ARCHITECTURAL DECISION'}
                      </span>
                      <p className="cb-ebook-decision-q">
                        {resolveLocalizedText(page.decision.question, readingLanguage)}
                      </p>
                      <p className="cb-ebook-decision-ctx">
                        {resolveLocalizedText(page.decision.context, readingLanguage)}
                      </p>
                      {page.decision.alternatives.length > 0 && (
                        <ul className="cb-ebook-list">
                          {page.decision.alternatives.map((alt, i) => (
                            <li key={i}>{resolveLocalizedText(alt, readingLanguage)}</li>
                          ))}
                        </ul>
                      )}
                      <div className="cb-ebook-decision-outcome">
                        <strong>{isPt ? 'Resultado:' : 'Outcome:'}</strong>{' '}
                        {resolveLocalizedText(page.decision.outcome, readingLanguage)}
                      </div>
                    </div>
                  )}

                  {/* Evolution Comparison */}
                  {page.evolution && (
                    <div className="cb-ebook-evolution">
                      <div className="cb-ebook-evo-col">
                        <span className="cb-ebook-meta-label">
                          {resolveLocalizedText(page.evolution.beforeLabel, readingLanguage)}
                        </span>
                        <p>{resolveLocalizedText(page.evolution.beforeText, readingLanguage)}</p>
                      </div>
                      <div className="cb-ebook-evo-col">
                        <span className="cb-ebook-meta-label">
                          {resolveLocalizedText(page.evolution.afterLabel, readingLanguage)}
                        </span>
                        <p>{resolveLocalizedText(page.evolution.afterText, readingLanguage)}</p>
                      </div>
                      <p className="cb-ebook-evo-why">
                        <strong>{isPt ? 'Por que mudou:' : 'Why it changed:'}</strong>{' '}
                        {resolveLocalizedText(page.evolution.whyItChanged, readingLanguage)}
                      </p>
                    </div>
                  )}

                  {/* Timeline Events */}
                  {page.timelineEvents && page.timelineEvents.length > 0 && (
                    <div className="cb-ebook-timeline">
                      {page.timelineEvents.map((ev, i) => (
                        <div key={i} className="cb-ebook-timeline-item">
                          <span className="cb-ebook-timeline-date">{ev.date}</span>
                          <div>
                            <strong className="cb-ebook-timeline-title">
                              {resolveLocalizedText(ev.title, readingLanguage)}
                            </strong>
                            <p className="cb-ebook-timeline-detail">
                              {resolveLocalizedText(ev.detail, readingLanguage)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Editorial Callouts */}
                  {page.editorialCallouts && page.editorialCallouts.length > 0 && (
                    <div className="cb-ebook-callouts">
                      {page.editorialCallouts.map((c, i) => (
                        <div key={i} className={`cb-ebook-callout is-${c.kind}`}>
                          <strong>{resolveLocalizedText(c.title, readingLanguage)}</strong>
                          <p>{resolveLocalizedText(c.body, readingLanguage)}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Code Snippet (highlighted in Deep Technical mode) */}
                  {page.codeSnippet && readingDepth === 'deep' && (
                    <figure className="cb-ebook-code-figure">
                      <figcaption>{resolveLocalizedText(page.codeSnippet.caption, readingLanguage)}</figcaption>
                      <pre>
                        <code>{resolveCodeSnippet(page, readingLanguage)}</code>
                      </pre>
                    </figure>
                  )}

                  {/* Reference Index */}
                  {page.referenceIndex && page.referenceIndex.length > 0 && (
                    <ul className="cb-ebook-ref-list">
                      {page.referenceIndex.map((ref) => (
                        <li key={ref.id}>
                          {isPublicLinksAllowed && isSafeHttpUrl(ref.url) ? (
                            <a href={ref.url} target="_blank" rel="noopener noreferrer">
                              {ref.label} ↗
                            </a>
                          ) : (
                            <span>{ref.label}</span>
                          )}
                          {ref.date ? <span className="cb-ebook-ref-date"> · {ref.date}</span> : null}
                        </li>
                      ))}
                    </ul>
                  )}

                  {/* Optional Inline Margin Note (clean Kindle-style footnote when Notes are On) */}
                  {notesEnabled && insight && (
                    <aside className="cb-ebook-inline-note">
                      <span className="cb-ebook-meta-label">{insight.badge}</span>
                      <p>{insight.text}</p>
                    </aside>
                  )}

                  {/* Evidence Links Footer */}
                  {page.evidence && page.evidence.length > 0 && (
                    <div className="cb-ebook-evidence-row">
                      {page.evidence.map((ev) =>
                        isPublicLinksAllowed && isSafeHttpUrl(ev.url) ? (
                          <a
                            key={ev.id}
                            href={formatEvidenceUrl(ev)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="cb-ebook-evidence-link"
                            title={ev.note ? resolveLocalizedText(ev.note, readingLanguage) : undefined}
                          >
                            ↗ {formatEvidenceLabel(ev)}
                          </a>
                        ) : (
                          <span key={ev.id} className="cb-ebook-evidence-link">
                            · {formatEvidenceLabel(ev)}
                          </span>
                        )
                      )}
                    </div>
                  )}

                  {/* Expanded Evidence Notes in Deep Technical mode */}
                  {readingDepth === 'deep' &&
                    page.evidence.some((ev) => Boolean(ev.note)) && (
                      <ul className="ds-deep-evidence-notes">
                        {page.evidence
                          .filter((ev) => Boolean(ev.note))
                          .map((ev) => (
                            <li key={`note-${ev.id}`}>
                              <strong>{formatEvidenceLabel(ev)}:</strong>{' '}
                              {resolveLocalizedText(ev.note, readingLanguage)}
                            </li>
                          ))}
                      </ul>
                    )}
                </section>
              );
            }))}
          </article>
        </main>
      </div>

      {/* Mobile Floating Sumário FAB */}
      {isMobile && (
        <button
          type="button"
          className="mobile-toc-fab"
          aria-label={uiCopy(readingLanguage).tableOfContents}
          aria-expanded={showMobileToc}
          onClick={() => setShowMobileToc((v) => !v)}
        >
          <span className="mobile-toc-fab-icon" aria-hidden="true">☰</span>
          <span>{isPt ? 'Sumário' : 'Contents'}</span>
        </button>
      )}

      {isMobile && showMobileToc && (
        <div
          className="mobile-toc-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={isPt ? 'Sumário' : 'Table of Contents'}
          onClick={() => setShowMobileToc(false)}
        >
          <div className="mobile-toc-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="mobile-toc-head">
              <strong>{isPt ? 'Sumário' : 'Table of Contents'}</strong>
              <button
                type="button"
                className="mobile-toc-close"
                onClick={() => setShowMobileToc(false)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>
            {tocContent}
          </div>
        </div>
      )}

      {/* Secure Client-Side PDF Export Gate (Private Repos / Disabled Policy) */}
      {showPdfGate && (
        <div
          className="ds-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={isPt ? 'Exportação Segura de PDF' : 'Secure PDF Export'}
        >
          <div className="ds-modal">
            <div className="ds-modal-head">
              <div>
                <p className="ds-eyebrow">
                  {isPt ? 'EXPORTAÇÃO CLIENT-SIDE · ZERO SERVIDOR' : 'CLIENT-SIDE EXPORT · ZERO SERVER'}
                </p>
                <h2 className="ds-modal-title">
                  {isPt ? 'Exportar PDF Protegido' : 'Export Protected PDF'}
                </h2>
              </div>
              <button
                type="button"
                className="ds-icon-btn"
                onClick={() => setShowPdfGate(false)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            {!pdfPolicy.allowed ? (
              <p className="ds-modal-copy">{pdfPolicy.reason}</p>
            ) : (
              <>
                <p className="ds-modal-copy">
                  {isPt
                    ? 'Este PDF é gerado 100% no seu navegador com papel editorial claro. Nenhum dado do repositório privado é enviado ou gravado em servidor.'
                    : 'This PDF is generated 100% in your browser on warm ivory paper. Zero private repository data is uploaded or stored on any server.'}
                </p>
                <div className="ds-checkbox-group">
                  <label className="ds-checkbox-row">
                    <input
                      type="checkbox"
                      checked={book.isRedactedShare ? true : redactUrls}
                      disabled={Boolean(book.isRedactedShare)}
                      onChange={(e) => setRedactUrls(e.target.checked)}
                    />
                    <span>
                      {isPt
                        ? 'Omitir URLs de commits, PRs e arquivos privados'
                        : 'Strip private commit, PR, and file URLs'}
                    </span>
                  </label>
                  <label className="ds-checkbox-row">
                    <input
                      type="checkbox"
                      checked={includeWatermark}
                      onChange={(e) => setIncludeWatermark(e.target.checked)}
                    />
                    <span>
                      {isPt
                        ? 'Incluir marca d’água discreta de confidencialidade'
                        : 'Include subtle confidentiality footer watermark'}
                    </span>
                  </label>
                </div>
                <div className="ds-modal-actions">
                  <button
                    type="button"
                    className="ds-btn-secondary"
                    onClick={() => setShowPdfGate(false)}
                  >
                    {isPt ? 'Cancelar' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    className="ds-btn-primary"
                    onClick={triggerPdfDownload}
                  >
                    {isPt ? 'Baixar PDF Agora ↓' : 'Download PDF Now ↓'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
