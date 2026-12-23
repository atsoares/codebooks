import { describe, expect, it } from 'vitest';
import {
  BOOK_PAGE_ASPECT,
  BOOK_SPREAD_ASPECT,
  computeLockedSpreadMetrics,
  computePhysicalSpineCm,
  computeSpineWidthPx,
  getStackBinding,
} from './bookBinding';

describe('bookBinding', () => {
  it('maps primary stacks to refined muted cloth palettes', () => {
    expect(getStackBinding('Go', 'golang/go').id).toBe('sand');
    expect(getStackBinding('Rust', 'rust-lang/cargo').id).toBe('walnut');
    expect(getStackBinding('C', 'torvalds/linux').id).toBe('graphite');
    expect(getStackBinding('Ruby', 'rails/rails').id).toBe('oxblood');
    expect(getStackBinding('Markdown', 'reactjs/rfcs').id).toBe('dove');
    expect(['slate', 'cobalt', 'midnight']).toContain(
      getStackBinding('TypeScript', 'atsoares/codebooks').id
    );
  });

  it('computes variable spine thickness clamped cleanly between 40px and 88px', () => {
    const thin = computeSpineWidthPx({ pageCount: 12 });
    const medium = computeSpineWidthPx({ pageCount: 54 });
    const thick = computeSpineWidthPx({ pageCount: 160 });

    expect(thin).toBeGreaterThanOrEqual(40);
    expect(medium).toBeGreaterThan(thin);
    expect(thick).toBeLessThanOrEqual(88);
    expect(thick).toBeGreaterThan(medium);
  });

  it('locks open 3D book spread to true 6.25x9.25in (2:3) proportions across all viewports', () => {
    const viewports: Array<[number, number]> = [
      [1920, 1080], // Desktop 1080p
      [2560, 1440], // 2K / 4K scaled
      [900, 1440],  // Vertical monitor
      [1280, 720],  // Small laptop
      [840, 680],   // Tablet landscape
    ];

    for (const [vw, vh] of viewports) {
      const m = computeLockedSpreadMetrics(vw, vh);
      const actualPageRatio = m.pageWidth / m.pageHeight;
      const actualSpreadRatio = m.spreadWidth / m.spreadHeight;

      expect(Math.abs(actualPageRatio - BOOK_PAGE_ASPECT)).toBeLessThan(0.015);
      expect(Math.abs(actualSpreadRatio - BOOK_SPREAD_ASPECT)).toBeLessThan(0.025);
    }
  });

  it('formats realistic physical spine cm for Colophon', () => {
    expect(computePhysicalSpineCm(16)).toMatch(/^\d+\.\d{2}cm$/);
    expect(computePhysicalSpineCm(120)).toBe('1.24cm');
  });
});
