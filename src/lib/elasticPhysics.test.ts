import { describe, expect, it } from 'vitest';
import {
  buildSmoothElasticPath,
  createElasticState,
  ELASTIC_NODE_COUNT,
  stepElasticPhysics,
} from './elasticPhysics';

describe('elasticPhysics — spring-mass-damper Moleskine strap', () => {
  it('propagates realistic tension to neighbors when a node is hooked and pulled', () => {
    const state = createElasticState(0);
    const mid = Math.floor(ELASTIC_NODE_COUNT / 2);

    for (let i = 0; i < 30; i++) {
      stepElasticPhysics(state, {
        dt: 0.016,
        pinnedIndex: mid,
        pinnedX: 45,
        targetAnchorX: 0,
        collideWithCover: true,
      });
    }

    expect(state.nodes[mid].x).toBe(45);
    expect(state.nodes[mid - 1].x).toBeGreaterThan(25);
    expect(state.nodes[mid + 1].x).toBeGreaterThan(25);
    expect(state.nodes[0].x).toBe(0);
    expect(state.nodes[ELASTIC_NODE_COUNT - 1].x).toBe(0);
  });

  it('snaps back and settles on the hardcover surface without penetrating below 0', () => {
    const state = createElasticState(0);
    const mid = Math.floor(ELASTIC_NODE_COUNT / 2);

    // Pull outward
    for (let i = 0; i < 20; i++) {
      stepElasticPhysics(state, {
        dt: 0.016,
        pinnedIndex: mid,
        pinnedX: 40,
        targetAnchorX: 0,
        collideWithCover: true,
      });
    }

    // Release and let spring-damper settle
    for (let i = 0; i < 120; i++) {
      stepElasticPhysics(state, {
        dt: 0.016,
        pinnedIndex: null,
        pinnedX: 0,
        targetAnchorX: 0,
        collideWithCover: true,
      });
      for (const node of state.nodes) {
        expect(node.x).toBeGreaterThanOrEqual(0);
      }
    }

    expect(state.nodes[mid].x).toBeLessThan(0.5);
  });

  it('generates a valid smooth cubic Bezier SVG path', () => {
    const state = createElasticState(0);
    const path = buildSmoothElasticPath(state.nodes, 36, 600);
    expect(path.startsWith('M ')).toBe(true);
    expect(path).toContain(' C ');
  });
});
