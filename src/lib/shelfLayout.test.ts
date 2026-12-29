import { describe, expect, it } from 'vitest';
import { getShelfLayoutMetrics, packBooksIntoShelfTiers } from './shelfLayout';

describe('shelfLayout', () => {
  it('packs books into whole-book tiers without exceeding available width', () => {
    const books = [
      { item: 'cover', widthPx: 248 },
      ...Array.from({ length: 18 }, (_, i) => ({
        item: `spine-${i + 1}`,
        widthPx: 54,
      })),
    ];

    const availableWidth = 1140;
    const gap = 8;
    const tiers = packBooksIntoShelfTiers(books, availableWidth, gap);

    expect(tiers.length).toBeGreaterThan(1);
    expect(tiers.flat()).toHaveLength(books.length);

    const widthById = new Map(books.map((b) => [b.item, b.widthPx]));
    for (const tier of tiers) {
      const totalWidth =
        tier.reduce((sum, id) => sum + (widthById.get(id) ?? 0), 0) +
        Math.max(0, tier.length - 1) * gap;
      expect(totalWidth).toBeLessThanOrEqual(availableWidth);
    }
  });

  it('fits 1 open cover plus 3 whole spines cleanly on a 358px mobile shelf', () => {
    const metrics = getShelfLayoutMetrics(358, false);
    const books = [
      { item: 'cover', widthPx: metrics.coverWidthPx },
      { item: 's1', widthPx: 48 },
      { item: 's2', widthPx: 52 },
      { item: 's3', widthPx: 48 },
      { item: 's4', widthPx: 50 },
    ];

    const usableWidth = 358 - metrics.horizontalPaddingPx * 2;
    const tiers = packBooksIntoShelfTiers(books, usableWidth, metrics.gapPx);

    expect(tiers[0]).toEqual(['cover', 's1', 's2', 's3']);
    expect(tiers[1]).toEqual(['s4']);
  });

  it('places a single oversized item alone on its own tier without infinite loops', () => {
    const tiers = packBooksIntoShelfTiers(
      [
        { item: 'huge', widthPx: 400 },
        { item: 'normal', widthPx: 50 },
      ],
      220,
      8
    );

    expect(tiers).toEqual([['huge'], ['normal']]);
  });

  it('returns an empty array when given zero books', () => {
    expect(packBooksIntoShelfTiers([], 1000, 8)).toEqual([]);
  });
});
