import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import type { PencilDraftProposal } from '../lib/api';
import { parseMarkdownToBlocks } from '../lib/markdownBlocks';
import { paginateBlocks } from '../lib/paginator';
import {
  COVER_THEMES,
  SECTION_TABS,
  type CoverColorId,
  type JournalSection,
  type NotebookPageData,
  type PageBlock,
} from '../types/notebook';
import { FlipBookStage, type FlipBookHandle } from './FlipBookStage';
import { PageBlockRenderer } from './PageBlockRenderer';
import { ThreeCoverStage } from './ThreeCoverStage';

export interface NotebookDocumentInput {
  section: JournalSection;
  filename: string;
  title: string;
  markdown: string;
}

interface NotebookSpreadProps {
  bookState: 'opening' | 'open' | 'closing';
  coverColor: CoverColorId;
  documents: NotebookDocumentInput[];
  activeSection: JournalSection;
  pencilDraft: PencilDraftProposal | null;
  isBusy: boolean;
  statusMessage: string | null;
  errorMessage: string | null;
  onSelectSection: (section: JournalSection) => void;
  onCloseNotebook: () => void;
  onOpenTransitionComplete: () => void;
  onCloseTransitionComplete: () => void;
  onRequestEntryDraft: (rawText: string, section: JournalSection) => Promise<void>;
  onRequestWeeklyReview: () => Promise<void>;
  onConfirmPencilDraft: (draft: {
    section: JournalSection;
    filename: string;
    markdownContent: string;
  }) => Promise<void>;
  onDiscardPencilDraft: () => void;
}

function fallbackMeasureBlock(block: PageBlock, sheetWidth: number): number {
  const charsPerLine = Math.max(28, Math.floor((sheetWidth - 60) / 7.4));
  switch (block.type) {
    case 'heading':
      return block.level === 1 ? 34 : block.level === 2 ? 28 : 24;
    case 'hr':
      return 14;
    case 'code': {
      const lines = block.text
        .split('\n')
        .reduce((acc, l) => acc + Math.max(1, Math.ceil(l.length / 44)), 0);
      return lines * 16 + 22;
    }
    default: {
      const lines = Math.max(1, Math.ceil(block.text.length / charsPerLine));
      return lines * 21 + 4;
    }
  }
}

