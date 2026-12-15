import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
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
import { PageBlockRenderer } from './PageBlockRenderer';

export interface NotebookDocumentInput {
  section: JournalSection;
  filename: string;
  title: string;
  markdown: string;
}

interface NotebookSpreadProps {
  coverColor: CoverColorId;
  documents: NotebookDocumentInput[];
  activeSection: JournalSection;
  pencilDraft: PencilDraftProposal | null;
  isBusy: boolean;
  statusMessage: string | null;
  errorMessage: string | null;
  onSelectSection: (section: JournalSection) => void;
  onCloseNotebook: () => void;
  onRequestEntryDraft: (rawText: string, section: JournalSection) => Promise<void>;
  onRequestWeeklyReview: () => Promise<void>;
  onConfirmPencilDraft: (draft: {
    section: JournalSection;
    filename: string;
    markdownContent: string;
  }) => Promise<void>;
  onDiscardPencilDraft: () => void;
}

interface FlipAnimationState {
  direction: 'next' | 'prev';
  fromSpread: number;
  toSpread: number;
}

function SheetFace({
  side,
  page,
  isPencil = false,
}: {
  side: 'left' | 'right';
  page: NotebookPageData | null;
  isPencil?: boolean;
}) {
  return (
    <div className={`sheet sheet-${side}${isPencil ? ' sheet-pencil' : ''}`}>
      <div className="sheet-header">
        <span className="sheet-section-pill">
          {page ? `${page.section}/` : ''}
        </span>
        {isPencil ? (
          <span className="pencil-badge">rascunho a lápis — não salvo</span>
        ) : (
          <span className="sheet-filename" title={page?.filename}>
            {page?.filename ?? ''}
          </span>
        )}
      </div>

      <div className="sheet-body" data-testid={`sheet-body-${side}`}>
        {page && page.blocks.length > 0 ? (
          page.blocks.map((block) => <PageBlockRenderer key={block.id} block={block} />)
        ) : (
          <p className="sheet-empty-note">folha em branco</p>
        )}
      </div>

      <div className="sheet-footer">
        <span>{page?.isContinuation ? 'cont.' : ''}</span>
        <span>{page ? String(page.pageNumber) : ''}</span>
      </div>
    </div>
  );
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
  coverColor,
  documents,
  activeSection,
  pencilDraft,
  isBusy,
  statusMessage,
  errorMessage,
  onSelectSection,
  onCloseNotebook,
  onRequestEntryDraft,
  onRequestWeeklyReview,
  onConfirmPencilDraft,
  onDiscardPencilDraft,
}: NotebookSpreadProps) {
  const theme = COVER_THEMES.find((t) => t.id === coverColor) ?? COVER_THEMES[0];
  const spreadRef = useRef<HTMLDivElement | null>(null);
  const measurerRef = useRef<HTMLDivElement | null>(null);

  const [sheetMetrics, setSheetMetrics] = useState({ width: 390, height: 480 });
  const [pages, setPages] = useState<NotebookPageData[]>([]);
  const [spreadIndex, setSpreadIndex] = useState(0);
  const [flipState, setFlipState] = useState<FlipAnimationState | null>(null);

  // Free-text writing mode on the sheet (MVP-06)
  const [isWritingMode, setIsWritingMode] = useState(false);
  const [freeText, setFreeText] = useState('');

  // Editable fields for the active "rascunho a lápis" before confirming to ink
  const [draftFilename, setDraftFilename] = useState('');
  const [draftMarkdown, setDraftMarkdown] = useState('');
  const [isEditingPencilSource, setIsEditingPencilSource] = useState(false);

  const dragStartXRef = useRef<number | null>(null);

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
      const usableWidth = Math.max(200, Math.floor(rect.width / 2 - 60));
      const usableHeight = Math.max(200, Math.floor(rect.height - 108));
      setSheetMetrics((prev) =>
        Math.abs(prev.width - usableWidth) > 4 || Math.abs(prev.height - usableHeight) > 4
          ? { width: usableWidth, height: usableHeight }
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
      return fallbackMeasureBlock(block, sheetMetrics.width);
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
          maxPageHeight: sheetMetrics.height,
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
  }, [parsedDocs, activeSection, sheetMetrics]);

  const totalSpreads = Math.max(1, Math.ceil(pages.length / 2));
  const canGoPrev = spreadIndex > 0 && !flipState && !isWritingMode && !isEditingPencilSource;
  const canGoNext =
    spreadIndex < totalSpreads - 1 && !flipState && !isWritingMode && !isEditingPencilSource;

  const triggerFlip = useCallback(
    (direction: 'next' | 'prev') => {
      if (flipState || isWritingMode || isEditingPencilSource) return;
      const target = direction === 'next' ? spreadIndex + 1 : spreadIndex - 1;
      if (target < 0 || target >= totalSpreads) return;

      const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (reducedMotion) {
        setSpreadIndex(target);
        return;
      }

      setFlipState({ direction, fromSpread: spreadIndex, toSpread: target });
      window.setTimeout(() => {
        setSpreadIndex(target);
        setFlipState(null);
      }, 610);
    },
    [flipState, spreadIndex, totalSpreads, isWritingMode, isEditingPencilSource]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        (e.target as HTMLElement | null)?.isContentEditable
      ) {
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        triggerFlip('next');
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        triggerFlip('prev');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [triggerFlip]);

  const handleEdgePointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    dragStartXRef.current = e.clientX;
  };

  const handleEdgePointerUp = (
    side: 'next' | 'prev',
    e: ReactPointerEvent<HTMLButtonElement>
  ) => {
    const startX = dragStartXRef.current;
    dragStartXRef.current = null;
    if (startX === null) {
      triggerFlip(side);
      return;
    }
    const dx = e.clientX - startX;
    if (Math.abs(dx) < 12) {
      triggerFlip(side);
    } else if (side === 'next' && dx < -18) {
      triggerFlip('next');
    } else if (side === 'prev' && dx > 18) {
      triggerFlip('prev');
    }
  };

  const activeLeftIdx =
    flipState?.direction === 'prev' ? flipState.toSpread * 2 : spreadIndex * 2;
  const activeRightIdx =
    flipState?.direction === 'next' ? flipState.toSpread * 2 + 1 : spreadIndex * 2 + 1;

  const leftPage = pages[activeLeftIdx] ?? null;
  const rightPage = pages[activeRightIdx] ?? null;

  const flipFrontPage =
    flipState?.direction === 'next'
      ? pages[flipState.fromSpread * 2 + 1] ?? null
      : flipState?.direction === 'prev'
        ? pages[flipState.fromSpread * 2] ?? null
        : null;

  const flipBackPage =
    flipState?.direction === 'next'
      ? pages[flipState.toSpread * 2] ?? null
      : flipState?.direction === 'prev'
        ? pages[flipState.toSpread * 2 + 1] ?? null
        : null;

  const shellVars = { '--cover-base': theme.base } as CSSProperties;

  return (
    <div className="open-scene">
      <div className="notebook-shell" style={shellVars}>
        {/* 5 physical section tabs mapped to the 5 real repo directories (MVP-05) */}
        <nav className="section-tabs" aria-label="Seções do caderno">
          {SECTION_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className="section-tab"
              style={{ '--tab-accent': tab.accent } as CSSProperties}
              aria-selected={tab.id === (pencilDraft?.section ?? activeSection)}
              title={tab.label}
              onClick={() => {
                if (pencilDraft) return;
                setIsWritingMode(false);
                if (tab.id !== activeSection) {
                  setSpreadIndex(0);
                  onSelectSection(tab.id);
                }
              }}
            >
              <span className="section-tab-text">{tab.shortLabel}</span>
            </button>
          ))}
        </nav>

        <div className="spread-pages" ref={spreadRef}>
          {/* Left sheet */}
          {isEditingPencilSource && pencilDraft ? (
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
          ) : (
            <SheetFace side="left" page={leftPage} isPencil={Boolean(pencilDraft)} />
          )}

          {/* Right sheet: Writing sheet OR paginated content / pencil draft */}
          {isWritingMode && !pencilDraft ? (
            <div className="sheet sheet-right">
              <div className="sheet-header">
                <span className="sheet-section-pill">{activeSection}/</span>
                <span>escrever livremente na folha</span>
              </div>
              <div className="sheet-body">
                <textarea
                  className="writing-area"
                  placeholder="Digite ou cole aqui o que você está estudando, testando ou pensando… O agente vai estruturar como rascunho a lápis antes de gravar no disco."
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
          ) : (
            <SheetFace side="right" page={rightPage} isPencil={Boolean(pencilDraft)} />
          )}

          <div className="spine-seam" aria-hidden="true" />

          {/* Edge triggers for click or drag page-flip */}
          <button
            type="button"
            className="flip-edge-trigger flip-edge-prev"
            disabled={!canGoPrev}
            aria-label="Página anterior"
            onPointerDown={handleEdgePointerDown}
            onPointerUp={(e) => handleEdgePointerUp('prev', e)}
          />
          <button
            type="button"
            className="flip-edge-trigger flip-edge-next"
            disabled={!canGoNext}
            aria-label="Próxima página"
            onPointerDown={handleEdgePointerDown}
            onPointerUp={(e) => handleEdgePointerUp('next', e)}
          />

          {/* 3D turning leaf */}
          {flipState && (
            <div
              className={`flip-leaf flip-leaf-${flipState.direction}`}
              aria-hidden="true"
            >
              <div className="flip-face">
                <SheetFace
                  side={flipState.direction === 'next' ? 'right' : 'left'}
                  page={flipFrontPage}
                  isPencil={Boolean(pencilDraft)}
                />
              </div>
              <div className="flip-face flip-face-back">
                <SheetFace
                  side={flipState.direction === 'next' ? 'left' : 'right'}
                  page={flipBackPage}
                  isPencil={Boolean(pencilDraft)}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Discreet desk-level strip: Pencil Draft confirmation OR subtle notebook actions */}
      {pencilDraft ? (
        <div className="desk-whisper-bar" role="region" aria-label="Ações do rascunho a lápis">
          <span className="pencil-badge">
            lápis → {pencilDraft.section}/{draftFilename}
          </span>
          <button
            type="button"
            className="paper-action-btn paper-action-ink"
            disabled={isBusy}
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
            disabled={isBusy}
            onClick={() => setIsEditingPencilSource((v) => !v)}
          >
            {isEditingPencilSource ? 'ver folhas' : 'ajustar lápis'}
          </button>
          <button
            type="button"
            className="paper-action-btn"
            disabled={isBusy}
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
            onClick={() => triggerFlip('prev')}
          >
            ‹ anterior
          </button>
          <button
            type="button"
            className="desk-whisper-btn"
            disabled={!canGoNext}
            onClick={() => triggerFlip('next')}
          >
            próxima ›
          </button>
          <button
            type="button"
            className="paper-action-btn"
            disabled={isBusy}
            onClick={() => setIsWritingMode((v) => !v)}
          >
            {isWritingMode ? 'fechar escrita' : '✎ escrever na folha'}
          </button>
          <button
            type="button"
            className="paper-action-btn"
            disabled={isBusy}
            onClick={onRequestWeeklyReview}
          >
            {isBusy ? 'sintetizando…' : '✦ revisão semanal (lápis)'}
          </button>
        </div>
      )}

      {statusMessage && <div className="ink-toast">{statusMessage}</div>}
      {errorMessage && (
        <div className="pencil-error" role="alert">
          {errorMessage}
        </div>
      )}

      {/* Hidden offscreen twin container for deterministic DOM height measurement */}
      <div
        ref={measurerRef}
        className="paginator-measurer"
        style={{ width: `${sheetMetrics.width}px` }}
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
