import { BOOK_PAGE_ASPECT } from './bookBinding';

export interface ShelfPackItem<T> {
  item: T;
  widthPx: number;
}

export interface ShelfLayoutMetrics {
  bookHeightPx: number;
  coverWidthPx: number;
  gapPx: number;
  horizontalPaddingPx: number;
}

/**
 * Computes responsive physical book dimensions for a given container width
 * and expansion state. Expanded multi-tier mode uses slightly shorter books
 * so multiple stacked shelves breathe comfortably in the viewport.
 */
export function getShelfLayoutMetrics(
  containerWidthPx: number,
  isExpanded: boolean
): ShelfLayoutMetrics {
  if (containerWidthPx <= 600) {
    const bookHeightPx = isExpanded ? 236 : 268;
    return {
      bookHeightPx,
      coverWidthPx: Math.round(bookHeightPx * BOOK_PAGE_ASPECT),
      gapPx: 7,
      horizontalPaddingPx: 4,
    };
  }

  if (containerWidthPx <= 940) {
    const bookHeightPx = isExpanded ? 268 : 324;
    return {
      bookHeightPx,
      coverWidthPx: Math.round(bookHeightPx * BOOK_PAGE_ASPECT),
      gapPx: 8,
      horizontalPaddingPx: 16,
    };
  }

  const bookHeightPx = isExpanded ? 292 : 368;
  return {
    bookHeightPx,
    coverWidthPx: Math.round(bookHeightPx * BOOK_PAGE_ASPECT),
    gapPx: 8,
    horizontalPaddingPx: 24,
  };
}

/**
 * Packs variable-width book items into horizontal shelf tiers so that
 * no book is ever horizontally clipped at the container edge.
 */
export function packBooksIntoShelfTiers<T>(
  items: ReadonlyArray<ShelfPackItem<T>>,
  availableWidthPx: number,
  gapPx: number
): T[][] {
  if (items.length === 0) return [];

  const safeWidth = Math.max(160, Math.floor(availableWidthPx));
  const safeGap = Math.max(0, gapPx);
  const tiers: T[][] = [];
  let currentTier: T[] = [];
  let currentWidth = 0;

  for (const entry of items) {
    const itemWidth = Math.max(24, Math.ceil(entry.widthPx));
    const nextWidth =
      currentTier.length === 0 ? itemWidth : currentWidth + safeGap + itemWidth;

    if (currentTier.length > 0 && nextWidth > safeWidth) {
      tiers.push(currentTier);
      currentTier = [entry.item];
      currentWidth = itemWidth;
    } else {
      currentTier.push(entry.item);
      currentWidth = nextWidth;
    }
  }

  if (currentTier.length > 0) {
    tiers.push(currentTier);
  }

  return tiers;
}