export function NotebookSpread({
  bookState,
  coverColor,
  documents,
  activeSection,
  pencilDraft,
  isBusy,
  statusMessage,
  errorMessage,
  onSelectSection,
  onCloseNotebook,
  onOpenTransitionComplete,
  onCloseTransitionComplete,
  onRequestEntryDraft,
  onRequestWeeklyReview,
  onConfirmPencilDraft,
  onDiscardPencilDraft,
}: NotebookSpreadProps) {
  const theme = COVER_THEMES.find((t) => t.id === coverColor) ?? COVER_THEMES[0];
  const shellRef = useRef<HTMLDivElement | null>(null);
  const spreadRef = useRef<HTMLDivElement | null>(null);
  const measurerRef = useRef<HTMLDivElement | null>(null);
  const flipBookRef = useRef<FlipBookHandle | null>(null);

  const [bookMetrics, setBookMetrics] = useState({
    pageWidth: 458,
    pageHeight: 590,
    usableWidth: 398,
    usableHeight: 482,
    shellWidth: 940,
    shellHeight: 610,
    centerYOffsetPx: 0,
  });

  const [pages, setPages] = useState<NotebookPageData[]>([]);
  const [spreadIndex, setSpreadIndex] = useState(0);

  // Free-text writing mode on the sheet (MVP-06)
  const [isWritingMode, setIsWritingMode] = useState(false);
  const [freeText, setFreeText] = useState('');

  // Editable fields for the active "rascunho a lápis" before confirming to ink
  const [draftFilename, setDraftFilename] = useState('');
  const [draftMarkdown, setDraftMarkdown] = useState('');
  const [isEditingPencilSource, setIsEditingPencilSource] = useState(false);

  useEffect(() => {
    if (pencilDraft) {
      setDraftFilename(pencilDraft.suggestedFilename);
      setDraftMarkdown(pencilDraft.markdownContent);
      setIsEditingPencilSource(false);
      setIsWritingMode(false);
      setSpreadIndex(0);
    }
  }, [pencilDraft]);

  const activeDocs = useMemo(() => {
    if (pencilDraft) {
      return [
        {
          section: pencilDraft.section,
          filename: draftFilename || pencilDraft.suggestedFilename,
          title: pencilDraft.title,
          markdown: draftMarkdown || pencilDraft.markdownContent,
        },
      ];
    }
    return documents.filter((doc) => doc.section === activeSection);
  }, [documents, activeSection, pencilDraft, draftFilename, draftMarkdown]);

  const parsedDocs = useMemo(
    () =>
      activeDocs.map((doc) => ({
        ...doc,
        blocks: parseMarkdownToBlocks(doc.markdown),
      })),
    [activeDocs]
  );

  useEffect(() => {
    const el = spreadRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const shellRect = shellRef.current?.getBoundingClientRect() ?? rect;
      const pageWidth = Math.max(240, Math.floor(rect.width / 2));
      const pageHeight = Math.max(300, Math.floor(rect.height));
      const usableWidth = Math.max(180, pageWidth - 60);
      const usableHeight = Math.max(200, pageHeight - 108);
      const shellCenterY = shellRect.top + shellRect.height / 2;
      const centerYOffsetPx = Math.round(shellCenterY - window.innerHeight / 2);

      setBookMetrics((prev) =>
        Math.abs(prev.pageWidth - pageWidth) > 4 ||
        Math.abs(prev.pageHeight - pageHeight) > 4 ||
        Math.abs(prev.centerYOffsetPx - centerYOffsetPx) > 2
          ? {
              pageWidth,
              pageHeight,
              usableWidth,
              usableHeight,
              shellWidth: Math.round(shellRect.width),
              shellHeight: Math.round(shellRect.height),
              centerYOffsetPx,
            }
          : prev
      );
    };

    updateSize();
    if (typeof ResizeObserver === 'undefined') return;
    let raf = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(updateSize);
    });
    observer.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, []);

  useLayoutEffect(() => {
    const measurer = measurerRef.current;
    const heightMap = new Map<string, number>();

    if (measurer) {
      const nodes = measurer.querySelectorAll<HTMLElement>('[data-block-id]');
      nodes.forEach((node) => {
        const id = node.dataset.blockId;
        const h = node.getBoundingClientRect().height;
        if (id && h > 0) {
          heightMap.set(id, Math.ceil(h));
        }
      });
    }

    const measure = (block: PageBlock): number => {
      const measured = heightMap.get(block.id);
      if (measured && measured > 0) return measured;
      const baseId = block.id.replace(/-[ab]+$/, '');
      const baseMeasured = heightMap.get(baseId);
      if (baseMeasured && baseMeasured > 0) {
        const splitDepth = (block.id.match(/-[ab]/g) ?? []).length;
        return Math.ceil(baseMeasured / Math.pow(2, splitDepth));
      }
      return fallbackMeasureBlock(block, bookMetrics.usableWidth);
    };

    const allPages: NotebookPageData[] = [];
    let pageCounter = 1;

    if (parsedDocs.length === 0) {
      allPages.push({
        pageNumber: 1,
        section: activeSection,
        blocks: [],
      });
    } else {
      for (const doc of parsedDocs) {
        const docPages = paginateBlocks(doc.blocks, measure, {
          maxPageHeight: bookMetrics.usableHeight,
          blockGap: 6,
        });
        docPages.forEach((blocks, idx) => {
          allPages.push({
            pageNumber: pageCounter,
            section: doc.section,
            docTitle: doc.title,
            filename: doc.filename,
            blocks,
            isContinuation: idx > 0,
          });
          pageCounter += 1;
        });
      }
    }

    setPages(allPages);
    setSpreadIndex((prev) => {
      const maxSpread = Math.max(0, Math.ceil(allPages.length / 2) - 1);
      return Math.min(prev, maxSpread);
    });
  }, [parsedDocs, activeSection, bookMetrics]);

  const totalSpreads = Math.max(1, Math.ceil(pages.length / 2));
  const isTransitioning = bookState !== 'open';
  const isOverlayMode = isWritingMode || isEditingPencilSource || isTransitioning;
  const canGoPrev = spreadIndex > 0 && !isOverlayMode;
  const canGoNext = spreadIndex < totalSpreads - 1 && !isOverlayMode;

  const handleSpreadChange = useCallback((nextSpread: number) => {
    setSpreadIndex(nextSpread);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isOverlayMode) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        (e.target as HTMLElement | null)?.isContentEditable
      ) {
        return;
      }
      if (e.key === 'ArrowRight' && canGoNext) {
        e.preventDefault();
        flipBookRef.current?.flipNext();
      } else if (e.key === 'ArrowLeft' && canGoPrev) {
        e.preventDefault();
        flipBookRef.current?.flipPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOverlayMode, canGoNext, canGoPrev]);

  const shellVars = {
    '--cover-base': theme.base,
  } as CSSProperties;

  // Real active spread pages passed directly into the 3D WebGL hardcover animation
  const currentLeftPage = pages[spreadIndex * 2] ?? null;
  const currentRightPage = pages[spreadIndex * 2 + 1] ?? null;

  return (
    <div className="open-scene">
      {/* Three.js WebGL 3D Hardcover Open/Close Stage (with real written pages printed on 3D paper) */}
      {isTransitioning && (
        <ThreeCoverStage
          mode={bookState}
          coverColor={coverColor}
          leftPage={currentLeftPage}
          rightPage={currentRightPage}
          spreadWidthPx={bookMetrics.shellWidth}
          spreadHeightPx={bookMetrics.shellHeight}
          spreadCenterYOffsetPx={bookMetrics.centerYOffsetPx}
          onComplete={
            bookState === 'opening' ? onOpenTransitionComplete : onCloseTransitionComplete
          }
        />
      )}

      {/* Minimal ink-only archival index discreetly on the desk */}
      <nav
        className="desk-section-index"
        aria-label="Seções do caderno"
        style={{ visibility: isTransitioning ? 'hidden' : 'visible' }}
      >
        {SECTION_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className="desk-section-link"
            aria-selected={tab.id === (pencilDraft?.section ?? activeSection)}
            disabled={Boolean(pencilDraft) || isTransitioning}
            onClick={() => {
              setIsWritingMode(false);
              if (tab.id !== activeSection) {
                setSpreadIndex(0);
                onSelectSection(tab.id);
              }
            }}
          >
            {tab.shortLabel}
          </button>
        ))}
      </nav>

      {/* Live HTML StPageFlip Open Notebook (stays measured underneath during 3D transition) */}
      <div
        ref={shellRef}
        className="notebook-shell"
        style={{
          ...shellVars,
          visibility: isTransitioning ? 'hidden' : 'visible',
        }}
      >
        <div className="spread-pages" ref={spreadRef}>
          {isEditingPencilSource && pencilDraft ? (
            <div className="spread-overlay-grid">
              <div className="sheet sheet-left sheet-pencil">
                <div className="sheet-header">
                  <span className="sheet-section-pill">{pencilDraft.section}/</span>
                  <input
                    type="text"
                    className="pencil-filename-input"
                    value={draftFilename}
                    onChange={(e) => setDraftFilename(e.target.value)}
                    aria-label="Nome do arquivo Markdown"
                  />
                </div>
                <div className="sheet-body">
                  <textarea
                    className="pencil-edit-area"
                    value={draftMarkdown}
                    onChange={(e) => setDraftMarkdown(e.target.value)}
                    aria-label="Editar rascunho a lápis"
                  />
                </div>
                <div className="sheet-footer">
                  <button
                    type="button"
                    className="paper-action-btn"
                    onClick={() => setIsEditingPencilSource(false)}
                  >
                    ver na folha
                  </button>
                </div>
              </div>
              <div className="sheet sheet-right sheet-pencil">
                <div className="sheet-header">
                  <span className="pencil-badge">prévia a lápis</span>
                </div>
                <div className="sheet-body">
                  <p className="sheet-empty-note">
                    Clique em &ldquo;ver na folha&rdquo; para folhear o rascunho paginado.
                  </p>
                </div>
                <div className="sheet-footer" />
              </div>
            </div>
          ) : isWritingMode && !pencilDraft ? (
            <div className="spread-overlay-grid">
              <div className="sheet sheet-left">
                <div className="sheet-header">
                  <span className="sheet-section-pill">{activeSection}/</span>
                  <span>caderno aberto</span>
                </div>
                <div className="sheet-body">
                  <p className="sheet-empty-note">
                    Escreva livremente na folha ao lado. Nada é salvo no disco sem sua confirmação.
                  </p>
                </div>
                <div className="sheet-footer" />
              </div>
              <div className="sheet sheet-right">
                <div className="sheet-header">
                  <span className="sheet-section-pill">{activeSection}/</span>
                  <span>escrever livremente na folha</span>
                </div>
                <div className="sheet-body">
                  <textarea
                    className="writing-area"
                    placeholder="Digite ou cole aqui sua nota… Ela será montada no template local como rascunho a lápis antes de gravar no disco."
                    value={freeText}
                    onChange={(e) => setFreeText(e.target.value)}
                    autoFocus
                    aria-label="Texto livre na folha"
                  />
                </div>
                <div className="sheet-footer">
                  <div className="sheet-action-row">
                    <button
                      type="button"
                      className="paper-action-btn paper-action-ink"
                      disabled={isBusy || freeText.trim().length < 3}
                      onClick={async () => {
                        await onRequestEntryDraft(freeText, activeSection);
                      }}
                    >
                      {isBusy ? 'rascunhando…' : '✎ rascunhar a lápis'}
                    </button>
                    <button
                      type="button"
                      className="paper-action-btn"
                      disabled={isBusy}
                      onClick={() => setIsWritingMode(false)}
                    >
                      voltar
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <FlipBookStage
              ref={flipBookRef}
              pages={pages}
              pageWidth={bookMetrics.pageWidth}
              pageHeight={bookMetrics.pageHeight}
              isPencil={Boolean(pencilDraft)}
              onSpreadChange={handleSpreadChange}
            />
          )}
        </div>
      </div>

      {/* Discreet desk-level strip */}
      <div style={{ visibility: isTransitioning ? 'hidden' : 'visible' }}>
        {pencilDraft ? (
          <div className="desk-whisper-bar" role="region" aria-label="Ações do rascunho a lápis">
            <span className="pencil-badge">
              lápis → {pencilDraft.section}/{draftFilename}
            </span>
            <button
              type="button"
              className="paper-action-btn paper-action-ink"
              disabled={isBusy || isTransitioning}
              onClick={async () => {
                await onConfirmPencilDraft({
                  section: pencilDraft.section,
                  filename: draftFilename.trim(),
                  markdownContent: draftMarkdown,
                });
                setFreeText('');
              }}
            >
              {isBusy ? 'gravando…' : '✓ confirmar (passar a tinta)'}
            </button>
            <button
              type="button"
              className="paper-action-btn"
              disabled={isBusy || isTransitioning}
              onClick={() => setIsEditingPencilSource((v) => !v)}
            >
              {isEditingPencilSource ? 'ver folhas' : 'ajustar lápis'}
            </button>
            <button
              type="button"
              className="paper-action-btn"
              disabled={isBusy || isTransitioning}
              onClick={onDiscardPencilDraft}
            >
              ✕ descartar
            </button>
          </div>
        ) : (
          <div className="desk-whisper-bar">
            <button
              type="button"
              className="desk-whisper-btn"
              disabled={isTransitioning}
              onClick={onCloseNotebook}
            >
              ← fechar capa
            </button>
            <span>
              folha {spreadIndex + 1} de {totalSpreads} ({pages.length}{' '}
              {pages.length === 1 ? 'página' : 'páginas'})
            </span>
            <button
              type="button"
              className="desk-whisper-btn"
              disabled={!canGoPrev}
              onClick={() => flipBookRef.current?.flipPrev()}
            >
              ‹ anterior
            </button>
            <button
              type="button"
              className="desk-whisper-btn"
              disabled={!canGoNext}
              onClick={() => flipBookRef.current?.flipNext()}
            >
              próxima ›
            </button>
            <button
              type="button"
              className="paper-action-btn"
              disabled={isBusy || isTransitioning}
              onClick={() => setIsWritingMode((v) => !v)}
            >
              {isWritingMode ? 'fechar escrita' : '✎ escrever na folha'}
            </button>
            <button
              type="button"
              className="paper-action-btn"
              disabled={isBusy || isTransitioning}
              onClick={onRequestWeeklyReview}
            >
              {isBusy ? 'montando…' : '✦ revisão semanal (lápis)'}
            </button>
          </div>
        )}
      </div>

      {statusMessage && !isTransitioning && <div className="ink-toast">{statusMessage}</div>}
      {errorMessage && !isTransitioning && (
        <div className="pencil-error" role="alert">
          {errorMessage}
        </div>
      )}

      {/* Hidden offscreen twin container for deterministic DOM height measurement */}
      <div
        ref={measurerRef}
        className="paginator-measurer"
        style={{ width: `${bookMetrics.usableWidth}px` }}
        aria-hidden="true"
      >
        {parsedDocs.flatMap((doc) =>
          doc.blocks.map((block) => (
            <div key={block.id} data-block-id={block.id}>
              <PageBlockRenderer block={block} />
            </div>
          ))
        )}
      </div>
    </div>
  );
}
