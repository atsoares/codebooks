import { useEffect, useMemo, useState } from 'react';
import { uiCopy, type ReadingLanguage } from '../lib/i18n';
import { canExportBookAsPdf, exportBookAsClientPdf } from '../lib/pdfExport';
import {
  resolveLocalizedText,
  type EditorialBookPart,
  type ReadingPerspective,
  type StoryBook,
} from '../types/storybook';
import { EditorialPageView, type PageMarginInsight } from './EditorialPageView';

interface ContinuousBookReaderProps {
  book: StoryBook;
  perspective: ReadingPerspective;
  readingLanguage: ReadingLanguage;
  isMobile: boolean;
  notesEnabled: boolean;
  initialPageNumber?: number;
  marginInsightsByPageIndex: Map<number, PageMarginInsight>;
  onToggleNotes: () => void;
  onChangePerspective: (perspective: ReadingPerspective) => void;
  onChangeReadingLanguage?: (lang: ReadingLanguage) => void;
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

/**
 * Proposal 06 (Desktop Continuous PDF Mode) + Proposal 07B (Mobile-First Continuous Reader).
 * Provides a calm vertical editorial reading flow with a 4-Part TOC and 100% client-side
 * Secure Private PDF Export (redaction + forensic watermark + zero server storage).
 */
export function ContinuousBookReader({
  book,
  perspective,
  readingLanguage,
  isMobile,
  notesEnabled,
  initialPageNumber = 1,
  marginInsightsByPageIndex,
  onToggleNotes,
  onChangePerspective,
  onChangeReadingLanguage,
}: ContinuousBookReaderProps) {
  const isPt = readingLanguage === 'pt-BR';
  const edition = book.editions[perspective];

  // Preserve reading position when switching Flipbook 3D -> Continuous PDF Reader
  useEffect(() => {
    if (!initialPageNumber || initialPageNumber <= 1) return;
    const el = document.querySelector(`[data-pdf-page="${initialPageNumber}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'auto', block: 'start' });
    }
  }, [initialPageNumber, book.id]);
  const [activeChapterId, setActiveChapterId] = useState<string | null>(
    edition.chapters[0]?.id ?? null
  );
  const [showMobileToc, setShowMobileToc] = useState(false);
  const [showPdfGate, setShowPdfGate] = useState(false);
  const [redactUrls, setRedactUrls] = useState(Boolean(book.isPrivate || book.isRedactedShare));
  const [includeWatermark, setIncludeWatermark] = useState(Boolean(book.isPrivate || book.isRedactedShare));
  const [pdfFeedback, setPdfFeedback] = useState<string | null>(null);

  const pdfPolicy = useMemo(() => canExportBookAsPdf(book), [book]);

  // Canonical Part mapping sourced directly from bookComposer's TOC entries (single source of truth!)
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

  // Exclude redundant internal table-of-contents pages from Dual Reader stream
  // (they remain intact in Flipbook 3D and PDF print export)
  const streamPages = useMemo(
    () =>
      edition.pages
        .map((page, idx) => ({ page, idx }))
        .filter(({ page }) => page.layout !== 'table-of-contents'),
    [edition.pages]
  );

  // Track active chapter smoothly while scrolling on desktop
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

    const result = exportBookAsClientPdf(book, {
      perspective,
      readingLanguage,
      redactPrivateUrls: redactUrls,
      watermarkText,
    });
    if (!result.ok && result.error) {
      setPdfFeedback(result.error);
    } else {
      setShowPdfGate(false);
      setPdfFeedback(
        isPt
          ? 'Prévia de impressão PDF aberta localmente no navegador (zero arquivo no servidor).'
          : 'Client-side PDF print preview opened locally (zero server storage).'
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

  return (
    <div className={`pdf-reader-shell cb-dual-shell ${isMobile ? 'is-mobile' : ''}`}>
      {pdfFeedback && <div className="cover-share-toast">{pdfFeedback}</div>}

      <div className={`cb-dual-layout ${notesEnabled ? 'has-marginalia' : ''}`}>
        {!isMobile && (
          <aside
            className="cb-dual-toc-rail"
            aria-label={isPt ? 'Sumário de capítulos' : 'Chapter table of contents'}
          >
            {tocContent}
          </aside>
        )}

        <main className="cb-dual-main">
          <div className="pdf-column-toolbar">
            {book.isPrivate ? (
              <span className="pdf-private-shield-pill">
                {isPt
                  ? '🔒 Repositório Privado · Leitura Efêmera em RAM'
                  : '🔒 Private Repository · Ephemeral RAM Reading'}
              </span>
            ) : (
              <span className="cb-dual-repo-crumb">
                {book.owner}/{book.repo} · {edition.chapters.length}{' '}
                {isPt ? 'capítulos' : 'chapters'}
              </span>
            )}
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
                  ? 'Exportar PDF ↓'
                  : 'Export PDF ↓'}
            </button>
          </div>

          <div className="cb-dual-stream">
            {streamPages.map(({ page, idx }, streamIdx) => {
              const insight = notesEnabled
                ? (marginInsightsByPageIndex.get(idx) ?? null)
                : null;
              return (
                <div
                  key={page.id}
                  id={
                    page.layout === 'chapter-opening' && page.chapterId
                      ? `pdf-ch-${page.chapterId}`
                      : `pdf-page-${page.pageNumber}`
                  }
                  data-pdf-page={page.pageNumber}
                  className="cb-dual-row"
                >
                  <article className="cb-dual-sheet">
                    <EditorialPageView
                      page={page}
                      visual={book.visual}
                      side="right"
                      readingLanguage={readingLanguage}
                      includeTestId={streamIdx === 0}
                      marginInsight={null}
                      onNavigateToPage={(pageNum) => {
                        const target = edition.pages.find((p) => p.pageNumber === pageNum);
                        if (target?.chapterId) scrollToChapter(target.chapterId);
                      }}
                    />
                  </article>

                  {notesEnabled && (
                    <aside
                      className="cb-dual-marginalia"
                      aria-label={isPt ? 'Nota de margem' : 'Margin note'}
                    >
                      {insight && (
                        <div className={`cb-margin-card cb-margin-${insight.lens}`}>
                          <span className="cb-margin-badge">{insight.badge}</span>
                          <p className="cb-margin-text">{insight.text}</p>
                        </div>
                      )}
                    </aside>
                  )}
                </div>
              );
            })}
          </div>
        </main>
      </div>

      {/* Proposal 07B — Mobile Floating Thumb Pill */}
      {isMobile && (
        <nav
          className="mobile-reader-pill"
          aria-label={isPt ? 'Controles de leitura mobile' : 'Mobile reading controls'}
        >
          <button
            type="button"
            className="mobile-reader-pill-btn"
            onClick={() => setShowMobileToc((v) => !v)}
          >
            {uiCopy(readingLanguage).tableOfContents}
          </button>
          <button
            type="button"
            className="mobile-reader-pill-btn"
            onClick={() =>
              onChangePerspective(perspective === 'developer' ? 'product' : 'developer')
            }
          >
            {perspective === 'developer' ? 'Dev' : isPt ? 'Produto' : 'Product'}
          </button>
          <button
            type="button"
            className={`mobile-reader-pill-btn ${notesEnabled ? 'is-active' : ''}`}
            onClick={onToggleNotes}
          >
            {isPt ? 'Notas' : 'Notes'}
          </button>
          {onChangeReadingLanguage && (
            <button
              type="button"
              className="mobile-reader-pill-btn"
              aria-label={
                readingLanguage === 'en'
                  ? 'Switch reading language to PT-BR'
                  : 'Trocar idioma de leitura para EN'
              }
              onClick={() => onChangeReadingLanguage(readingLanguage === 'en' ? 'pt-BR' : 'en')}
            >
              {readingLanguage === 'pt-BR' ? 'PT-BR' : 'EN'}
            </button>
          )}
        </nav>
      )}

      {isMobile && showMobileToc && (
        <div
          className="editorial-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowMobileToc(false);
          }}
        >
          <div className="editorial-modal-card">{tocContent}</div>
        </div>
      )}

      {/* Proposal 06 — Private PDF Security Gate Modal */}
      {showPdfGate && (
        <div
          className="editorial-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={isPt ? 'Segurança de Exportação PDF Privado' : 'Private PDF Export Security'}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowPdfGate(false);
          }}
        >
          <div className="editorial-modal-card">
            <p className="editorial-modal-eyebrow">
              {isPt ? 'SEGURANÇA · EXPORTAÇÃO PDF PRIVADO' : 'SECURITY · PRIVATE PDF EXPORT'}
            </p>
            <h2 className="editorial-modal-title">
              {isPt ? 'Controles antes de gerar PDF' : 'Controls Before Generating PDF'}
            </h2>

            {!pdfPolicy.allowed ? (
              <p className="editorial-modal-warning">{pdfPolicy.reason}</p>
            ) : (
              <>
                <ul className="editorial-modal-list">
                  <li>
                    <strong>100% Client-Side (Zero Servidor):</strong>{' '}
                    {isPt
                      ? 'O PDF é montado na memória do navegador — nenhum arquivo privado toca o disco do servidor.'
                      : 'Generated strictly in browser memory — zero private data touches server disk.'}
                  </li>
                  <li>
                    <label className="author-checkbox">
                      <input
                        type="checkbox"
                        checked={redactUrls}
                        onChange={(e) => setRedactUrls(e.target.checked)}
                      />
                      <span>
                        <strong>{isPt ? 'Redação de URLs Privadas' : 'Redact Private URLs'}</strong>{' '}
                        — {isPt ? 'Remove links de PRs, commits e issues privadas.' : 'Strips private PR, commit, and issue links.'}
                      </span>
                    </label>
                  </li>
                  <li>
                    <label className="author-checkbox">
                      <input
                        type="checkbox"
                        checked={includeWatermark}
                        onChange={(e) => setIncludeWatermark(e.target.checked)}
                      />
                      <span>
                        <strong>{isPt ? "Marca d'Água Forense" : 'Forensic Watermark'}</strong> —{' '}
                        {isPt ? 'Grava @usuário + data em cada página.' : 'Stamps @user + date on every page.'}
                      </span>
                    </label>
                  </li>
                </ul>
                <div className="editorial-modal-actions">
                  <button
                    type="button"
                    className="library-primary-btn"
                    onClick={triggerPdfDownload}
                  >
                    {isPt ? 'Confirmar & Gerar PDF Local →' : 'Confirm & Generate Local PDF →'}
                  </button>
                  <button
                    type="button"
                    className="library-ghost-btn"
                    onClick={() => setShowPdfGate(false)}
                  >
                    {isPt ? 'Cancelar' : 'Cancel'}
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
