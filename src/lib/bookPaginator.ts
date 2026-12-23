import type { StoryPage } from '../types/storybook';
import { resolveLocalizedText } from '../types/storybook';

/**
 * Physical 3D Book Paginator (Artboard 26):
 * Enforces real hardcover physical limits so pages NEVER display internal scrollbars
 * and chapter-opening left pages NEVER sit 70% empty:
 * 1. Merges sparse `chapter-opening` pages with the opening prose of their following body page
 *    (so the chapter starts cleanly with its title, lead, and first real paragraphs on the left page).
 * 2. Splits long prose pages across sequential physical pages (~165 words per 6.25x9.25in sheet)
 *    while preserving all `chapterId` / `pageNumber` TOC anchors.
 */
const MAX_WORDS_PER_PHYSICAL_PAGE = 155;

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function paginatePagesFor3DBook(
  pages: StoryPage[],
  readingLanguage = 'en'
): StoryPage[] {
  const result: StoryPage[] = [];

  for (let i = 0; i < pages.length; i++) {
    const page = pages[i]!;
    const next = pages[i + 1];

    // 1. Merge sparse chapter-opening with the opening paragraphs of its immediate body page
    if (
      page.layout === 'chapter-opening' &&
      next &&
      next.chapterId === page.chapterId &&
      (next.layout === 'narrative' || next.layout === 'technical') &&
      next.body &&
      next.body.length > 0
    ) {
      const leadWords = countWords(resolveLocalizedText(page.lead, readingLanguage));
      const budget = Math.max(55, MAX_WORDS_PER_PHYSICAL_PAGE - leadWords - 32);

      const takenForLeft: typeof next.body = [];
      const remainingForRight: typeof next.body = [];
      let used = 0;

      for (const para of next.body) {
        const w = countWords(resolveLocalizedText(para, readingLanguage));
        if (takenForLeft.length === 0 || used + w <= budget) {
          takenForLeft.push(para);
          used += w;
        } else {
          remainingForRight.push(para);
        }
      }

      result.push({
        ...page,
        body: takenForLeft,
      });

      // Push continuation right page if there is remaining body, decision, callout, or code
      const hasRightExtras =
        remainingForRight.length > 0 ||
        Boolean(next.editorialCallouts && next.editorialCallouts.length > 0) ||
        Boolean(next.codeSnippet) ||
        Boolean(next.decision) ||
        Boolean(next.evolution);

      if (hasRightExtras) {
        result.push({
          ...next,
          // Avoid repeating the exact same chapter headline when continuing on the right page
          headline:
            resolveLocalizedText(next.headline, readingLanguage) ===
            resolveLocalizedText(page.headline, readingLanguage)
              ? { default: '' }
              : next.headline,
          lead: remainingForRight.length > 0 ? undefined : next.lead,
          body: remainingForRight,
        });
      }

      i += 1; // Consumed `next`
      continue;
    }

    // 2. Split overly dense narrative/technical pages so nothing overflows a physical sheet
    if (
      (page.layout === 'narrative' || page.layout === 'technical') &&
      page.body &&
      page.body.length > 2
    ) {
      let currentChunk: typeof page.body = [];
      let used = countWords(resolveLocalizedText(page.lead, readingLanguage)) + 20;
      const chunks: Array<typeof page.body> = [];

      for (const para of page.body) {
        const w = countWords(resolveLocalizedText(para, readingLanguage));
        if (currentChunk.length > 0 && used + w > MAX_WORDS_PER_PHYSICAL_PAGE) {
          chunks.push(currentChunk);
          currentChunk = [para];
          used = w;
        } else {
          currentChunk.push(para);
          used += w;
        }
      }
      if (currentChunk.length > 0) chunks.push(currentChunk);

      if (chunks.length > 1) {
        chunks.forEach((chunk, chunkIdx) => {
          const isFirst = chunkIdx === 0;
          const isLast = chunkIdx === chunks.length - 1;
          result.push({
            ...page,
            id: isFirst ? page.id : `${page.id}-cont-${chunkIdx}`,
            headline: isFirst ? page.headline : { default: '' },
            lead: isFirst ? page.lead : undefined,
            body: chunk,
            editorialCallouts: isLast ? page.editorialCallouts : undefined,
            codeSnippet: isLast ? page.codeSnippet : undefined,
          });
        });
        continue;
      }
    }

    result.push(page);
  }

  return result;
}
