import { describe, expect, it } from 'vitest';
import type { EditorialDiscoveryCatalog } from '../../src/types/editorial';
import type { PerspectiveEdition } from '../../src/types/storybook';
import type { RawGitHubDataset } from '../github/githubClient';
import {
  buildRepositoryKnowledgeModel,
  isTestOrFixturePath,
} from './codeIntelligence';
import {
  compileRepositoryDiagrams,
  validateArchitectureDiagramIR,
} from './diagramCompiler';
import { buildRepositoryKnowledgeGraph } from './knowledgeModel';
import {
  buildKnownRepoPathSet,
  validateAndRepairCitedPaths,
} from './llmEditorialWriter';
import { evaluateBookQuality } from './qualityGate';

function makeSampleDataset(): RawGitHubDataset {
  return {
    repo: {
      name: 'demo-app',
      full_name: 'acme/demo-app',
      owner: { login: 'acme', html_url: 'https://github.com/acme' },
      html_url: 'https://github.com/acme/demo-app',
      description: 'Demo application for deterministic P0 verification.',
      created_at: '2025-01-01T00:00:00Z',
      updated_at: '2026-12-28T00:00:00Z',
      pushed_at: '2026-12-28T00:00:00Z',
      language: 'TypeScript',
      topics: ['typescript'],
      stargazers_count: 42,
      forks_count: 5,
      open_issues_count: 1,
      default_branch: 'main',
    },
    readmeExcerpt: 'Demo app with Hono server and core engine.',
    topLevelEntries: [
      { name: 'server', path: 'server', type: 'dir' },
      { name: 'test', path: 'test', type: 'dir' },
    ],
    docsEntries: [],
    languages: ['TypeScript'],
    pulls: [],
    issues: [],
    commits: [],
    releases: [],
    contributors: [],
    limitations: ['No formal releases published.'],
    stackInspection: {
      treePaths: [
        'Dockerfile',
        'package.json',
        'server/index.ts',
        'server/core/planner.ts',
        'server/core/composer.ts',
        'test/app.js',
        'examples/basic.js',
      ],
      sampledSources: {
        'server/index.ts': [
          "import { Hono } from 'hono';",
          "import { planBook } from './core/planner';",
          "import { composeBook } from './core/composer';",
          '',
          'const app = new Hono();',
          "app.get('/api/books', () => {",
          '  return handleBooks();',
          '});',
          '',
          'export async function handleBooks(repoId: string): Promise<string> {',
          '  const plan = await planBook(repoId);',
          '  return composeBook(plan);',
          '}',
        ].join('\n'),
        'server/core/planner.ts': [
          '/** Plans deterministic chapters. */',
          'export async function planBook(repoId: string): Promise<string> {',
          '  return repoId;',
          '}',
        ].join('\n'),
        'server/core/composer.ts': [
          '/** Composes final book pages. */',
          'export function composeBook(plan: string): string {',
          '  return plan;',
          '}',
        ].join('\n'),
        'test/app.js': [
          "describe('app routes', () => {",
          "  it('handles /env/test route', () => {",
          "    app.get('/env/test', (req, res) => res.end('ok'));",
          '  });',
          '});',
        ].join('\n'),
        'examples/basic.js': [
          "app.get('/example/hello', (req, res) => res.end('hello'));",
        ].join('\n'),
      },
    } as unknown as RawGitHubDataset['stackInspection'],
  };
}

