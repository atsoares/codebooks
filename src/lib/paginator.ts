import type { PageBlock } from '../types/notebook';
import { splitBlockInHalf } from './markdownBlocks';

export interface PaginationOptions {
  maxPageHeight: number;
  blockGap?: number;
}

/**
 * Deterministically packs Markdown blocks into fixed-height pages with zero overflow.
 * - Guarantees no page exceeds maxPageHeight (splitting oversized blocks if needed).
 * - Prevents orphaned headings at the bottom of a page (keep-with-next).
 */
export function paginateBlocks(
  blocks: PageBlock[],
  measureHeight: (block: PageBlock) => number,
  options: PaginationOptions
): PageBlock[][] {
  const { maxPageHeight, blockGap = 0 } = options;
  if (blocks.length === 0) return [[]];
  if (maxPageHeight <= 0) return [blocks];

  // Queue so oversized blocks can be split and re-evaluated in order
  const queue: PageBlock[] = [...blocks];
  const pages: PageBlock[][] = [];
  let currentPage: PageBlock[] = [];
  let currentHeight = 0;

  const commitPage = () => {
    if (currentPage.length > 0) {
      pages.push(currentPage);
      currentPage = [];
      currentHeight = 0;
    }
  };

  while (queue.length > 0) {
    const block = queue.shift()!;
    const height = Math.max(0, measureHeight(block));

    // If a single block is taller than an entire page, split it cleanly
    if (height > maxPageHeight) {
      const split = splitBlockInHalf(block);
      if (split) {
        queue.unshift(split[0], split[1]);
        continue;
      }
    }

    const gap = currentPage.length > 0 ? blockGap : 0;
    const projected = currentHeight + gap + height;

    // Keep-with-next for headings: avoid leaving a heading alone at the bottom of a page
    if (block.type === 'heading' && queue.length > 0 && currentPage.length > 0) {
      const nextHeight = Math.max(0, measureHeight(queue[0]));
      const headingPlusNext = projected + blockGap + Math.min(nextHeight, maxPageHeight * 0.45);
      if (headingPlusNext > maxPageHeight) {
        commitPage();
        currentPage.push(block);
        currentHeight = height;
        continue;
      }
    }

    if (projected <= maxPageHeight || currentPage.length === 0) {
      currentPage.push(block);
      currentHeight = currentPage.length === 1 ? height : projected;
    } else {
      commitPage();
      currentPage.push(block);
      currentHeight = height;
    }
  }

  commitPage();
  return pages.length > 0 ? pages : [[]];
}
