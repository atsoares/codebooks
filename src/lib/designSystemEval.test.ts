import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('Site-Wide Layout & Design System Static Eval Suite', () => {
  const tokensCss = read('src/styles/tokens.css');
  const designSystemCss = read('src/styles/design-system.css');
  const v2Css = read('src/styles/codebooks-v2.css');
  const libraryTsx = read('src/components/DeveloperLibrary.tsx');
  const buildingTsx = read('src/components/BookGeneratingModal.tsx');

  it('enforces the 2-Pattern Typography Token System (Inter + Newsreader + JetBrains Mono)', () => {
    expect(tokensCss).toContain('--font-body:');
    expect(tokensCss).toContain('--font-editorial:');
    expect(tokensCss).toContain('--font-mono:');
    expect(v2Css).toContain('--cb-font-sans:');
    expect(v2Css).toContain('--cb-font-serif:');
    expect(v2Css).toContain('--cb-font-mono:');
  });

  it('preserves all canonical Design System primitives in design-system.css', () => {
    const requiredPrimitives = [
      '.ds-btn',
      '.ds-btn-primary',
      '.ds-btn-secondary',
      '.ds-modal-backdrop',
      '.ds-modal',
      '.ds-field',
      '.ds-pill',
      '.ds-stat-strip',
      '.ds-code-block',
    ];
    for (const cls of requiredPrimitives) {
      expect(designSystemCss).toContain(cls);
    }
  });

  it('guarantees Light & Dark theme contrast parity for critical feedback and discovery surfaces', () => {
    expect(v2Css).toContain(":root[data-theme='light'] .cb-toast");
    expect(v2Css).toContain(":root[data-theme='light'] .cb-error-banner");
    expect(v2Css).toContain(":root[data-theme='light'] .cb-trending-card");
    expect(v2Css).toContain(":root[data-theme='light'] .cb-building-screen");
  });

  it('enforces Shelf-First Home hierarchy (Library 01 before Trending 02) and Trending title sync', () => {
    const libraryIdx = libraryTsx.indexOf('01 · LIBRARY & COLLECTION');
    const trendingIdx = libraryTsx.indexOf('02 · GITHUB TRENDING TODAY');
    expect(libraryIdx).toBeGreaterThan(-1);
    expect(trendingIdx).toBeGreaterThan(-1);
    expect(libraryIdx).toBeLessThan(trendingIdx);

    // Syncs Trending cards with already-published library books
    expect(libraryTsx).toContain('booksBySlug');
    expect(libraryTsx).toContain('cb-trending-cards-grid');
    // Inspector bar removed for cleaner Home
    expect(libraryTsx).not.toContain('cb-inspector-bar');
  });

  it('enforces Zero-Blur Progressive Book-Building Stage with background scroll lock and cancel action', () => {
    expect(buildingTsx).toContain('cb-building-screen');
    expect(buildingTsx).toContain("document.body.style.overflow = 'hidden'");
    expect(buildingTsx).toContain('cb-building-back-btn');
    expect(buildingTsx).not.toContain('ds-modal-backdrop');

    // Verify .cb-building-screen does not apply backdrop-filter blur
    const buildingBlockStart = v2Css.indexOf('.cb-building-screen {');
    const buildingBlockEnd = v2Css.indexOf('}', buildingBlockStart);
    const buildingBlock = v2Css.slice(buildingBlockStart, buildingBlockEnd);
    expect(buildingBlock).not.toContain('backdrop-filter');
  });

  it('enforces mobile ergonomic tap targets (>= 34px) and prefers-reduced-motion accessibility', () => {
    expect(v2Css).toContain('min-height: 34px !important;');
    expect(v2Css).toContain('flex-wrap: wrap !important;');
    expect(v2Css).toContain('@media (prefers-reduced-motion: reduce)');
  });
});
