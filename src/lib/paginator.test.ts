import { describe, expect, it } from 'vitest';
import { parseMarkdownToBlocks, resetBlockIdCounter } from './markdownBlocks';
import { paginateBlocks } from './paginator';
import type { PageBlock } from '../types/notebook';

function fakeMeasure(block: PageBlock): number {
  if (block.type === 'heading') return 32;
  if (block.type === 'hr') return 12;
  if (block.type === 'code') return block.text.split('\n').length * 18 + 20;
  return Math.max(24, Math.ceil(block.text.length / 40) * 22);
}

describe('paginateBlocks (MVP-03 zero internal scroll)', () => {
  it('breaks a long Markdown document into multiple pages without exceeding maxPageHeight', () => {
    resetBlockIdCounter();
    const longMd = [
      '# Título Longo de Estudo',
      ...Array.from(
        { length: 14 },
        (_, i) =>
          `Parágrafo ${i + 1}: Este bloco descreve decisões arquiteturais e trade-offs importantes analisados durante a semana de engenharia.`
      ),
    ].join('\n\n');

    const blocks = parseMarkdownToBlocks(longMd);
    const maxPageHeight = 220;
    const pages = paginateBlocks(blocks, fakeMeasure, { maxPageHeight, blockGap: 6 });

    expect(pages.length).toBeGreaterThan(2);

    for (const page of pages) {
      const total = page.reduce(
        (sum, b, idx) => sum + fakeMeasure(b) + (idx > 0 ? 6 : 0),
        0
      );
      expect(total).toBeLessThanOrEqual(maxPageHeight);
    }
  });

  it('splits a single oversized paragraph across consecutive pages without dropping content', () => {
    resetBlockIdCounter();
    const hugeParagraph = Array.from(
      { length: 20 },
      (_, i) => `Sentença número ${i + 1} explicando por que tomamos essa decisão.`
    ).join(' ');

    const blocks = parseMarkdownToBlocks(hugeParagraph);
    const pages = paginateBlocks(blocks, fakeMeasure, { maxPageHeight: 160, blockGap: 6 });

    expect(pages.length).toBeGreaterThan(1);
    const reconstructed = pages
      .flat()
      .map((b) => ('text' in b ? b.text : ''))
      .join(' ');
    expect(reconstructed).toContain('Sentença número 1');
    expect(reconstructed).toContain('Sentença número 20');
  });

  it('keeps headings with their following content (no orphan heading at bottom)', () => {
    resetBlockIdCounter();
    const blocks: PageBlock[] = [
      { id: 'p1', type: 'paragraph', text: 'A'.repeat(160) }, // 88px
      { id: 'p2', type: 'paragraph', text: 'B'.repeat(160) }, // 88px -> total 182px
      { id: 'h2', type: 'heading', level: 2, text: 'Próxima Seção' }, // 32px -> would leave no room for p3
      { id: 'p3', type: 'paragraph', text: 'C'.repeat(120) }, // 66px
    ];

    const pages = paginateBlocks(blocks, fakeMeasure, { maxPageHeight: 225, blockGap: 6 });
    expect(pages.length).toBe(2);
    expect(pages[0].map((b) => b.id)).toEqual(['p1', 'p2']);
    expect(pages[1].map((b) => b.id)).toEqual(['h2', 'p3']);
  });

  it('returns a single empty page when input is empty', () => {
    const pages = paginateBlocks([], fakeMeasure, { maxPageHeight: 300 });
    expect(pages).toEqual([[]]);
  });
});