describe('P0 — Runtime Test Filter, AST Line Anchors, Diagram Compiler, Path Guard & Quality Gate', () => {
  it('excludes test/, examples/, and fixture directories from runtime modules and HTTP surfaces', () => {
    expect(isTestOrFixturePath('test/app.js')).toBe(true);
    expect(isTestOrFixturePath('__tests__/server.ts')).toBe(true);
    expect(isTestOrFixturePath('examples/basic.js')).toBe(true);
    expect(isTestOrFixturePath('lib/application.js')).toBe(false);
    expect(isTestOrFixturePath('server/index.ts')).toBe(false);

    const dataset = makeSampleDataset();
    const km = buildRepositoryKnowledgeModel(dataset);

    expect(km.modules.some((m) => m.filePath === 'test/app.js')).toBe(false);
    expect(km.modules.some((m) => m.filePath === 'examples/basic.js')).toBe(false);
    expect(km.exposedSurfaces.some((s) => s.filePath === 'test/app.js')).toBe(false);
    expect(km.exposedSurfaces.some((s) => s.nameOrPath === '/api/books' && s.filePath === 'server/index.ts')).toBe(true);
    // Test file guarantees are still captured in testGuarantees
    expect(km.testGuarantees.some((t) => t.testFile === 'test/app.js')).toBe(true);
  });

  it('captures 1-indexed AST startLine/endLine and propagates #Lstart-Lend anchors into KnowledgeGraph', () => {
    const dataset = makeSampleDataset();
    const km = buildRepositoryKnowledgeModel(dataset);

    const indexMod = km.modules.find((m) => m.filePath === 'server/index.ts');
    const handleBooksSym = indexMod?.exports.find((e) => e.name === 'handleBooks');
    expect(handleBooksSym?.startLine).toBe(10);
    expect(handleBooksSym?.endLine).toBe(13);

    const apiSurface = km.exposedSurfaces.find((s) => s.nameOrPath === '/api/books');
    expect(apiSurface?.startLine).toBe(6);

    const kg = buildRepositoryKnowledgeGraph(dataset, km);
    const reqUnit = kg.units.find((u) => u.benchmarkQuestion === 'Q1');
    expect(reqUnit?.facts[0]?.provenance[0]?.url).toContain('#L6-L14');
    expect(reqUnit?.facts[0]?.provenance[0]?.lineRange?.start).toBe(6);
  });

  it('compiles syntax-validated layeredArchitecture and executionFlow Mermaid IR diagrams', () => {
    const dataset = makeSampleDataset();
    const km = buildRepositoryKnowledgeModel(dataset);
    const diagrams = compileRepositoryDiagrams(dataset, km);

    expect(diagrams.layeredArchitecture).toBeDefined();
    expect(diagrams.executionFlow).toBeDefined();

    const archCheck = validateArchitectureDiagramIR(diagrams.layeredArchitecture!);
    expect(archCheck.valid).toBe(true);
    expect(archCheck.errors).toEqual([]);
    expect(diagrams.layeredArchitecture!.nodes.some((n) => n.layer === 'infra')).toBe(true);
    expect(diagrams.layeredArchitecture!.mermaidCode).toContain('flowchart LR');

    const flowCheck = validateArchitectureDiagramIR(diagrams.executionFlow!);
    expect(flowCheck.valid).toBe(true);
    expect(diagrams.executionFlow!.mermaidCode).toContain('handleBooks()');
  });

  it('Post-LLM grounding guard strips hallucinated paths not present in HEAD while keeping valid paths', () => {
    const dataset = makeSampleDataset();
    const known = buildKnownRepoPathSet(dataset);

    const input =
      'Express v5 routes requests via `lib/router/index.js` while `server/index.ts` handles `application/json` and `@hono/node-server`.';
    const result = validateAndRepairCitedPaths(input, known, dataset.repo.full_name);

    expect(result.removedPaths).toEqual(['lib/router/index.js']);
    expect(result.text).not.toContain('`lib/router/index.js`');
    expect(result.text).toContain('`server/index.ts`');
    expect(result.text).toContain('`application/json`');
    expect(result.text).toContain('`@hono/node-server`');
  });

  it('Quality Gate blocks 100/100 on superficial 2-chapter README-only books and leaked test flows', () => {
    const shallowEdition: PerspectiveEdition = {
      perspective: 'developer',
      subtitle: { default: 'Shallow book' },
      editorialNote: { default: 'Note' },
      chapters: [
        {
          id: 'ch-1',
          number: '01',
          title: { default: 'Deterministic Cartography' },
          introduction: { default: 'Short intro.' },
          period: '2026–2026',
          category: 'origins',
          evidenceCount: 1,
        },
      ],
      pages: [
        {
          id: 'p-ori',
          pageNumber: 1,
          layout: 'reader-orientation',
          headline: { default: 'Before You Read' },
          evidence: [{ id: 'e1', kind: 'repository', label: 'repo', url: 'https://github.com/acme/demo', classification: 'verified_fact' }],
          classification: 'editorial_summary',
        },
        {
          id: 'p-toc',
          pageNumber: 2,
          layout: 'table-of-contents',
          headline: { default: 'Contents' },
          evidence: [],
          classification: 'editorial_summary',
        },
        {
          id: 'p-ch1',
          pageNumber: 3,
          chapterId: 'ch-1',
          chapterNumber: '01',
          layout: 'technical',
          headline: { default: 'Deterministic Cartography' },
          lead: { default: 'High-level metaphor with zero modules or diagrams.' },
          body: [{ default: 'A brief overview of root folders docs and src without citing any internal code files or mechanisms at all.' }],
          evidence: [{ id: 'e2', kind: 'repository', label: 'acme/demo#readme', url: 'https://github.com/acme/demo#readme', classification: 'verified_fact' }],
          classification: 'editorial_summary',
        },
        {
          id: 'p-ref',
          pageNumber: 4,
          layout: 'reference-index',
          headline: { default: 'Reference Index' },
          evidence: [],
          classification: 'verified_fact',
        },
      ],
    };

    const minimalCatalog = {
      understanding: {
        documentedPurpose: 'Demo',
        historicalCoverage: '2026–2026',
        topLevelModules: ['src'],
        researchLimitations: ['No releases.'],
        researchCoverage: { sourcesInvestigated: ['README.md'] },
      },
      discoveries: [
        {
          id: 'd1',
          title: 'Origins',
          category: 'origins',
          status: 'chapter_ready',
          discoverySummary: 'Summary',
          scores: { evidenceStrength: 4, total: 25 },
          evidence: [
            { id: 'ev1', sourceType: 'manifest', identifier: 'package.json', url: 'https://github.com/acme/demo/blob/main/package.json', summary: '', role: 'direct', proves: '', doesNotProve: '' },
            { id: 'ev2', sourceType: 'doc', identifier: 'README.md', url: 'https://github.com/acme/demo#readme', summary: '', role: 'direct', proves: '', doesNotProve: '' },
          ],
        },
      ],
    } as unknown as EditorialDiscoveryCatalog;

    const shallowReport = evaluateBookQuality(shallowEdition, minimalCatalog);
    expect(shallowReport.score).toBeLessThan(100);
    expect(shallowReport.checks.find((c) => c.dimension === 'technical')?.passed).toBe(false);

    // Also verify leaked test/app.js inside architectureFlow fails technical check
    shallowEdition.pages[2]!.architectureFlow = ['test/app.js', 'lib/request.js'];
    const leakedFlowReport = evaluateBookQuality(shallowEdition, minimalCatalog);
    expect(leakedFlowReport.checks.find((c) => c.dimension === 'technical')?.passed).toBe(false);
    expect(leakedFlowReport.checks.find((c) => c.dimension === 'technical')?.summary).toContain('test/app.js');
  });
});
