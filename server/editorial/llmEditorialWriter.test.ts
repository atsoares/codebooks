import { describe, expect, it } from 'vitest';
import { listCuratedFallbackBooks } from '../github/curatedFallbacks';
import {
  DailyLlmBudgetGuard,
  enhanceBookWithOneShotLlm,
} from './llmEditorialWriter';

describe('One-Shot LLM Editorial Writer — Privacy, Budget & Fallback Guards', () => {
  const sampleBook = listCuratedFallbackBooks()[0]!;

  it('hard-blocks private repositories and NEVER calls external fetch', async () => {
    let fetchCalls = 0;
    const spyFetch = (async () => {
      fetchCalls += 1;
      return new Response('{}', { status: 200 });
    }) as typeof fetch;

    const privateBook = { ...sampleBook, isPrivate: true };
    const result = await enhanceBookWithOneShotLlm(privateBook, {
      apiKey: 'test-key-never-used',
      fetchImpl: spyFetch,
      budgetGuard: new DailyLlmBudgetGuard(10),
    });

    expect(result.enhanced).toBe(false);
    expect(result.reason).toBe('private_repo_blocked');
    expect(fetchCalls).toBe(0);
  });

  it('enforces the daily budget circuit breaker and falls back cleanly', async () => {
    const guard = new DailyLlmBudgetGuard(1);
    const okFetch = (async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  bookSubtitleEn: 'Fluent O’Reilly subtitle for React RFCs.',
                  bookSubtitlePt: 'Subtítulo fluido estilo O’Reilly para os RFCs do React.',
                  chapters: [
                    {
                      chapterNumber: '01',
                      headlineEn: 'How React Designs Public Evolution Through RFCs',
                      headlinePt: 'Como o React Projeta Sua Evolução Pública via RFCs',
                      leadEn: 'Every major shift in React passes through structured public review.',
                      leadPt: 'Cada grande mudança no React passa por revisão pública estruturada.',
                      narrativeEn:
                        'Instead of surprising millions of engineers with breaking changes, the React team treats design proposals as versioned engineering contracts.',
                      narrativePt:
                        'Em vez de surpreender milhões de engenheiros com mudanças abruptas, o time do React trata propostas de design como contratos versionados.',
                      deepDiveEn:
                        'Each proposal passes through Draft PR, Public Review, and Final Comment Period before implementation lands.',
                      deepDivePt:
                        'Cada proposta passa por Draft PR, Revisão Pública e Período Final de Comentários antes da implementação.',
                      calloutTipEn: 'Read merged RFCs alongside closed alternatives to see the real constraints.',
                      calloutTipPt: 'Leia RFCs aceitos junto com alternativas rejeitadas para ver as restrições reais.',
                    },
                  ],
                }),
              },
            },
          ],
          usage: { prompt_tokens: 1200, completion_tokens: 450, total_tokens: 1650 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )) as typeof fetch;

    const first = await enhanceBookWithOneShotLlm(sampleBook, {
      apiKey: 'fake-key',
      fetchImpl: okFetch,
      budgetGuard: guard,
    });
    expect(first.enhanced).toBe(true);
    expect(first.usage?.totalTokens).toBe(1650);
    expect(first.book.subtitle.default).toContain('O’Reilly');

    // Second call hits daily limit (1) and falls back cleanly without throwing
    const second = await enhanceBookWithOneShotLlm(sampleBook, {
      apiKey: 'fake-key',
      fetchImpl: okFetch,
      budgetGuard: guard,
    });
    expect(second.enhanced).toBe(false);
    expect(second.reason).toBe('daily_budget_reached');
    expect(second.book).toEqual(sampleBook);
  });

  it('falls back silently to the deterministic book on HTTP 429 or malformed JSON', async () => {
    const rateLimitedFetch = (async () => new Response('quota exceeded', { status: 429 })) as typeof fetch;
    const res1 = await enhanceBookWithOneShotLlm(sampleBook, {
      apiKey: 'fake-key',
      fetchImpl: rateLimitedFetch,
      budgetGuard: new DailyLlmBudgetGuard(10),
    });
    expect(res1.enhanced).toBe(false);
    expect(res1.reason).toBe('upstream_error');
    expect(res1.book).toEqual(sampleBook);

    const badJsonFetch = (async () =>
      new Response(
        JSON.stringify({ choices: [{ message: { content: 'not valid json {{{' } }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )) as typeof fetch;
    const res2 = await enhanceBookWithOneShotLlm(sampleBook, {
      apiKey: 'fake-key',
      fetchImpl: badJsonFetch,
      budgetGuard: new DailyLlmBudgetGuard(10),
    });
    expect(res2.enhanced).toBe(false);
    expect(res2.reason).toBe('upstream_error');
  });
});
