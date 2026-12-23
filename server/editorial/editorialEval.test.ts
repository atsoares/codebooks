import { describe, expect, it } from 'vitest';
import { bilingual } from '../../src/lib/i18n';
import { listCuratedFallbackBooks } from '../github/curatedFallbacks';
import { evaluateBookCohort, evaluateBookEditorialDidactics } from './editorialEval';

describe('Editorial Didactic Eval Harness (Principle-Driven Rubric)', () => {
  it('penalizes bureaucratic chore log-dumps and mixed-language causal glue (ANTI-01 & ANTI-03)', () => {
    const base = structuredClone(listCuratedFallbackBooks()[0]!);
    base.editions.developer.pages.push({
      id: 'p-bad-causal',
      pageNumber: 99,
      layout: 'timeline',
      eyebrow: bilingual(
        'Subsystem Sequence · Chronological Trace',
        'Sequência de Subsistema · Rastro Cronológico'
      ),
      headline: bilingual(
        'How Structural Changes Unfolded Across the Same Subsystem',
        'Como Mudanças Estruturais se Desdobraram no Mesmo Subsistema'
      ),
      lead: {
        default: 'Sequência cronológica em `runtime-tests` (3 eventos, 2024-09-17 -> 2026-03-09).',
      },
      timelineEvents: [
        {
          date: '2024-09-17',
          title: { default: 'commit dfbd717' },
          detail: { default: 'chore: rename `runtime_tests` to `runtime-tests` (#3419)' },
          classification: 'evidence_interpretation',
        },
        {
          date: '2025-08-20',
          title: { default: 'commit d1c072a' },
          detail: {
            default:
              'tests: use vitest projects (#4359) - commit d1c072a followed commit dfbd717 in `runtime-tests` (chronological sequence, not proven direct causation).',
          },
          classification: 'evidence_interpretation',
        },
        {
          date: '2026-03-09',
          title: { default: 'commit d69deb8' },
          detail: {
            default:
              'chore(builld): tsconfig project references (#4797) - commit d69deb8 followed commit d1c072a in `runtime-tests` (chronological sequence, not proven direct causation).',
          },
          classification: 'evidence_interpretation',
        },
      ],
      evidence: [],
      classification: 'evidence_interpretation',
    });

    const report = evaluateBookEditorialDidactics(base, 'pt-BR');
    const noiseDim = report.dimensions.find((d) => d.id === 'zero_bureaucratic_noise')!;
    const langDim = report.dimensions.find((d) => d.id === 'language_purity')!;

    expect(noiseDim.score).toBeLessThan(10);
    expect(langDim.score).toBeLessThan(15);
    expect(report.antiPatternsTriggered.some((a) => a.startsWith('ANTI-01'))).toBe(true);
    expect(report.antiPatternsTriggered.some((a) => a.startsWith('ANTI-03'))).toBe(true);
  });

  it('scores cross-book diversity across a cohort of books', () => {
    const books = listCuratedFallbackBooks();
    const cohort = evaluateBookCohort(books, 'pt-BR');

    expect(cohort.bookCount).toBe(books.length);
    expect(cohort.averageScore).toBeGreaterThan(0);
    expect(cohort.books.every((b) => b.maxScore === 100)).toBe(true);
  });

  it('verifies Editorial Engine v3 eliminates boilerplate titles, chore log-dumps, and PT-BR glue leaks', async () => {
    const { enhanceBookWithOneShotLlm, DailyLlmBudgetGuard } = await import('./llmEditorialWriter');
    const base = structuredClone(listCuratedFallbackBooks()[0]!);
    const okFetch = (async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  bookSubtitleEn: 'How public RFCs shaped React reconciliation and Hooks.',
                  bookSubtitlePt: 'Como RFCs públicos moldaram a reconciliação e os Hooks do React.',
                  chapters: [
                    {
                      chapterNumber: '01',
                      chapterTitleEn: 'Why Public RFCs Replaced Silent Core Rewrites',
                      chapterTitlePt: 'Por Que RFCs Públicos Substituíram Reescritas Silenciosas',
                      headlineEn: 'Treating API Proposals as Versioned Contracts',
                      headlinePt: 'Tratando Propostas de API como Contratos Versionados',
                      leadEn: 'Every breaking shift passes through Draft PR and Final Comment Period.',
                      leadPt: 'Cada mudança estrutural passa por Draft PR e Período Final de Comentários.',
                      narrativeEn:
                        'Because millions of production components depend on React semantics, silent rewrites broke downstream libraries. Public RFCs allow TypeScript and concurrency trade-offs to surface before stabilization.',
                      narrativePt:
                        'Porque milhões de componentes em produção dependem da semântica do React, reescritas silenciosas quebravam bibliotecas. Os RFCs públicos permitem que trade-offs de TypeScript e concorrência apareçam antes da estabilização, garantindo compatibilidade.',
                      deepDiveEn:
                        'In `text/0068-react-hooks.md` and `PR #68`, maintainers weighed class lifecycle complexity against composable function primitives, concluding that hooks prevented wrapper hell at the cost of explicit rules of hooks.',
                      deepDivePt:
                        'Em `text/0068-react-hooks.md` e `PR #68`, os mantenedores compararam ciclos de vida de classes com primitivas funcionais, concluindo que hooks evitam aninhamento excessivo com o trade-off das regras explícitas de execução.',
                      calloutTipEn: 'Read closed RFCs to understand which alternatives were rejected.',
                      calloutTipPt: 'Leia RFCs fechados para entender quais alternativas foram rejeitadas.',
                    },
                  ],
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )) as typeof fetch;

    const enhanced = await enhanceBookWithOneShotLlm(base, {
      apiKey: 'fake-key',
      fetchImpl: okFetch,
      budgetGuard: new DailyLlmBudgetGuard(5),
    });

    expect(enhanced.enhanced).toBe(true);
    expect(enhanced.book.editions.developer.chapters[0]?.title.translations?.['pt-BR']).toBe(
      'Por Que RFCs Públicos Substituíram Reescritas Silenciosas'
    );

    const evalReport = evaluateBookEditorialDidactics(enhanced.book, 'pt-BR');
    expect(evalReport.dimensions.find((d) => d.id === 'zero_bureaucratic_noise')?.score).toBe(20);
    expect(evalReport.dimensions.find((d) => d.id === 'language_purity')?.score).toBe(15);
    expect(evalReport.antiPatternsTriggered).toEqual([]);
  });
});
