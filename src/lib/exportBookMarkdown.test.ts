import { describe, expect, it } from 'vitest';
import { listCuratedFallbackBooks } from '../../server/github/curatedFallbacks';
import { exportStoryBookToMarkdown } from './exportBookMarkdown';

describe('exportStoryBookToMarkdown (experimental benchmark export)', () => {
  it('exports full book metadata, chapters, evidence links, and alternate perspective summary as Markdown', () => {
    const reactBook = listCuratedFallbackBooks()[0];
    const md = exportStoryBookToMarkdown(reactBook, 'developer');

    expect(md).toContain('# The Evolution of React');
    expect(md).toContain('[reactjs/rfcs](https://github.com/reactjs/rfcs)');
    expect(md).toContain('## Page 1 —');
    expect(md).toContain('Table of Contents');
    expect(md).toContain('## Alternate Perspective Summary (Product / Business)');
    expect(md).toContain('https://github.com/reactjs/rfcs');
  });
});
