import { describe, expect, it } from 'vitest';
import { resolveLocalizedText, type StoryBook } from '../../src/types/storybook';
import { generateStoryBookFromLiveGitHub } from '../github/bookGenerator';
import type { RawGitHubDataset } from '../github/githubClient';
import { classifyRepositoryArchetype, type RepositoryArchetypeId } from './repositoryArchetype';

/**
 * High-confidence English editorial phrase patterns that must NEVER leak into `pt-BR` book output.
 * Intentionally targets engine-generated prose/headings/notes (not repo names, code identifiers, or commit titles).
 */
const FORBIDDEN_EN_EDITORIAL_PATTERNS: RegExp[] = [
  /\bScope & Verification Note\b/i,
  /\bEvidence & Investigation Outline\b/i,
  /\bDocumented purpose and problem space\b/i,
  /\bHow the repository structure organizes\b/i,
  /\bWhat remains undocumented about\b/i,
  /\bCore module topology and workspace boundaries\b/i,
  /\bKey external dependencies and toolchain scripts\b/i,
  /\bDocumented architectural conventions and unknowns\b/i,
  /\bUnknown \/ Limitation:/i,
  /\bWhat Remains Unknown:/i,
  /\bRejected Alternatives\b/i,
  /\bWhy Alternative Proposals Were Closed\b/i,
  /\bDirect closing comments preserved\b/i,
  /\bResearch Limitations:/i,
  /\bRecommended Next Investigations:/i,
  /\bSources Investigated:/i,
  /\bKnown Gaps & Boundaries:/i,
  /\bPublic REST sample captures\b/i,
  /\bFull commit history \([^)]+\) was indexed\b/i,
  /\bCommit messages reflect checkpoints\b/i,
  /\bCatalog metadata reflects file names\b/i,
  /\bStatic registry inspection verifies\b/i,
  /\bDeterministic static review inspects\b/i,
  /\bStatic inspection covered \d+ key source\b/i,
  /\bRelease checkpoints anchor abstract code\b/i,
  /\bUnderstanding what a project chose NOT to merge\b/i,
  /\bThe structural problem that surfaced across\b/i,
  /\bHow the codebase separated responsibilities\b/i,
  /\bKey trade-offs documented in pull requests\b/i,
  /\bLong-term consequences visible in the current\b/i,
  /\bRead full discussion threads on\b/i,
  /\bInspect full changelog entries between\b/i,
  /\bInspect linked PR review comments\b/i,
  /\bBaseline state at\b/i,
  /\bCurrent maturity reflected in\b/i,
  /\bFormats included:/i,
  /\bRoot source layout\b/i,
  /\bService entrypoint\b/i,
];

const EMPTY_LAYERS = {
  controllers: [] as string[],
  services: [] as string[],
  clients: [] as string[],
  models: [] as string[],
  repositories: [] as string[],
  exceptions: [] as string[],
  configs: [] as string[],
  tests: [] as string[],
};

const EMPTY_DOCKER = {
  hasDockerfile: false,
  hasCompose: false,
  isMultiStage: false,
  hasNonRootUser: false,
  composeServices: [] as string[],
  exposedPorts: [] as string[],
  hasResourceLimits: false,
  hasReverseProxy: false,
};

const ghUser = (login: string) => ({ login, html_url: `https://github.com/${login}` });

