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
  onSelectSection: (section: JournalSection) => void;
  onCloseNotebook: () => void;
}

interface FlipAnimationState {
  direction: 'next' | 'prev';
  fromSpread: number;
  toSpread: number;
}

function SheetFace({
  side,
  page,
}: {
  side: 'left' | 'right';
  page: NotebookPageData | null;
}) {
  return (
    <div className={`sheet sheet-${side}`}>
      <div className="sheet-header">
        <span className="sheet-section-pill">
          {page ? `${page.section}/` : ''}
        </span>
        <span className="sheet-filename" title={page?.filename}>
          {page?.filename ?? ''}
        </span>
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

/**
 * Estimates block height in JSDOM / initial render before DOM measurement completes.
 */
function fallbackMeasureBlock(block: PageBlock, sheetWidth: number): number {
  const charsPerLine = Math.max(28, Math.floor((sheetWidth - 60) / 7.4));
  switch (block.type) {
    case 'heading':
      return block.level === 1 ? 34 : block.level === 2 ? 28 : 24;
    case 'hr':
      return 14;
    case 'code': {
      const lines = block.text.split('\n').reduce((acc, l) => acc + Math.max(1, Math.ceil(l.length / 44)), 0);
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
  onSelectSection,
  onCloseNotebook,
}: NotebookSpreadProps) {
  const theme = COVER_THEMES.find((t) => t.id === coverColor) ?? COVER_THEMES[0];
  const spreadRef = useRef<HTMLDivElement | null>(null);
  const measurerRef = useRef<HTMLDivElement | null>(null);

  const [sheetMetrics, setSheetMetrics] = useState({ width: 390, height: 480 });
  const [pages, setPages] = useState<NotebookPageData[]>([]);
  const [spreadIndex, setSpreadIndex] = useState(0);
  const [flipState, setFlipState] = useState<FlipAnimationState | null>(null);

  // Track pointer drag on edges for physical swipe-to-flip
  const dragStartXRef = useRef<number | null>(null);
  const dragSideRef = useRef<'next' | 'prev' | null>(null);

  const sectionDocs = useMemo(
    () => documents.filter((doc) => doc.section === activeSection),
    [documents, activeSection]
  );

  // Parsed blocks for all documents in the active section
  const parsedDocs = useMemo(
    () =>
      sectionDocs.map((doc) => ({
        ...doc,
        blocks: parseMarkdownToBlocks(doc.markdown),
      })),
    [sectionDocs]
  );

  // Observe spread dimensions so pagination adapts cleanly on window resize
  useEffect(() => {
    const el = spreadRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      // Each sheet is half the spread width; subtract horizontal/vertical paddings + header/footer
      const usableWidth = Math.max(200, Math.floor(rect.width / 2 - 60));
      const usableHeight = Math.max(200, Math.floor(rect.height - 102));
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

  // Measure actual rendered block heights in offscreen twin container and paginate deterministically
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
      // For split blocks (id-a / id-b), scale proportionally if parent was measured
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
  const canGoPrev = spreadIndex > 0 && !flipState;
  const canGoNext = spreadIndex < totalSpreads - 1 && !flipState;

  const triggerFlip = useCallback(
    (direction: 'next' | 'prev') => {
      if (flipState) return;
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
    [flipState, spreadIndex, totalSpreads]
  );

  // Keyboard navigation (ArrowRight / ArrowLeft) when not typing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement | null)?.isContentEditable) {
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

  const handleEdgePointerDown = (
    side: 'next' | 'prev',
    e: ReactPointerEvent<HTMLButtonElement>
  ) => {
    dragStartXRef.current = e.clientX;
    dragSideRef.current = side;
  };

  const handleEdgePointerUp = (
    side: 'next' | 'prev',
    e: ReactPointerEvent<HTMLButtonElement>
  ) => {
    const startX = dragStartXRef.current;
    dragStartXRef.current = null;
    dragSideRef.current = null;

    if (startX === null) {
      triggerFlip(side);
      return;
    }
    const dx = e.clientX - startX;
    // Accept either a simple click (|dx| < 12) or a directional drag across the edge
    if (Math.abs(dx) < 12) {
      triggerFlip(side);
    } else if (side === 'next' && dx < -18) {
      triggerFlip('next');
    } else if (side === 'prev' && dx > 18) {
      triggerFlip('prev');
    }
  };

  // Determine which pages sit underneath during a 3D flip
  const activeLeftIdx =
    flipState?.direction === 'prev' ? flipState.toSpread * 2 : spreadIndex * 2;
  const activeRightIdx =
    flipState?.direction === 'next' ? flipState.toSpread * 2 + 1 : spreadIndex * 2 + 1;

  const leftPage = pages[activeLeftIdx] ?? null;
  const rightPage = pages[activeRightIdx] ?? null;

  // Front and back faces of the flipping leaf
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

  const shellVars = {
    '--cover-base': theme.base,
  } as CSSProperties;

  return (
    <div className="open-scene">
      <div className="notebook-shell" style={shellVars}>
        {/* 5 physical section tabs on the right edge (MVP-05) */}
        <nav className="section-tabs" aria-label="Seções do caderno">
          {SECTION_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className="section-tab"
              style={{ '--tab-accent': tab.accent } as CSSProperties}
              aria-selected={tab.id === activeSection}
              title={tab.label}
              onClick={() => {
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
          <SheetFace side="left" page={leftPage} />
          <SheetFace side="right" page={rightPage} />
          <div className="spine-seam" aria-hidden="true" />

          {/* Interactive edge zones for click or drag page-flip */}
          <button
            type="button"
            className="flip-edge-trigger flip-edge-prev"
            disabled={!canGoPrev}
            aria-label="Página anterior"
            onPointerDown={(e) => handleEdgePointerDown('prev', e)}
            onPointerUp={(e) => handleEdgePointerUp('prev', e)}
          />
          <button
            type="button"
            className="flip-edge-trigger flip-edge-next"
            disabled={!canGoNext}
            aria-label="Próxima página"
            onPointerDown={(e) => handleEdgePointerDown('next', e)}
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
                />
              </div>
              <div className="flip-face flip-face-back">
                <SheetFace
                  side={flipState.direction === 'next' ? 'left' : 'right'}
                  page={flipBackPage}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Discreet desk-level navigation whisper (not a SaaS toolbar) */}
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
      </div>

      {/* Hidden offscreen twin container for exact DOM height measurement */}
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
