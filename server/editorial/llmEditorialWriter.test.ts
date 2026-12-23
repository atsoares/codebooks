import { describe, expect, it } from 'vitest';
import { listCuratedFallbackBooks } from '../github/curatedFallbacks';
import {
  buildCompactEvidenceDossier,
  DailyLlmBudgetGuard,
  enhanceBookWithOneShotLlm,
  extractJsonObject,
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
                  bookSubtitleEn: 'Fluent narrative subtitle for React RFCs.',
                  bookSubtitlePt: 'Subtítulo narrativo fluido para os RFCs do React.',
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
    expect(first.book.subtitle.default).toContain('narrative');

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

  it('salvages completed chapters from truncated JSON on large repos (finish_reason=length)', async () => {
    const truncatedContent =
      '{"bookSubtitleEn":"Deep systems story of golang/go.","bookSubtitlePt":"História técnica de golang/go.","chapters":[' +
      '{"chapterNumber":"01","headlineEn":"Runtime Scheduler & Goroutines","headlinePt":"Scheduler de Runtime & Goroutines","leadEn":"Go multiplexes millions of goroutines onto OS threads.","leadPt":"Go multiplexa milhões de goroutines em threads do SO.","narrativeEn":"The M:N work-stealing scheduler balances low latency with high throughput across CPU cores.","narrativePt":"O scheduler M:N com work-stealing equilibra baixa latência e alto throughput entre núcleos."}' +
      ',{"chapterNumber":"02","headlineEn":"Truncated chapter mid-stream","headlinePt":"Capítulo cortado';

    const truncatedFetch = (async () =>
      new Response(
        JSON.stringify({
          choices: [{ finish_reason: 'length', message: { content: truncatedContent } }],
          usage: { prompt_tokens: 4200, completion_tokens: 6500, total_tokens: 10700 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )) as typeof fetch;

    const repaired = extractJsonObject(truncatedContent) as { chapters: unknown[] };
    expect(repaired.chapters).toHaveLength(1);

    const res = await enhanceBookWithOneShotLlm(sampleBook, {
      apiKey: 'fake-key',
      fetchImpl: truncatedFetch,
      budgetGuard: new DailyLlmBudgetGuard(10),
    });
    expect(res.enhanced).toBe(true);
    expect(res.book.editorialEngine?.mode).toBe('llm_editorial');
  });

  it('keeps the full chapters array as valid JSON in buildCompactEvidenceDossier even with huge source/README', () => {
    const hugeDossier = buildCompactEvidenceDossier(sampleBook, {
      repo: {
        name: 'go',
        full_name: 'golang/go',
        html_url: 'https://github.com/golang/go',
        description: 'The Go programming language',
        language: 'Go',
        stargazers_count: 130000,
        forks_count: 18000,
        open_issues_count: 9000,
        created_at: '2014-08-19T00:00:00Z',
        updated_at: '2026-03-01T00:00:00Z',
        pushed_at: '2026-03-01T00:00:00Z',
        default_branch: 'master',
        topics: ['go'],
        owner: { login: 'golang', html_url: 'https://github.com/golang' },
      },
      readme: 'X'.repeat(40_000),
      readmeExcerpt: 'The Go programming language',
      languages: ['Go'],
      topLevelEntries: [],
      commits: [],
      pulls: [],
      issues: [],
      releases: [],
      contributors: [],
      limitations: [],
      stackInspection: {
        frameworks: [],
        httpClients: [],
        detectedEndpoints: [],
        hasOpenApiDocs: false,
        layers: {
          controllers: [],
          services: [],
          clients: [],
          models: [],
          repositories: [],
          exceptions: [],
          configs: [],
          tests: [],
        },
        testFiles: [],
        docker: {
          hasDockerfile: false,
          hasCompose: false,
          isMultiStage: false,
          hasNonRootUser: false,
          composeServices: [],
          exposedPorts: [],
          hasResourceLimits: false,
          hasReverseProxy: false,
        },
        findings: [],
        inspectedFiles: [],
        treePaths: [],
        sampledSources: {
          'src/runtime/proc.go': 'A'.repeat(25_000),
          'src/runtime/malloc.go': 'B'.repeat(25_000),
          'src/net/http/server.go': 'C'.repeat(25_000),
          'src/cmd/compile/main.go': 'D'.repeat(25_000),
        },
      },
    });

    const parsed = JSON.parse(hugeDossier) as { chapters: unknown[] };
    expect(Array.isArray(parsed.chapters)).toBe(true);
    expect(parsed.chapters.length).toBeGreaterThan(0);
    expect(hugeDossier.length).toBeLessThanOrEqual(22_000);
  });
});