function makeBaseDataset(overrides: Partial<RawGitHubDataset> = {}): RawGitHubDataset {
  return {
    repo: {
      name: 'demo-repo',
      full_name: 'acme/demo-repo',
      html_url: 'https://github.com/acme/demo-repo',
      description: 'Structured demo repository for editorial i18n verification.',
      language: 'TypeScript',
      stargazers_count: 120,
      forks_count: 14,
      open_issues_count: 6,
      created_at: '2023-01-10T00:00:00Z',
      updated_at: '2026-03-01T00:00:00Z',
      pushed_at: '2026-03-01T00:00:00Z',
      default_branch: 'main',
      topics: ['engineering'],
      owner: ghUser('acme'),
      fork: false,
    },
    readme:
      '# Demo Repo\n\nA concrete engineering project built to verify deterministic editorial output across all archetypes.\n',
    readmeExcerpt:
      'A concrete engineering project built to verify deterministic editorial output across all archetypes.',
    languages: ['TypeScript', 'CSS'],
    topLevelEntries: [
      { name: 'src', path: 'src', type: 'dir' },
      { name: 'docs', path: 'docs', type: 'dir' },
      { name: 'package.json', path: 'package.json', type: 'file' },
    ],
    commits: [
      {
        sha: '1111111aaaaaaa',
        html_url: 'https://github.com/acme/demo-repo/commit/1111111aaaaaaa',
        commit: { message: 'feat: initial project architecture', author: { name: 'Alice', date: '2024-01-15T10:00:00Z' } },
        author: ghUser('alice'),
      },
      {
        sha: '2222222bbbbbbb',
        html_url: 'https://github.com/acme/demo-repo/commit/2222222bbbbbbb',
        commit: { message: 'feat: add extension api boundary and tests', author: { name: 'Bob', date: '2025-02-10T10:00:00Z' } },
        author: ghUser('bob'),
      },
      {
        sha: '3333333ccccccc',
        html_url: 'https://github.com/acme/demo-repo/commit/3333333ccccccc',
        commit: { message: 'fix: harden latency and concurrency under load', author: { name: 'Alice', date: '2026-01-20T10:00:00Z' } },
        author: ghUser('alice'),
      },
    ],
    pulls: [],
    issues: [],
    releases: [],
    contributors: [
      { login: 'alice', avatar_url: '', html_url: 'https://github.com/alice', contributions: 25 },
      { login: 'bob', avatar_url: '', html_url: 'https://github.com/bob', contributions: 12 },
    ],
    limitations: ['Public REST archive sample only.'],
    ...overrides,
  };
}

