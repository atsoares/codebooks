import { describe, it, expect } from 'vitest';
import { paginatePagesFor3DBook } from './bookPaginator';
import type { StoryPage } from '../types/storybook';

function makePage(overrides: Partial<StoryPage>): StoryPage {
  return {
    id: 'p1',
    pageNumber: 1,
    chapterId: 'ch-1',
    layout: 'narrative',
    headline: { default: 'Headline' },
    evidence: [],
    classification: 'verified_fact',
    ...overrides,
  };
}

describe('paginatePagesFor3DBook', () => {
  it('merges sparse chapter-opening pages with opening paragraphs of the following body page', () => {
    const pages: StoryPage[] = [
      makePage({
        id: 'ch1-open',
        pageNumber: 5,
        layout: 'chapter-opening',
        headline: { default: 'Chapter One' },
        lead: { default: 'Short intro lead.' },
      }),
      makePage({
        id: 'ch1-body',
        pageNumber: 6,
        layout: 'narrative',
        headline: { default: 'Chapter One' },
        body: [
          { default: 'First paragraph explaining the core mental model clearly.' },
          {
            default:
              'Second paragraph that is intentionally long '.repeat(20).trim(),
          },
        ],
      }),
    ];

    const paginated = paginatePagesFor3DBook(pages, 'en');
    expect(paginated).toHaveLength(2);
    expect(paginated[0]!.layout).toBe('chapter-opening');
    expect(paginated[0]!.body).toHaveLength(1);
    expect(paginated[1]!.body).toHaveLength(1);
    // Avoids repeating identical headline on the continuation right page
    expect(paginated[1]!.headline.default).toBe('');
  });

  it('splits overly long narrative pages across sequential physical sheets', () => {
    const longPara = 'word '.repeat(95).trim();
    const pages: StoryPage[] = [
      makePage({
        id: 'dense-1',
        pageNumber: 8,
        layout: 'narrative',
        headline: { default: 'Deep Architecture' },
        body: [
          { default: longPara },
          { default: longPara },
          { default: longPara },
        ],
      }),
    ];

    const paginated = paginatePagesFor3DBook(pages, 'en');
    expect(paginated.length).toBeGreaterThan(1);
    expect(paginated[0]!.id).toBe('dense-1');
    expect(paginated[1]!.id).toBe('dense-1-cont-1');
    expect(paginated[1]!.headline.default).toBe('');
  });
});
