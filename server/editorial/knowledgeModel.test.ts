import { describe, expect, it } from 'vitest';
import { buildRepositoryKnowledgeGraph } from './knowledgeModel';
import { runEditorialDiscovery } from './discoveryEngine';
import { buildEditorialBookPlan } from './planningEngine';
import { buildStackInspection } from '../github/stackInspector';
import type { RawGitHubDataset } from '../github/githubClient';

describe('Stage 4 — Repository Knowledge & Evidence Graph', () => {
  it('captures export default Worker fetch call flows and structures Facts, Inferences, Provenance, and Gaps across Q1..Q7', () => {
    const workerIndex = `
import { z } from 'zod';
import { verifyOAuth } from './auth';
import { searchHybrid } from './search';

const SearchSchema = z.object({
  query: z.string(),
  limit: z.number().optional(),
});

export function registerTools(server: any) {
  server.tool('search_notes', {}, async (args: any) => searchHybrid(args.query));
  return SearchSchema;
}

export default {
  async fetch(req: Request, env: any) {
    const auth = await verifyOAuth(req, env.OAUTH_PROVIDER);
    if (!auth) return new Response('Unauthorized', { status: 401 });
    return searchHybrid(req.url, env.VECTORIZE);
  },
};
`;

    const authCode = `
export async function verifyOAuth(req: Request, provider: unknown): Promise<boolean> {
  return Boolean(req && provider);
}
`;

    const searchCode = `
export async function searchHybrid(query: string, index?: unknown): Promise<string[]> {
  return [query, String(index)];
}
`;

    const testCode = `
describe('Hybrid Search & OAuth (ADR 011 / ADR 012)', () => {
  it('returns 401 when OAuth token is missing', () => {});
  it('fuses FTS5 and vector search hits by rank', () => {});
});
`;

    const treePaths = [
      'src/index.ts',
      'src/auth.ts',
      'src/search.ts',
      'test/search.test.ts',
      'ARCHITECTURE.md',
    ];

    const stackInspection = buildStackInspection({
      treePaths,
      readme: 'Remote MCP server with hybrid search',
      manifestDependencies: ['zod'],
      dockerfileRaw: null,
      composeRaw: null,
      sourceSnippets: {
        'src/index.ts': workerIndex,
        'src/auth.ts': authCode,
        'src/search.ts': searchCode,
        'test/search.test.ts': testCode,
      },
    });

    const dataset: RawGitHubDataset = {
      repo: {
        name: 'worker-mcp',
        full_name: 'acme/worker-mcp',
        owner: { login: 'acme', html_url: 'https://github.com/acme' },
        html_url: 'https://github.com/acme/worker-mcp',
        description: 'Remote MCP server',
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-06-01T00:00:00Z',
        pushed_at: '2026-06-01T00:00:00Z',
        language: 'TypeScript',
        stargazers_count: 50,
        forks_count: 2,
        open_issues_count: 0,
        default_branch: 'main',
      },
      readmeExcerpt: 'Remote MCP server',
      readme: 'Remote MCP server',
      topLevelEntries: [{ name: 'src', path: 'src', type: 'dir' }],
      architectureDocs: [
        {
          path: 'ARCHITECTURE.md',
          url: 'https://github.com/acme/worker-mcp/blob/main/ARCHITECTURE.md',
          excerpt: '# Architecture\n## Hybrid Search\nCombines lexical D1 FTS5 and semantic Vectorize search with deterministic rank fusion.',
        },
      ],
      stackInspection,
      languages: ['TypeScript'],
      pulls: [],
      issues: [],
      commits: [
        {
          sha: 'abc1234000000000000000000000000000000000',
          html_url: 'https://github.com/acme/worker-mcp/commit/abc1234',
          commit: {
            message: 'feat: hybrid search (ADR 012)',
            author: { name: 'Dev', date: '2026-05-01T10:00:00Z' },
          },
          author: { login: 'dev', html_url: 'https://github.com/dev' },
        },
      ],
      releases: [],
      contributors: [{ login: 'dev', html_url: 'https://github.com/dev', contributions: 10 }],
      limitations: [],
    };

    const graph = buildRepositoryKnowledgeGraph(dataset);

    expect(graph.readingStats.verifiedCallFlowsFound).toBeGreaterThanOrEqual(1);
    expect(graph.questionCoverage.Q1).not.toBe('missing');
    expect(graph.questionCoverage.Q2).not.toBe('missing');
    expect(graph.questionCoverage.Q3).not.toBe('missing');
    expect(graph.questionCoverage.Q4).not.toBe('missing');
    expect(graph.questionCoverage.Q5).not.toBe('missing');
    expect(graph.questionCoverage.Q6).not.toBe('missing');
    expect(graph.questionCoverage.Q7).not.toBe('missing');

    // Every fact must have non-empty provenance
    for (const unit of graph.units) {
      expect(unit.gaps.length).toBeGreaterThan(0);
      for (const fact of unit.facts) {
        expect(fact.provenance.length).toBeGreaterThan(0);
        expect(fact.provenance[0].url).toMatch(/^https:\/\/github\.com\//);
      }
    }

    // Stage 5: Adaptive discovery & prerequisite-ordered planning
    const catalog = runEditorialDiscovery(dataset);
    const plan = buildEditorialBookPlan(catalog, 'developer', '2026–2026');
    const titles = plan.chapters.map((c) => c.title.default);
    // Boilerplate "Core Mission" chapter must be suppressed when rich KnowledgeGraph exists
    expect(titles.some((t) => t.includes('Core Mission'))).toBe(false);
    // Prerequisite ordering: Q1 (MCP surface) must precede Q2 (Execution Flows), which precedes Q7 (Runtime)
    const idxQ1 = titles.findIndex((t) => t.includes('MCP Protocol Surface'));
    const idxQ2 = titles.findIndex((t) => t.includes('Verified Execution Flows'));
    const idxQ7 = titles.findIndex((t) => t.includes('Runtime Configuration'));
    expect(idxQ1).toBeGreaterThanOrEqual(0);
    expect(idxQ2).toBeGreaterThan(idxQ1);
    expect(idxQ7).toBeGreaterThan(idxQ2);
  });
});
