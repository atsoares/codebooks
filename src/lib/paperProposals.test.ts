import { describe, expect, it } from 'vitest';
import { parseAuthorEditionJson } from '../../server/github/githubClient';
import { bilingual } from './i18n';
import { canExportBookAsPdf, buildPrintableBookHtml } from './pdfExport';
import { listCuratedFallbackBooks } from '../../server/github/curatedFallbacks';
import type { StoryBook } from '../types/storybook';

describe('Paper Proposals: Author Edition (.storybook.json) & Secure Client PDF Export', () => {
  it('parses a valid .storybook.json Author Edition manifest', () => {
    const raw = JSON.stringify({
      title: 'The Architecture of Fizzy',
      subtitle: 'Official maintainer edition',
      coverColor: '#1f3a3d',
      coverAccent: '#e2b659',
      finish: 'linen',
      fontStyle: 'editorial-serif',
      verifiedBy: '@dhh',
      foreword: 'This edition reflects the core trade-offs we made building Fizzy.',
      allowPdfExport: false,
    });

    const parsed = parseAuthorEditionJson(raw);
    expect(parsed).toBeDefined();
    expect(parsed?.title).toBe('The Architecture of Fizzy');
    expect(parsed?.coverColor).toBe('#1f3a3d');
    expect(parsed?.verifiedBy).toBe('@dhh');
    expect(parsed?.finish).toBe('linen');
    expect(parsed?.fontStyle).toBe('editorial-serif');
    expect(parsed?.allowPdfExport).toBe(false);
  });

  it('rejects malformed hex colors or invalid JSON safely without throwing', () => {
    expect(parseAuthorEditionJson('{not valid json')).toBeNull();
    expect(
      parseAuthorEditionJson(
        JSON.stringify({
          coverColor: 'javascript:alert(1)',
        })
      )
    ).toBeNull();
  });

  it('blocks PDF export when .storybook.json sets allowPdfExport: false', () => {
    const baseBook = listCuratedFallbackBooks()[0]!;
    const restrictedBook: StoryBook = {
      ...baseBook,
      authorEdition: {
        allowPdfExport: false,
        verifiedBy: '@owner',
      },
    };

    expect(canExportBookAsPdf(baseBook).allowed).toBe(true);
    const check = canExportBookAsPdf(restrictedBook);
    expect(check.allowed).toBe(false);
    expect(check.reason).toContain('allowPdfExport: false');
  });

  it('redacts private URLs, stamps forensic watermark, and escapes HTML in client PDF output', () => {
    const baseBook = listCuratedFallbackBooks()[0]!;
    const privateBook: StoryBook = {
      ...baseBook,
      isPrivate: true,
      title: bilingual(
        'Secret <script>alert(1)</script> Book',
        'Secret <script>alert(1)</script> Book'
      ),
    };

    const html = buildPrintableBookHtml(privateBook, {
      perspective: 'developer',
      readingLanguage: 'pt-BR',
      redactPrivateUrls: true,
      watermarkText: 'CONFIDENCIAL · @carol · 2026-12-22',
    });

    // Strict HTML escaping
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    // Forensic watermark present
    expect(html).toContain('CONFIDENCIAL · @carol · 2026-12-22');
    // Private URLs redacted (no clickable github.com href links in evidence footer)
    expect(html).not.toMatch(/<a href="https:\/\/github\.com\//i);
    expect(html).toContain('URLs privadas redactadas');
  });
});
