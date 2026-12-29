import { describe, expect, it } from 'vitest';
import type { DiscoveryItem } from '../../src/types/editorial';
import { resolveLocalizedText } from '../../src/types/storybook';
import { generateStoryBookFromLiveGitHub } from '../github/bookGenerator';
import type { RawGitHubDataset } from '../github/githubClient';
import { buildChapterExplainer } from './chapterExplainerEngine';

describe('P2 — Deterministic 4-Lens Chapter Explainer ("Explain this chapter")', () => {
  it('builds Simple, Technical, Code Evidence (#Lstart-Lend), and Practical Exercise lenses for AST execution chapters', () => {
    const discovery = {
      id: 'disc-flow-1',
      title: 'Execution Pipeline in createApp()',
      category: 'architectural_evolution',
      discoverySummary: 'createApp() orchestrates HTTP routing and editorial discovery.',
      perspectiveRelevance: {
        developer: { relevant: true, angle: 'Shows exact module boundaries and call flow.', score: 5 },
        product: { relevant: true, angle: 'Explains request handling.', score: 4 },
      },
      mechanismDossier: {
        kind: 'orchestration_pipeline',
        confidence: 'verified_call_flow',
        files: ['server/index.ts', 'server/editorial/planningEngine.ts'],
        keySymbols: ['createApp', 'buildEditorialBookPlan'],
        externalDeps: ['hono'],
        pairedTests: ['server/index.test.ts'],
        verifiedFlowSteps: ['createApp() [index.ts]', 'buildEditorialBookPlan() [planningEngine.ts]'],
        mechanismDetailsEn: [],
        mechanismDetailsPt: [],
        runtimeLimitations: ['Requires live GitHub token for private repos.'],
      },
      evidence: [
        {
          id: 'ev-1',
          sourceType: 'commit',
          identifier: 'server/index.ts:L10-L42',
          url: 'https://github.com/atsoares/codebooks/blob/main/server/index.ts#L10-L42',
          summary: 'Main HTTP server entrypoint',
          role: 'direct',
          proves: 'Registers /api/books routes via Hono.',
          doesNotProve: '',
        },
      ],
    } as unknown as DiscoveryItem;

    const explainer = buildChapterExplainer(
      discovery,
      {
        default: 'Execution Pipeline in createApp()',
        translations: { 'pt-BR': 'Pipeline de Execução em createApp()' },
      },
      'developer'
    );

    expect(resolveLocalizedText(explainer.simple, 'en')).toContain('In plain terms');
    expect(resolveLocalizedText(explainer.simple, 'pt-BR')).toContain('Em termos simples');
    expect(resolveLocalizedText(explainer.technical, 'en')).toContain('server/index.ts');
    expect(resolveLocalizedText(explainer.technical, 'en')).toContain('buildEditorialBookPlan');
    expect(explainer.codeEvidence).toHaveLength(1);
    expect(explainer.codeEvidence[0]?.lineRange).toEqual({ start: 10, end: 42 });
    expect(explainer.codeEvidence[0]?.filePath).toBe('server/index.ts');
    expect(explainer.practicalExercise.steps.length).toBe(3);
    expect(resolveLocalizedText(explainer.practicalExercise.answerHint, 'en')).toContain('createApp()');
    expect(resolveLocalizedText(explainer.practicalExercise.answerHint, 'pt-BR')).toContain('Sequência verificada');
  });

  it('builds trade-off investigation exercises for historical decision/rejected-PR chapters', () => {
    const discovery = {
      id: 'disc-dec-1',
      title: 'Rejected Proposals & Scope Boundaries',
      category: 'technical_decisions',
      discoverySummary: 'Maintainers declined PR #3390 to preserve minimalist core scope.',
      perspectiveRelevance: {
        developer: { relevant: true, angle: 'Scope discipline via closed PRs.', score: 5 },
        product: { relevant: true, angle: 'Product focus.', score: 4 },
      },
      evidence: [
        {
          id: 'ev-pr-3390',
          sourceType: 'pull_request',
          identifier: 'PR #3390 (closed unmerged)',
          url: 'https://github.com/expressjs/express/pull/3390',
          summary: 'Unmerged proposal',
          role: 'direct',
          proves: 'Closed to keep Express core minimal.',
          doesNotProve: '',
        },
      ],
    } as unknown as DiscoveryItem;

    const explainer = buildChapterExplainer(
      discovery,
      { default: 'Rejected Proposals & Scope Boundaries' },
      'developer'
    );

    expect(resolveLocalizedText(explainer.simple, 'en')).toContain('trade-offs');
    expect(resolveLocalizedText(explainer.practicalExercise.goal, 'pt-BR')).toContain('trade-off');
    expect(resolveLocalizedText(explainer.practicalExercise.checkQuestion, 'en')).toContain('PR #3390');
    expect(resolveLocalizedText(explainer.practicalExercise.answerHint, 'en')).toContain('Closed to keep Express core minimal');
  });

  it('attaches explainer to every generated StoryChapter in generateStoryBookFromLiveGitHub', () => {
    const dataset: RawGitHubDataset = {
      repo: {
        name: 'mini-app',
        full_name: 'acme/mini-app',
        owner: { login: 'acme', html_url: 'https://github.com/acme' },
        html_url: 'https://github.com/acme/mini-app',
        description: 'Minimal test app.',
        created_at: '2025-01-01T00:00:00Z',
        updated_at: '2026-12-28T00:00:00Z',
        pushed_at: '2026-12-28T00:00:00Z',
        language: 'TypeScript',
        topics: [],
        stargazers_count: 5,
        forks_count: 0,
        open_issues_count: 0,
        default_branch: 'main',
      },
      readmeExcerpt: 'Minimal test app README.',
      topLevelEntries: [{ name: 'src', path: 'src', type: 'dir' }],
      docsEntries: [],
      languages: ['TypeScript'],
      pulls: [],
      issues: [],
      commits: [
        {
          sha: 'abc1234',
          html_url: 'https://github.com/acme/mini-app/commit/abc1234',
          commit: { message: 'Initial commit', author: { date: '2026-01-01T00:00:00Z' } },
          author: { login: 'dev', html_url: 'https://github.com/dev' },
        },
      ],
      releases: [],
      contributors: [],
      limitations: ['No releases published.'],
    };

    const book = generateStoryBookFromLiveGitHub(dataset);
    expect(book.editions.developer.chapters.length).toBeGreaterThanOrEqual(1);
    for (const ch of book.editions.developer.chapters) {
      expect(ch.explainer).toBeDefined();
      expect(resolveLocalizedText(ch.explainer!.simple, 'en').length).toBeGreaterThan(20);
      expect(resolveLocalizedText(ch.explainer!.simple, 'pt-BR').length).toBeGreaterThan(20);
      expect(ch.explainer!.practicalExercise.steps.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('strips raw README emoji TOC bullet runs from simple and technical explanations', () => {
    const discovery = {
      id: 'disc-toc',
      category: 'origins',
      title: 'Core Mission',
      discoverySummary:
        '- 💡 What is RAGFlow? - 🎮 Get Started - 🔥 Latest Updates RAGFlow is an open-source RAG engine based on deep document understanding.',
      evidence: [
        {
          id: 'ev-readme',
          sourceType: 'readme',
          identifier: 'infiniflow/ragflow#readme',
          url: 'https://github.com/infiniflow/ragflow#readme',
          summary: 'Repository README',
          role: 'direct',
          proves: 'Project mission statement.',
          doesNotProve: '',
        },
      ],
      perspectiveRelevance: {
        developer: { relevant: true, angle: 'Deep document understanding engine.', score: 5 },
        product: { relevant: true, angle: 'Open-source RAG platform.', score: 5 },
      },
    } as unknown as DiscoveryItem;

    const explainer = buildChapterExplainer(
      discovery,
      { default: 'Core Mission', translations: { 'pt-BR': 'Missão Central' } },
      'developer'
    );

    const simpleEn = resolveLocalizedText(explainer.simple, 'en');
    const techEn = resolveLocalizedText(explainer.technical, 'en');
    expect(simpleEn).not.toContain('💡');
    expect(techEn).not.toContain('🎮');
    expect(techEn).toContain('RAGFlow is an open-source RAG engine');
  });
});