function buildArchetypeFixtures(): Record<RepositoryArchetypeId, RawGitHubDataset> {
  return {
    passive_fork: makeBaseDataset({
      repo: { ...makeBaseDataset().repo, name: 'upstream-mirror', full_name: 'reader/upstream-mirror', fork: true, owner: ghUser('reader') },
      commits: [
        {
          sha: 'aaa1111bbbbbbb',
          html_url: 'https://github.com/reader/upstream-mirror/commit/aaa1111',
          commit: { message: 'feat: upstream core change', author: { name: 'Upstream', date: '2025-05-01T00:00:00Z' } },
          author: ghUser('upstream-dev'),
        },
      ],
    }),
    active_fork: makeBaseDataset({
      repo: { ...makeBaseDataset().repo, name: 'custom-fork', full_name: 'alice/custom-fork', fork: true, owner: ghUser('alice') },
    }),
    benchmark_hub: makeBaseDataset({
      repo: { ...makeBaseDataset().repo, name: 'rinha-de-backend', full_name: 'acme/rinha-de-backend' },
      stackInspection: {
        frameworks: [],
        httpClients: [],
        detectedEndpoints: [],
        hasOpenApiDocs: false,
        layers: EMPTY_LAYERS,
        testFiles: [],
        docker: EMPTY_DOCKER,
        findings: [],
        inspectedFiles: [],
        treePaths: [
          'participantes/go-fast/docker-compose.yml',
          'participantes/rust-axum/docker-compose.yml',
          'participantes/java-netty/docker-compose.yml',
          'participantes/bun-elysia/docker-compose.yml',
          'load-test/k6/script.js',
        ],
      },
    }),
    constrained_system: makeBaseDataset({
      repo: { ...makeBaseDataset().repo, name: 'tiny-proxy-api', full_name: 'acme/tiny-proxy-api' },
      stackInspection: {
        frameworks: ['Fastify'],
        httpClients: ['undici'],
        detectedEndpoints: ['POST /payments'],
        hasOpenApiDocs: false,
        layers: { ...EMPTY_LAYERS, controllers: ['src/controllers/pay.ts'], services: ['src/services/pay.ts'] },
        testFiles: ['src/pay.test.ts'],
        docker: {
          ...EMPTY_DOCKER,
          hasDockerfile: true,
          hasCompose: true,
          composeServices: ['api-1', 'api-2', 'nginx'],
          exposedPorts: ['9999'],
          hasResourceLimits: true,
          resourceLimitSummary: '1.5 CPU · 350MB RAM',
          hasReverseProxy: true,
        },
        findings: [
          { kind: 'strength', area: 'operations', titleEn: 'Explicit CPU/RAM caps', titlePt: 'Limites explícitos de CPU/RAM', detailEn: 'Bounded resources in compose.', detailPt: 'Recursos limitados no compose.', evidenceFile: 'docker-compose.yml' },
          { kind: 'opportunity', area: 'resilience', titleEn: 'Add upstream timeout', titlePt: 'Adicionar timeout upstream', detailEn: 'Guard external calls with timeout.', detailPt: 'Proteger chamadas externas com timeout.', evidenceFile: 'src/services/pay.ts' },
        ],
        inspectedFiles: ['src/services/pay.ts'],
        treePaths: ['src/controllers/pay.ts', 'src/services/pay.ts', 'docker-compose.yml', 'Dockerfile'],
      },
    }),
    curated_collection: makeBaseDataset({
      repo: { ...makeBaseDataset().repo, name: 'awesome-system-design-books', full_name: 'acme/awesome-system-design-books', language: null },
      stackInspection: {
        frameworks: [],
        httpClients: [],
        detectedEndpoints: [],
        hasOpenApiDocs: false,
        layers: EMPTY_LAYERS,
        testFiles: [],
        docker: EMPTY_DOCKER,
        findings: [],
        inspectedFiles: [],
        treePaths: ['distributed/ddia.pdf', 'architecture/clean.pdf', 'databases/internals.pdf', 'notes/reading-list.md'],
      },
    }),
    skills_or_plugin_registry: makeBaseDataset({
      repo: { ...makeBaseDataset().repo, name: 'agent-skills', full_name: 'acme/agent-skills' },
      stackInspection: {
        frameworks: [],
        httpClients: [],
        detectedEndpoints: [],
        hasOpenApiDocs: false,
        layers: EMPTY_LAYERS,
        testFiles: [],
        docker: EMPTY_DOCKER,
        findings: [],
        inspectedFiles: [],
        treePaths: [
          'skills/security/SKILL.md',
          'skills/testing/SKILL.md',
          'skills/architecture/SKILL.md',
          'skills/deploy/SKILL.md',
        ],
      },
    }),
    ai_agent_harness: makeBaseDataset({
      repo: {
        ...makeBaseDataset().repo,
        name: 'mcp-agent-harness',
        full_name: 'acme/mcp-agent-harness',
        description: 'MCP coding agent harness with tool calling and Playwright sandbox.',
      },
      stackInspection: {
        frameworks: ['MCP SDK', 'Playwright'],
        httpClients: ['fetch'],
        detectedEndpoints: ['POST /mcp'],
        hasOpenApiDocs: false,
        layers: { ...EMPTY_LAYERS, controllers: ['agents/loop.ts'], services: ['mcp/server.ts'] },
        testFiles: ['agents/loop.test.ts'],
        docker: { ...EMPTY_DOCKER, hasDockerfile: true, exposedPorts: ['3000'] },
        findings: [
          { kind: 'strength', area: 'testing', titleEn: 'Unit test suite present', titlePt: 'Suíte de testes unitários presente', detailEn: 'Core loop covered.', detailPt: 'Loop principal coberto.', evidenceFile: 'agents/loop.test.ts' },
          { kind: 'opportunity', area: 'resilience', titleEn: 'Add tool rate limit', titlePt: 'Adicionar limite de taxa', detailEn: 'Cap per-turn tool calls.', detailPt: 'Limitar chamadas de ferramentas por turno.', evidenceFile: 'agents/loop.ts' },
        ],
        inspectedFiles: ['agents/loop.ts'],
        treePaths: ['agents/loop.ts', 'mcp/server.ts', 'agents/loop.test.ts', 'Dockerfile'],
      },
    }),
    systems_engine: makeBaseDataset({
      repo: { ...makeBaseDataset().repo, name: 'fast-kv-engine', full_name: 'acme/fast-kv-engine', language: 'Rust' },
      stackInspection: {
        frameworks: [],
        httpClients: [],
        detectedEndpoints: [],
        hasOpenApiDocs: false,
        layers: { ...EMPTY_LAYERS, services: ['src/storage/wal.rs'] },
        testFiles: ['src/storage/wal_test.rs'],
        docker: EMPTY_DOCKER,
        findings: [
          { kind: 'strength', area: 'architecture', titleEn: 'Write-ahead log isolation', titlePt: 'Isolamento de WAL', detailEn: 'Durable append-only log.', detailPt: 'Log append-only durável.', evidenceFile: 'src/storage/wal.rs' },
          { kind: 'opportunity', area: 'performance', titleEn: 'Add criterion microbenchmarks', titlePt: 'Adicionar microbenchmarks', detailEn: 'Measure p99 latency.', detailPt: 'Medir latência p99.', evidenceFile: 'Cargo.toml' },
        ],
        inspectedFiles: ['src/storage/wal.rs'],
        treePaths: ['Cargo.toml', 'src/storage/wal.rs', 'src/runtime/scheduler.rs', 'benches/throughput.rs'],
      },
    }),
    starter_template: makeBaseDataset({
      repo: {
        ...makeBaseDataset().repo,
        name: 'create-acme-app',
        full_name: 'acme/create-acme-app',
        description: 'Interactive starter template for full-stack TypeScript apps.',
      },
      stackInspection: {
        frameworks: ['Next.js'],
        httpClients: [],
        detectedEndpoints: [],
        hasOpenApiDocs: false,
        layers: EMPTY_LAYERS,
        testFiles: [],
        docker: EMPTY_DOCKER,
        findings: [],
        inspectedFiles: ['package.json'],
        treePaths: ['package.json', 'templates/base/src/index.ts', 'tsconfig.json'],
      },
    }),
    open_spec_or_theme: makeBaseDataset({
      repo: {
        ...makeBaseDataset().repo,
        name: 'open-canvas-spec',
        full_name: 'acme/open-canvas-spec',
        language: 'Markdown',
        description: 'An open specification and design tokens format for canvas tools.',
      },
      stackInspection: {
        frameworks: [],
        httpClients: [],
        detectedEndpoints: [],
        hasOpenApiDocs: false,
        layers: EMPTY_LAYERS,
        testFiles: [],
        docker: EMPTY_DOCKER,
        findings: [],
        inspectedFiles: ['schema.json'],
        treePaths: ['spec/1.0.md', 'schema.json', 'README.md'],
      },
    }),
    solo_service: makeBaseDataset({
      repo: { ...makeBaseDataset().repo, name: 'holiday-api', full_name: 'acme/holiday-api', language: 'Java' },
      manifestSummary: {
        fileName: 'pom.xml',
        url: 'https://github.com/acme/holiday-api/blob/main/pom.xml',
        ecosystem: 'java',
        dependencies: ['spring-boot-starter-web', 'spring-boot-starter-test'],
        scripts: ['mvn test'],
        workspaces: [],
      },
      stackInspection: {
        runtimeVersion: 'Java 21',
        frameworks: ['Spring Boot'],
        httpClients: ['RestClient'],
        detectedEndpoints: ['GET /api/holidays/{year}'],
        hasOpenApiDocs: true,
        layers: {
          ...EMPTY_LAYERS,
          controllers: ['src/controller/HolidayController.java'],
          services: ['src/service/HolidayService.java'],
          clients: ['src/client/BrasilApiClient.java'],
          models: ['src/model/HolidayDto.java'],
        },
        testFiles: ['src/test/HolidayServiceTest.java'],
        docker: { ...EMPTY_DOCKER, hasDockerfile: true, hasCompose: true, composeServices: ['api'], exposedPorts: ['8080'] },
        findings: [
          { kind: 'strength', area: 'architecture', titleEn: 'Layered controller-service split', titlePt: 'Separação em camadas controller-service', detailEn: 'Clean separation of HTTP and business logic.', detailPt: 'Separação limpa entre HTTP e regra de negócio.', evidenceFile: 'src/controller/HolidayController.java' },
          { kind: 'opportunity', area: 'resilience', titleEn: 'Configure HTTP timeouts', titlePt: 'Configurar timeouts HTTP', detailEn: 'Set connect/read timeout on upstream calls.', detailPt: 'Definir timeout de conexão/leitura nas chamadas.', evidenceFile: 'src/client/BrasilApiClient.java' },
        ],
        inspectedFiles: ['src/controller/HolidayController.java', 'src/client/BrasilApiClient.java'],
        treePaths: [
          'pom.xml',
          'src/controller/HolidayController.java',
          'src/service/HolidayService.java',
          'src/client/BrasilApiClient.java',
          'Dockerfile',
        ],
      },
    }),
    collaborative_product: makeBaseDataset({
      repo: { ...makeBaseDataset().repo, name: 'collab-studio', full_name: 'acme/collab-studio' },
      manifestSummary: {
        fileName: 'package.json',
        url: 'https://github.com/acme/collab-studio/blob/main/package.json',
        ecosystem: 'node',
        dependencies: ['react', 'vite', 'hono'],
        scripts: ['build', 'test'],
        workspaces: ['packages/core', 'packages/ui'],
      },
      pulls: [
        { number: 10, title: 'feat: plugin extension API sandbox', body: null, state: 'closed', merged_at: '2024-06-01T00:00:00Z', created_at: '2024-05-25T00:00:00Z', updated_at: '2024-06-01T00:00:00Z', html_url: 'https://github.com/acme/collab-studio/pull/10', user: ghUser('alice'), comments: 12 },
        { number: 14, title: 'feat: render compiler hook optimization', body: null, state: 'closed', merged_at: '2024-11-01T00:00:00Z', created_at: '2024-10-25T00:00:00Z', updated_at: '2024-11-01T00:00:00Z', html_url: 'https://github.com/acme/collab-studio/pull/14', user: ghUser('bob'), comments: 18 },
        { number: 19, title: 'perf: fix memory leak in concurrent scheduler', body: null, state: 'closed', merged_at: '2025-03-01T00:00:00Z', created_at: '2025-02-25T00:00:00Z', updated_at: '2025-03-01T00:00:00Z', html_url: 'https://github.com/acme/collab-studio/pull/19', user: ghUser('carol'), comments: 9 },
        { number: 22, title: 'rfc: breaking api spec migration proposal', body: null, state: 'closed', merged_at: null, created_at: '2025-06-01T00:00:00Z', updated_at: '2025-06-02T00:00:00Z', html_url: 'https://github.com/acme/collab-studio/pull/22', user: ghUser('dave'), comments: 22 },
        { number: 25, title: 'fix: security auth regression on macos', body: null, state: 'closed', merged_at: '2025-09-01T00:00:00Z', created_at: '2025-08-25T00:00:00Z', updated_at: '2025-09-01T00:00:00Z', html_url: 'https://github.com/acme/collab-studio/pull/25', user: ghUser('alice'), comments: 15 },
      ],
      issues: [
        { number: 11, title: 'Plugin API isolation discussion', body: null, state: 'closed', created_at: '2024-05-10T00:00:00Z', updated_at: '2024-05-15T00:00:00Z', html_url: 'https://github.com/acme/collab-studio/issues/11', user: ghUser('bob'), comments: 34 },
        { number: 15, title: 'Memory leak and latency regression under load', body: null, state: 'closed', created_at: '2025-02-01T00:00:00Z', updated_at: '2025-02-05T00:00:00Z', html_url: 'https://github.com/acme/collab-studio/issues/15', user: ghUser('carol'), comments: 28 },
        { number: 21, title: 'RFC: public api deprecation strategy', body: null, state: 'open', created_at: '2025-05-15T00:00:00Z', updated_at: '2025-05-20T00:00:00Z', html_url: 'https://github.com/acme/collab-studio/issues/21', user: ghUser('dave'), comments: 41 },
        { number: 24, title: 'macOS accessibility and auth compatibility', body: null, state: 'closed', created_at: '2025-08-10T00:00:00Z', updated_at: '2025-08-15T00:00:00Z', html_url: 'https://github.com/acme/collab-studio/issues/24', user: ghUser('eve'), comments: 19 },
        { number: 28, title: 'Concurrent render suspense edge case', body: null, state: 'open', created_at: '2025-11-01T00:00:00Z', updated_at: '2025-11-05T00:00:00Z', html_url: 'https://github.com/acme/collab-studio/issues/28', user: ghUser('alice'), comments: 25 },
      ],
      releases: [
        { id: 2, tag_name: 'v2.0.0', name: 'v2.0.0', body: 'Major architecture release with isolated plugin sandbox and faster concurrent rendering.', html_url: 'https://github.com/acme/collab-studio/releases/tag/v2.0.0', created_at: '2025-10-01T00:00:00Z', published_at: '2025-10-01T00:00:00Z' },
        { id: 1, tag_name: 'v1.0.0', name: 'v1.0.0', body: 'Initial stable release establishing the core plugin contract and workspace packages.', html_url: 'https://github.com/acme/collab-studio/releases/tag/v1.0.0', created_at: '2024-06-15T00:00:00Z', published_at: '2024-06-15T00:00:00Z' },
      ],
      contributors: [
        { login: 'alice', avatar_url: '', html_url: 'https://github.com/alice', contributions: 80 },
        { login: 'bob', avatar_url: '', html_url: 'https://github.com/bob', contributions: 50 },
        { login: 'carol', avatar_url: '', html_url: 'https://github.com/carol', contributions: 35 },
        { login: 'dave', avatar_url: '', html_url: 'https://github.com/dave', contributions: 20 },
      ],
    }),
  };
}

