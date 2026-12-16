export interface ElasticNode {
  x: number;
  vx: number;
}

export interface ElasticSimState {
  nodes: ElasticNode[];
  anchorX: number;
}

export interface ElasticStepParams {
  dt: number;
  pinnedIndex: number | null;
  pinnedX: number;
  targetAnchorX: number;
  /** True when the elastic is resting/snapping against the hardcover surface */
  collideWithCover: boolean;
}

export const ELASTIC_NODE_COUNT = 19;

export function createElasticState(initialX = 0): ElasticSimState {
  return {
    anchorX: initialX,
    nodes: Array.from({ length: ELASTIC_NODE_COUNT }, () => ({
      x: initialX,
      vx: 0,
    })),
  };
}

/**
 * Advances a 1D spring-mass-damper string simulation (Hooke's law + hardcover collision).
 * Produces realistic taut tension when hooked by a finger and physical twang/rebound when released.
 */
export function stepElasticPhysics(
  state: ElasticSimState,
  params: ElasticStepParams
): boolean {
  const { dt, pinnedIndex, pinnedX, targetAnchorX, collideWithCover } = params;
  const clampedDt = Math.min(0.032, Math.max(0.004, dt));
  const substeps = 4;
  const h = clampedDt / substeps;

  const kNeighbor = 920; // High tensile stiffness along the elastic strap
  const kRestore = pinnedIndex !== null ? 8 : 55; // Gentle pull back to cover groove
  const damping = pinnedIndex !== null ? 14 : 9.5; // Allows subtle realistic rubber twang on release

  const n = state.nodes.length;
  const nodes = state.nodes;

  for (let s = 0; s < substeps; s++) {
    // Smoothly move top/bottom anchor points toward targetAnchorX
    state.anchorX += (targetAnchorX - state.anchorX) * Math.min(1, h * 18);
    nodes[0].x = state.anchorX;
    nodes[0].vx = 0;
    nodes[n - 1].x = state.anchorX;
    nodes[n - 1].vx = 0;

    // Apply finger-width hook constraint when dragging or hovering
    if (pinnedIndex !== null && pinnedIndex > 0 && pinnedIndex < n - 1) {
      nodes[pinnedIndex].x = pinnedX;
      nodes[pinnedIndex].vx = 0;
    }

    const forces = new Array<number>(n).fill(0);
    for (let i = 1; i < n - 1; i++) {
      if (i === pinnedIndex) continue;
      const left = nodes[i - 1].x;
      const right = nodes[i + 1].x;
      const cur = nodes[i].x;

      const fTension = kNeighbor * (left - cur + (right - cur));
      const fRestoring = -kRestore * (cur - state.anchorX);
      forces[i] = fTension + fRestoring;
    }

    const dampFactor = Math.exp(-damping * h);
    for (let i = 1; i < n - 1; i++) {
      if (i === pinnedIndex) continue;
      const node = nodes[i];
      node.vx = (node.vx + forces[i] * h) * dampFactor;
      node.x += node.vx * h;

      // Hardcover physical stop: elastic cannot pass through the board; rebounds lightly
      if (collideWithCover && node.x < 0) {
        node.x = 0;
        if (node.vx < -12) {
          node.vx = -node.vx * 0.28;
        } else {
          node.vx = 0;
        }
      }
    }
  }

  // Return true while the band still has noticeable kinetic or potential energy
  if (pinnedIndex !== null) return true;
  if (Math.abs(state.anchorX - targetAnchorX) > 0.15) return true;
  for (let i = 1; i < n - 1; i++) {
    if (Math.abs(nodes[i].x - state.anchorX) > 0.15 || Math.abs(nodes[i].vx) > 0.6) {
      return true;
    }
  }
  return false;
}

/**
 * Converts simulated nodes into a smooth SVG cubic Bézier path (Catmull-Rom spline).
 */
export function buildSmoothElasticPath(
  nodes: ElasticNode[],
  baseX: number,
  height: number
): string {
  const n = nodes.length;
  if (n < 2) return '';

  const pts = nodes.map((node, i) => ({
    x: baseX + node.x,
    y: -8 + (i / (n - 1)) * (height + 16),
  }));

  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(n - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}
