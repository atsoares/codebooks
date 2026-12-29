import { describe, expect, it } from 'vitest';
import { buildRepositoryKnowledgeModel } from './codeIntelligence';
import { buildRepositoryCausalGraph } from './causalGraph';
import { buildStackInspection } from '../github/stackInspector';
import type { RawGitHubDataset } from '../github/githubClient';

function makeSyntheticPipelineDataset(): RawGitHubDataset {
  const orchestratorCode = `
/**
 * Orchestrates the 3-stage deterministic pipeline.
 */
import { z } from 'zod';
import { discoverMechanisms } from './discovery';
import { planChapters } from './planner';
import { validateBook } from './validator';

export async function runPipeline(input: string, isPrivate: boolean) {
  if (isPrivate) {
    return null;
  }
  const catalog = await discoverMechanisms(input);
  const plan = planChapters(catalog);
  const report = validateBook(plan);
  return report;
}
`;

  const discoveryCode = `
/**
 * Extracts verified mechanisms from repository artifacts.
 */
export async function discoverMechanisms(input: string) {
  return { input };
}
`;

  const plannerCode = `
/**
 * Orders chapters by conceptual prerequisites.
 */
export function planChapters(catalog: unknown) {
  return { catalog };
}
`;

  const validatorCode = `
/**
 * Evaluates factual accuracy and epistemic rigor.
 */
export function validateBook(plan: unknown) {
  return { passed: Boolean(plan) };
}
`;

  const treePaths = [
    'server/core/orchestrator.ts',
    'server/core/orchestrator.test.ts',
    'server/core/discovery.ts',
    'server/core/planner.ts',
    'server/core/validator.ts',
    'docs/ARCHITECTURE.md',
  ];

  const stackInspection = buildStackInspection({
    treePaths,
    readme: 'Synthetic pipeline repo',
    manifestDependencies: ['zod'],
    dockerfileRaw: null,
    composeRaw: null,
    sourceSnippets: {
      'server/core/orchestrator.ts': orchestratorCode,
      'server/core/discovery.ts': discoveryCode,
      'server/core/planner.ts': plannerCode,
      'server/core/validator.ts': validatorCode,
    },
  });

  return {
    repo: {
      name: 'synth-engine',
      full_name: 'acme/synth-engine',
      owner: { login: 'acme', html_url: 'https://github.com/acme' },
      html_url: 'https://github.com/acme/synth-engine',
      description: 'Deterministic pipeline engine',
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-06-01T00:00:00Z',
      pushed_at: '2026-06-01T00:00:00Z',
      language: 'TypeScript',
      stargazers_count: 10,
      forks_count: 1,
      open_issues_count: 0,
      default_branch: 'main',
    },
    readmeExcerpt: 'Synthetic pipeline repo',
    readme: 'Synthetic pipeline repo',
    topLevelEntries: [
      { name: 'server', path: 'server', type: 'dir' },
      { name: 'docs', path: 'docs', type: 'dir' },
    ],
    architectureDocs: [
      {
        path: 'docs/ARCHITECTURE.md',
        url: 'https://github.com/acme/synth-engine/blob/main/docs/ARCHITECTURE.md',
        excerpt: [
          '# System Architecture',
          '## Zero Disk Privacy',
          'Private repositories are processed strictly in RAM with zero disk persistence across all stages.',
          '## Three-Stage Core',
          'Discovery, planning, and validation execute deterministically without requiring external LLM keys.',
        ].join('\n'),
      },
    ],
    stackInspection,
    languages: ['TypeScript'],
    pulls: [
      {
        number: 28,
        title: 'fix(security): harden prelaunch privacy checks',
        state: 'closed',
        merged_at: '2026-05-01T10:00:00Z',
        created_at: '2026-05-01T09:00:00Z',
        updated_at: '2026-05-01T10:00:00Z',
        html_url: 'https://github.com/acme/synth-engine/pull/28',
        body: 'Hardens security.',
        user: { login: 'alice', html_url: 'https://github.com/alice' },
      },
    ],
    issues: [],
    commits: [
      {
        sha: 'e7ee385111111111111111111111111111111111',
        html_url: 'https://github.com/acme/synth-engine/commit/e7ee385',
        commit: {
          message: 'Merge pull request #28 from acme/fix-security',
          author: { name: 'Alice', date: '2026-05-01T10:01:00Z' },
        },
        author: { login: 'alice', html_url: 'https://github.com/alice' },
      },
    ],
    releases: [],
    contributors: [{ login: 'alice', html_url: 'https://github.com/alice', contributions: 10 }],
    limitations: [],
  };
}

