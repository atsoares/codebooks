import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  buildSmoothElasticPath,
  createElasticState,
  ELASTIC_NODE_COUNT,
  stepElasticPhysics,
} from '../lib/elasticPhysics';
import { COVER_THEMES, type CoverColorId, type CoverTheme } from '../types/notebook';

interface ClosedCoverProps {
  selectedColor: CoverColorId;
  justClosed?: boolean;
  onSelectColor: (color: CoverColorId) => void;
  onOpenNotebook: () => void;
}

type ElasticMode = 'idle' | 'hover' | 'dragging' | 'releasing-open' | 'putting-on';

export function ClosedCover({
  selectedColor,
  justClosed = false,
  onSelectColor,
  onOpenNotebook,
}: ClosedCoverProps) {
  const theme: CoverTheme =
    COVER_THEMES.find((t) => t.id === selectedColor) ?? COVER_THEMES[0];

  const patternId = useId();
  const coverRef = useRef<HTMLDivElement | null>(null);
  const simRef = useRef(createElasticState(justClosed ? 52 : 0));
  const modeRef = useRef<ElasticMode>(justClosed ? 'putting-on' : 'idle');
  const pinnedIndexRef = useRef<number | null>(null);
  const pinnedXRef = useRef(0);
  const targetAnchorXRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const dragStartRef = useRef<{ x: number; pointerId: number } | null>(null);

  const [isDraggingUI, setIsDraggingUI] = useState(false);
  const [bandPath, setBandPath] = useState(() =>
    buildSmoothElasticPath(simRef.current.nodes, 36, 600)
  );
  const [maxPull, setMaxPull] = useState(justClosed ? 52 : 0);
  const [bandOpacity, setBandOpacity] = useState(justClosed ? 0 : 1);

  const syncVisuals = useCallback(() => {
    const nodes = simRef.current.nodes;
    setBandPath(buildSmoothElasticPath(nodes, 36, 600));
    let peak = 0;
    for (const node of nodes) {
      if (node.x > peak) peak = node.x;
    }
    setMaxPull(peak);
  }, []);

  const startLoop = useCallback(() => {
    if (rafRef.current !== null) return;
    lastTimeRef.current = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTimeRef.current) / 1000;
      lastTimeRef.current = now;

      const mode = modeRef.current;
      const collideWithCover = mode !== 'releasing-open';

      const stillActive = stepElasticPhysics(simRef.current, {
        dt,
        pinnedIndex: pinnedIndexRef.current,
        pinnedX: pinnedXRef.current,
        targetAnchorX: targetAnchorXRef.current,
        collideWithCover,
      });

      if (mode === 'putting-on') {
        setBandOpacity((prev) => Math.min(1, prev + dt * 5.5));
      } else if (mode === 'releasing-open') {
        const anchorProgress = Math.min(1, simRef.current.anchorX / 48);
        setBandOpacity(Math.max(0, 1 - anchorProgress * 1.2));
        if (anchorProgress >= 0.92) {
          rafRef.current = null;
          onOpenNotebook();
          return;
        }
      }

      syncVisuals();

      if (stillActive || mode === 'dragging' || mode === 'hover' || mode === 'releasing-open') {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
        if (mode === 'putting-on') {
          modeRef.current = 'idle';
          setBandOpacity(1);
        }
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [onOpenNotebook, syncVisuals]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  // When notebook finishes closing, physically stretch the elastic back from the right edge onto the cover
  useEffect(() => {
    if (!justClosed) return;
    const reducedMotion = Boolean(
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    );
    if (reducedMotion) {
      simRef.current = createElasticState(0);
      modeRef.current = 'idle';
      setBandOpacity(1);
      syncVisuals();
      return;
    }

    // Start curved outward from the right corner as if a hand is wrapping it back over the book
    simRef.current = createElasticState(46);
    const mid = Math.floor(ELASTIC_NODE_COUNT / 2);
    simRef.current.nodes[mid].x = 64;
    simRef.current.nodes[mid - 1].x = 60;
    simRef.current.nodes[mid + 1].x = 60;
    modeRef.current = 'putting-on';
    pinnedIndexRef.current = null;
    targetAnchorXRef.current = 0;
    setBandOpacity(0.1);
    syncVisuals();
    startLoop();
  }, [justClosed, startLoop, syncVisuals]);

  const triggerReleaseAndOpen = useCallback(
    (hookNodeIdx: number) => {
      const reducedMotion = Boolean(
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      );
      if (reducedMotion) {
        onOpenNotebook();
        return;
      }

      modeRef.current = 'releasing-open';
      pinnedIndexRef.current = null;
      targetAnchorXRef.current = 54;
      // Impart realistic outward flick velocity at the hooked point
      const node = simRef.current.nodes[hookNodeIdx];
      if (node) {
        node.vx = Math.max(node.vx, 280);
      }
      startLoop();
    },
    [onOpenNotebook, startLoop]
  );

  const getNodeIndexFromClientY = (clientY: number): number => {
    const rect = coverRef.current?.getBoundingClientRect();
    if (!rect || rect.height <= 0) return Math.floor(ELASTIC_NODE_COUNT / 2);
    const ratio = Math.max(0.12, Math.min(0.88, (clientY - rect.top) / rect.height));
    return Math.max(
      2,
      Math.min(ELASTIC_NODE_COUNT - 3, Math.round(ratio * (ELASTIC_NODE_COUNT - 1)))
    );
  };

  const handleElasticPointerEnter = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (modeRef.current === 'dragging' || modeRef.current === 'releasing-open') return;
    modeRef.current = 'hover';
    pinnedIndexRef.current = getNodeIndexFromClientY(e.clientY);
    pinnedXRef.current = 11;
    targetAnchorXRef.current = 0;
    startLoop();
  };

  const handleElasticPointerLeave = () => {
    if (modeRef.current !== 'hover') return;
    modeRef.current = 'idle';
    pinnedIndexRef.current = null;
    targetAnchorXRef.current = 0;
    startLoop();
  };

  const handleElasticPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (modeRef.current === 'releasing-open') return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragStartRef.current = { x: e.clientX, pointerId: e.pointerId };
    modeRef.current = 'dragging';
    setIsDraggingUI(true);
    pinnedIndexRef.current = getNodeIndexFromClientY(e.clientY);
    pinnedXRef.current = 14;
    targetAnchorXRef.current = 0;
    startLoop();
  };

  const handleElasticPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragStartRef.current;
    if (!drag || drag.pointerId !== e.pointerId) {
      if (modeRef.current === 'hover') {
        pinnedIndexRef.current = getNodeIndexFromClientY(e.clientY);
      }
      return;
    }
    e.stopPropagation();
    const dx = Math.max(0, e.clientX - drag.x);
    pinnedIndexRef.current = getNodeIndexFromClientY(e.clientY);
    // Physical rubber resistance curve: stretches freely then tightens near the cover edge
    pinnedXRef.current = 14 + Math.min(54, dx * 0.88);
    // Top/bottom edges begin creeping toward the right corner once stretched past 26px
    targetAnchorXRef.current = dx > 26 ? Math.min(18, (dx - 26) * 0.45) : 0;
  };

  const handleElasticPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragStartRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    dragStartRef.current = null;
    setIsDraggingUI(false);

    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const dx = e.clientX - drag.x;
    const hookIdx = pinnedIndexRef.current ?? Math.floor(ELASTIC_NODE_COUNT / 2);

    if (dx >= 34) {
      // Pulled past the right cover edge -> slip off with real recoil & open 3D book!
      triggerReleaseAndOpen(hookIdx);
    } else {
      // Released early -> physical rubber-band twang back onto hardcover!
      modeRef.current = 'idle';
      pinnedIndexRef.current = null;
      targetAnchorXRef.current = 0;
      startLoop();
    }
  };

  const coverVars = {
    '--cover-base': theme.base,
    '--cover-band': theme.band,
    '--cover-text': theme.text,
  } as CSSProperties;

  // Poisson effect: real elastic band thins slightly as it is stretched taut
  const stretchFactor = Math.min(1, maxPull / 60);
  const dynamicStrokeWidth = 12.2 - stretchFactor * 2.4;
  const shadowOffsetX = -2.5 - stretchFactor * 9;
  const shadowOffsetY = 2 + stretchFactor * 5;

  return (
    <div className="closed-scene" style={coverVars}>
      <div className="closed-book-container">
        <button
          type="button"
          className="closed-book-wrapper"
          onClick={() => {
            if (modeRef.current === 'releasing-open' || modeRef.current === 'dragging') return;
            triggerReleaseAndOpen(Math.floor(ELASTIC_NODE_COUNT / 2));
          }}
          aria-label="Abrir caderno Brainstorm Engineer Journal"
        >
          <div className="closed-book-pages" aria-hidden="true" />
          <div className="closed-book-cover" ref={coverRef}>
            <div className="closed-book-spine" aria-hidden="true" />

            <div className="cover-header">
              <span className="cover-repo-tag">brainstorm-engineer-journal</span>
              <h1 className="cover-title">Brainstorm Engineer Journal</h1>
              <p className="cover-subtitle">learning how to learn</p>
            </div>

            <div className="cover-footer">
              <span>caderno quadriculado</span>
              <span className="cover-open-hint">abrir caderno →</span>
            </div>
          </div>
        </button>

        {/* Interactive physics-simulated Moleskine elastic strap */}
        <div
          className={`elastic-hit-zone${isDraggingUI ? ' is-dragging' : ''}`}
          role="slider"
          aria-label="Puxar elástico para abrir o caderno"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(stretchFactor * 100)}
          tabIndex={-1}
          onPointerEnter={handleElasticPointerEnter}
          onPointerLeave={handleElasticPointerLeave}
          onPointerDown={handleElasticPointerDown}
          onPointerMove={handleElasticPointerMove}
          onPointerUp={handleElasticPointerUp}
          onPointerCancel={handleElasticPointerUp}
        >
          <svg
            className="elastic-svg"
            viewBox="0 0 110 600"
            preserveAspectRatio="none"
            style={{ opacity: bandOpacity }}
            aria-hidden="true"
          >
            <defs>
              {/* Woven ribbed elastic strap micro-texture */}
              <pattern
                id={patternId}
                width="6"
                height="4"
                patternUnits="userSpaceOnUse"
              >
                <rect width="6" height="4" fill={theme.band} />
                <line
                  x1="0"
                  y1="1"
                  x2="6"
                  y2="1"
                  stroke="rgba(255,255,255,0.06)"
                  strokeWidth="1"
                />
                <line
                  x1="0"
                  y1="3"
                  x2="6"
                  y2="3"
                  stroke="rgba(0,0,0,0.22)"
                  strokeWidth="1"
                />
              </pattern>
            </defs>

            {/* Dynamic cast shadow separating physically as the strap lifts off the cover */}
            <path
              d={bandPath}
              fill="none"
              stroke={`rgba(16, 10, 6, ${(0.38 - stretchFactor * 0.14).toFixed(2)})`}
              strokeWidth={dynamicStrokeWidth + 1.5}
              transform={`translate(${shadowOffsetX.toFixed(1)}, ${shadowOffsetY.toFixed(1)})`}
            />

            {/* Woven physical elastic strap */}
            <path
              d={bandPath}
              fill="none"
              stroke={`url(#${patternId})`}
              strokeWidth={dynamicStrokeWidth}
              strokeLinecap="round"
            />

            {/* Subtle top-edge highlight catching desk light */}
            <path
              d={bandPath}
              fill="none"
              stroke="rgba(255, 255, 255, 0.1)"
              strokeWidth={1.6}
              transform="translate(-2.4, 0)"
            />
          </svg>
        </div>
      </div>

      <div className="cover-swatch-bar" role="group" aria-label="Escolher cor da capa">
        <span className="cover-swatch-label">capa:</span>
        {COVER_THEMES.map((item) => (
          <button
            key={item.id}
            type="button"
            className="cover-swatch"
            style={{ backgroundColor: item.base }}
            aria-label={`Capa ${item.label}`}
            aria-pressed={item.id === selectedColor}
            title={item.label}
            onClick={() => onSelectColor(item.id)}
          />
        ))}
      </div>
    </div>
  );
}