function collectPtBrEditorialTexts(book: StoryBook): Array<{ path: string; text: string }> {
  const out: Array<{ path: string; text: string }> = [];
  const push = (path: string, text: string | undefined) => {
    if (text && text.trim()) out.push({ path, text });
  };

  for (const editionKey of ['developer', 'product'] as const) {
    const edition = book.editions[editionKey];
    for (const page of edition.pages) {
      const prefix = `${editionKey}.${page.id}`;
      push(`${prefix}.eyebrow`, resolveLocalizedText(page.eyebrow, 'pt-BR'));
      push(`${prefix}.headline`, resolveLocalizedText(page.headline, 'pt-BR'));
      push(`${prefix}.lead`, resolveLocalizedText(page.lead, 'pt-BR'));
      for (const [i, p] of (page.body ?? []).entries()) {
        push(`${prefix}.body[${i}]`, resolveLocalizedText(p, 'pt-BR'));
      }
      for (const [i, callout] of (page.editorialCallouts ?? []).entries()) {
        push(`${prefix}.callout[${i}].title`, resolveLocalizedText(callout.title, 'pt-BR'));
        push(`${prefix}.callout[${i}].body`, resolveLocalizedText(callout.body, 'pt-BR'));
      }
      if (page.codeSnippet) {
        push(`${prefix}.codeSnippet.caption`, resolveLocalizedText(page.codeSnippet.caption, 'pt-BR'));
        push(
          `${prefix}.codeSnippet.code`,
          page.codeSnippet.codeTranslations?.['pt-BR'] ?? page.codeSnippet.code
        );
      }
      if (page.decision) {
        push(`${prefix}.decision.question`, resolveLocalizedText(page.decision.question, 'pt-BR'));
        push(`${prefix}.decision.context`, resolveLocalizedText(page.decision.context, 'pt-BR'));
        push(`${prefix}.decision.outcome`, resolveLocalizedText(page.decision.outcome, 'pt-BR'));
        for (const [i, alt] of page.decision.alternatives.entries()) {
          push(`${prefix}.decision.alternatives[${i}]`, resolveLocalizedText(alt, 'pt-BR'));
        }
      }
      if (page.evolution) {
        push(`${prefix}.evolution.beforeLabel`, resolveLocalizedText(page.evolution.beforeLabel, 'pt-BR'));
        push(`${prefix}.evolution.afterLabel`, resolveLocalizedText(page.evolution.afterLabel, 'pt-BR'));
        push(`${prefix}.evolution.afterText`, resolveLocalizedText(page.evolution.afterText, 'pt-BR'));
        push(`${prefix}.evolution.whyItChanged`, resolveLocalizedText(page.evolution.whyItChanged, 'pt-BR'));
      }
    }
  }
  return out;
}

describe('PT-BR editorial localization guard across all 10 repository archetypes', () => {
  const fixtures = buildArchetypeFixtures();
  const archetypes = Object.keys(fixtures) as RepositoryArchetypeId[];

  it.each(archetypes)('blocks English editorial leakage for archetype "%s"', (archetypeId) => {
    const dataset = fixtures[archetypeId];
    const classified = classifyRepositoryArchetype(dataset);
    expect(classified.id).toBe(archetypeId);

    const book = generateStoryBookFromLiveGitHub(dataset);
    const texts = collectPtBrEditorialTexts(book);
    expect(texts.length).toBeGreaterThan(0);

    const leaks: string[] = [];
    for (const { path, text } of texts) {
      for (const pattern of FORBIDDEN_EN_EDITORIAL_PATTERNS) {
        if (pattern.test(text)) {
          leaks.push(`${path} matched ${pattern}: "${text.slice(0, 140)}"`);
        }
      }
    }

    expect(leaks).toEqual([]);
  });
});