describe('3-Level Static & Behavioral Code Intelligence + Merge-Commit Filter', () => {
  it('extracts structural exports, behavioral AST call flows, paired tests, and architecture doc sections', () => {
    const dataset = makeSyntheticPipelineDataset();
    const model = buildRepositoryKnowledgeModel(dataset);

    expect(model.analyzedFileCount).toBe(4);
    expect(model.callFlows.length).toBeGreaterThanOrEqual(1);

    const primaryFlow = model.callFlows[0];
    expect(primaryFlow.orchestratorFunction).toBe('runPipeline');
    expect(primaryFlow.isAsync).toBe(true);
    expect(primaryFlow.steps.map((s) => s.callee)).toEqual([
      'discoverMechanisms',
      'planChapters',
      'validateBook',
    ]);
    expect(primaryFlow.steps[0].isAsync).toBe(true);
    expect(primaryFlow.steps[0].assignedTo).toBe('catalog');
    expect(primaryFlow.conditionalGuards).toContain('isPrivate');

    expect(model.dependencyToSubsystems['zod']).toContain('server/core');
    expect(model.mechanisms.some((m) => m.kind === 'orchestration_pipeline')).toBe(true);
    expect(model.mechanisms.some((m) => m.kind === 'documented_architecture')).toBe(true);
    expect(model.mechanisms.some((m) => m.pairedTests.includes('server/core/orchestrator.test.ts'))).toBe(
      true
    );
  });

  it('filters trivial administrative "Merge pull request #N -> PR #N" edges from causalGraph', () => {
    const dataset = makeSyntheticPipelineDataset();
    const graph = buildRepositoryCausalGraph(dataset);
    expect(graph.directEdgeCount).toBe(0);
    expect(graph.arcs.filter((a) => a.hasDirectCausalLinks)).toHaveLength(0);
  });

  it('extracts HTTP routes, MCP tools, Zod schemas, test guarantees, and concrete runtime env/bindings', () => {
    const base = makeSyntheticPipelineDataset();
    const serverCode = `
import { z } from 'zod';
import { runPipeline } from './orchestrator';

const AnalyzeSchema = z.object({
  url: z.string(),
  allowPrivateConsent: z.boolean().optional(),
});

export function register(app: any, server: any, env: any) {
  const token = process.env.GITHUB_TOKEN;
  const db = env.VECTORIZE;
  app.post('/api/books/analyze', async (c: any) => runPipeline(c.url, false));
  server.tool('write_note', {}, async () => runPipeline('note', false));
  return { AnalyzeSchema, token, db };
}
`;
    const testCode = `
describe('Privacy & Pipeline Guarantees', () => {
  it('blocks private repositories from disk persistence', () => {});
  it('validates Zod schema before running pipeline', () => {});
});
`;
    const dataset: RawGitHubDataset = {
      ...base,
      stackInspection: {
        ...base.stackInspection!,
        sampledSources: {
          ...base.stackInspection!.sampledSources,
          'server/core/server.ts': serverCode,
          'server/core/orchestrator.test.ts': testCode,
        },
      },
    };

    const km = buildRepositoryKnowledgeModel(dataset);
    expect(km.exposedSurfaces.some((s) => s.kind === 'http_route' && s.nameOrPath === '/api/books/analyze')).toBe(true);
    expect(km.exposedSurfaces.some((s) => s.kind === 'mcp_tool' && s.nameOrPath === 'write_note')).toBe(true);
    expect(km.validationSchemas.some((s) => s.name === 'AnalyzeSchema' && s.fields.includes('allowPrivateConsent'))).toBe(true);
    expect(km.testGuarantees.some((t) => t.assertions.includes('blocks private repositories from disk persistence'))).toBe(true);
    expect(km.runtimeDependencies.some((d) => d.name === 'GITHUB_TOKEN')).toBe(true);
    expect(km.runtimeDependencies.some((d) => d.name === 'env.VECTORIZE')).toBe(true);
  });

  it('extracts line-anchored symbols and HTTP routes for Java (Spring Boot) and Ruby (Rails)', () => {
    const base = makeSyntheticPipelineDataset();
    const javaSource = [
      'package com.example;',
      '@RestController',
      '@RequestMapping("/api/v1/holidays")',
      'public class HolidayController {',
      '  @GetMapping("/{country}")',
      '  public List<String> listHolidays(String country) {',
      '    return List.of(country);',
      '  }',
      '}',
    ].join('\n');
    const rubyModel = [
      'class Card < ApplicationRecord',
      '  def close_card',
      '    update!(closed: true)',
      '  end',
      'end',
    ].join('\n');
    const rubyRoutes = [
      'Rails.application.routes.draw do',
      '  get "/up", to: "rails/health#show"',
      '  resources :cards',
      'end',
    ].join('\n');

    const dataset: RawGitHubDataset = {
      ...base,
      stackInspection: {
        ...base.stackInspection!,
        treePaths: [
          'src/main/java/HolidayController.java',
          'app/models/card.rb',
          'config/routes.rb',
        ],
        sampledSources: {
          'src/main/java/HolidayController.java': javaSource,
          'app/models/card.rb': rubyModel,
          'config/routes.rb': rubyRoutes,
        },
      },
    };

    const km = buildRepositoryKnowledgeModel(dataset);
    const javaMod = km.modules.find((m) => m.filePath.endsWith('HolidayController.java'));
    expect(javaMod?.exports.some((e) => e.name === 'HolidayController' && e.startLine === 4)).toBe(true);
    expect(javaMod?.exports.some((e) => e.name === 'listHolidays' && e.startLine === 6)).toBe(true);

    const rubyMod = km.modules.find((m) => m.filePath.endsWith('card.rb'));
    expect(rubyMod?.exports.some((e) => e.name === 'Card' && e.startLine === 1 && e.endLine === 5)).toBe(true);
    expect(rubyMod?.exports.some((e) => e.name === 'close_card' && e.startLine === 2 && e.endLine === 4)).toBe(true);

    expect(
      km.exposedSurfaces.some(
        (s) => s.kind === 'http_route' && s.nameOrPath === '/api/v1/holidays/{country}' && s.startLine === 5
      )
    ).toBe(true);
    expect(
      km.exposedSurfaces.some((s) => s.kind === 'http_route' && s.nameOrPath === '/cards' && s.startLine === 3)
    ).toBe(true);
  });

  it('keeps Maven src/main/java/.../test/... production files while classifying src/test/java and JUnit @Test suites as tests', () => {
    const base = makeSyntheticPipelineDataset();
    const prodPath = 'src/main/java/com/bluestone/pim/test/holidayapi/controller/HolidayController.java';
    const testPath = 'src/test/java/com/bluestone/pim/test/holidayapi/HolidayControllerTest.java';

    const dataset: RawGitHubDataset = {
      ...base,
      stackInspection: {
        ...base.stackInspection!,
        treePaths: [prodPath, testPath],
        sampledSources: {
          [prodPath]:
            '@RestController\n@RequestMapping("/api/holidays")\npublic class HolidayController {\n  @GetMapping("/{country}")\n  public String get() { return "ok"; }\n}\n',
          [testPath]:
            'class HolidayControllerTest {\n  @Test\n  void shouldReturnNextHoliday() {}\n}\n',
        },
      },
    };

    const km = buildRepositoryKnowledgeModel(dataset);
    expect(km.modules.some((m) => m.filePath === prodPath)).toBe(true);
    expect(km.exposedSurfaces.some((s) => s.nameOrPath === '/api/holidays/{country}' && s.startLine === 4)).toBe(true);
    expect(km.testGuarantees.some((t) => t.assertions.includes('should Return Next Holiday'))).toBe(true);
  });
});
