import { describe, expect, it } from 'vitest';
import { buildStackInspection, parsePomXml } from '../github/stackInspector';
import { classifyRepositoryArchetype } from './repositoryArchetype';
import { cleanExcerpt, runEditorialDiscovery } from './discoveryEngine';
import { translateEditorialStringToPtBr } from './ptBrEditorial';
import type { RawGitHubDataset } from '../github/githubClient';

const SAMPLE_POM_XML = `
<project>
  <parent>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-parent</artifactId>
    <version>3.0.4</version>
  </parent>
  <artifactId>holidayApi</artifactId>
  <properties>
    <java.version>17</java.version>
  </properties>
  <dependencies>
    <dependency>
      <groupId>org.springframework.boot</groupId>
      <artifactId>spring-boot-starter-web</artifactId>
    </dependency>
    <dependency>
      <groupId>org.springdoc</groupId>
      <artifactId>springdoc-openapi-starter-webmvc-ui</artifactId>
    </dependency>
  </dependencies>
</project>
`;

function buildHolidayApiDataset(): RawGitHubDataset {
  const pomInfo = parsePomXml(SAMPLE_POM_XML);
  const stackInspection = buildStackInspection({
    treePaths: [
      'pom.xml',
      'Dockerfile',
      'docker-compose.yml',
      'README.md',
      'src/main/java/com/example/holiday/controller/HolidayController.java',
      'src/main/java/com/example/holiday/service/HolidayService.java',
      'src/main/java/com/example/holiday/client/HolidayClient.java',
      'src/main/java/com/example/holiday/model/HolidayResponse.java',
      'src/test/java/com/example/holiday/HolidayControllerTest.java',
      'src/test/java/com/example/holiday/HolidayClientTest.java',
    ],
    readme:
      'holidayApi TechInterview - RestAPI consuming external API to retrieve holidays happening in the same day. http://localhost:8080/api/holiday?date=2023-03-04&countryCode1=BR&countryCode2=PL',
    manifestDependencies: pomInfo.dependencies,
    pomInfo,
    dockerfileRaw: 'FROM openjdk:17-jdk-slim\nEXPOSE 8080\nENTRYPOINT ["java","-jar","app.jar"]',
    composeRaw: 'services:\n  api:\n    ports:\n      - "8080:8080"\n',
    sourceSnippets: {
      'src/main/java/com/example/holiday/controller/HolidayController.java':
        '@RestController\n@RequestMapping("/api")\npublic class HolidayController { @GetMapping("/holiday") public Object get() { return null; } }',
      'src/main/java/com/example/holiday/client/HolidayClient.java':
        'public class HolidayClient { private final RestTemplate restTemplate = new RestTemplate(); }',
    },
  });

  return {
    repo: {
      name: 'holidayApi',
      full_name: 'atsoares/holidayApi',
      owner: { login: 'atsoares', html_url: 'https://github.com/atsoares' },
      html_url: 'https://github.com/atsoares/holidayApi',
      description: 'RestAPI consuming external API to retrieve common holidays',
      created_at: '2023-03-01T10:00:00Z',
      updated_at: '2023-03-10T10:00:00Z',
      pushed_at: '2023-03-10T10:00:00Z',
      language: 'Java',
      stargazers_count: 0,
      forks_count: 0,
      open_issues_count: 0,
      default_branch: 'main',
    },
    readmeExcerpt:
      'holidayApi TechInterview - RestAPI consuming external API to retrieve holidays happening in the same day in different countries.',
    readme:
      'holidayApi TechInterview - RestAPI consuming external API to retrieve holidays happening in the same day in different countries.',
    topLevelEntries: [
      { name: 'src', path: 'src', type: 'dir' },
      { name: 'pom.xml', path: 'pom.xml', type: 'file' },
      { name: 'Dockerfile', path: 'Dockerfile', type: 'file' },
      { name: 'docker-compose.yml', path: 'docker-compose.yml', type: 'file' },
    ],
    manifestSummary: {
      fileName: 'pom.xml',
      url: 'https://github.com/atsoares/holidayApi/blob/main/pom.xml',
      ecosystem: 'java',
      packageName: 'holidayApi',
      workspaces: [],
      dependencies: pomInfo.dependencies,
      scripts: ['mvn test', 'mvn package'],
    },
    stackInspection,
    languages: ['Java', 'Dockerfile'],
    pulls: [],
    issues: [],
    commits: [
      {
        sha: 'aaaa111',
        html_url: 'https://github.com/atsoares/holidayApi/commit/aaaa111',
        commit: { message: 'Add Docker compose and Swagger UI docs', author: { name: 'Alex', date: '2023-03-10T10:00:00Z' } },
        author: { login: 'atsoares', html_url: 'https://github.com/atsoares' },
      },
      {
        sha: 'bbbb222',
        html_url: 'https://github.com/atsoares/holidayApi/commit/bbbb222',
        commit: { message: 'Add HolidayControllerTest and HolidayClientTest', author: { name: 'Alex', date: '2023-03-08T10:00:00Z' } },
        author: { login: 'atsoares', html_url: 'https://github.com/atsoares' },
      },
      {
        sha: 'cccc333',
        html_url: 'https://github.com/atsoares/holidayApi/commit/cccc333',
        commit: { message: 'Implement RestTemplate client and date filtering', author: { name: 'Alex', date: '2023-03-05T10:00:00Z' } },
        author: { login: 'atsoares', html_url: 'https://github.com/atsoares' },
      },
      {
        sha: 'dddd444',
        html_url: 'https://github.com/atsoares/holidayApi/commit/dddd444',
        commit: { message: 'Initial Spring Boot 3 project setup', author: { name: 'Alex', date: '2023-03-01T10:00:00Z' } },
        author: { login: 'atsoares', html_url: 'https://github.com/atsoares' },
      },
    ],
    releases: [],
    contributors: [{ login: 'atsoares', html_url: 'https://github.com/atsoares', contributions: 21 }],
    limitations: [],
  };
}

describe('Universal Repository Archetype Classifier & Solo Service Deep-Dive', () => {
  it('parses pom.xml, detects Java 17 / Spring Boot, endpoints, and Senior-Engineer review findings', () => {
    const dataset = buildHolidayApiDataset();
    const stack = dataset.stackInspection!;

    expect(stack.runtimeVersion).toBe('Java 17');
    expect(stack.frameworks).toContain('Spring Boot 3.0.4');
    expect(stack.httpClients).toContain('Spring RestTemplate (blocking)');
    expect(stack.detectedEndpoints).toContain('GET /api/holiday');
    expect(stack.hasOpenApiDocs).toBe(true);

    const oppTitles = stack.findings.filter((f) => f.kind === 'opportunity').map((f) => f.titleEn);
    expect(oppTitles).toContain('No explicit HTTP client timeout detected');
    expect(oppTitles).toContain('No caching layer for external API responses');
    expect(oppTitles).toContain('Service-layer unit tests not found');
  });

  it('classifies solo Java API, passive fork, benchmark hub, and constrained system universally', () => {
    const solo = buildHolidayApiDataset();
    expect(classifyRepositoryArchetype(solo).id).toBe('solo_service');

    const passiveFork: RawGitHubDataset = {
      ...solo,
      repo: { ...solo.repo, fork: true, owner: { login: 'otheruser', html_url: 'https://github.com/otheruser' } },
    };
    expect(classifyRepositoryArchetype(passiveFork).id).toBe('passive_fork');

    const benchmarkHub: RawGitHubDataset = {
      ...solo,
      stackInspection: {
        ...solo.stackInspection!,
        treePaths: [
          'participantes/entry-a/docker-compose.yml',
          'participantes/entry-b/docker-compose.yml',
          'participantes/entry-c/docker-compose.yml',
          'participantes/entry-d/docker-compose.yml',
          'load-test/run-k6.js',
        ],
      },
    };
    expect(classifyRepositoryArchetype(benchmarkHub).id).toBe('benchmark_hub');

    const constrained: RawGitHubDataset = {
      ...solo,
      stackInspection: {
        ...solo.stackInspection!,
        docker: {
          ...solo.stackInspection!.docker,
          hasResourceLimits: true,
          composeServices: ['nginx', 'api1', 'api2', 'postgres'],
          hasReverseProxy: true,
        },
      },
    };
    expect(classifyRepositoryArchetype(constrained).id).toBe('constrained_system');
  });

  it('generates 4 rich discoveries for a 0-PR solo Java repository (instead of 1 empty chapter)', () => {
    const catalog = runEditorialDiscovery(buildHolidayApiDataset());
    expect(catalog.discoveries.length).toBeGreaterThanOrEqual(4);
    const titles = catalog.discoveries.map((d) => d.title);
    expect(titles.some((t) => t.includes('Layered Architecture, Stack & API Contract'))).toBe(true);
    expect(titles.some((t) => t.includes('Build Journey'))).toBe(true);
    expect(titles.some((t) => t.includes('Engineering Review: Strengths & Improvement Opportunities'))).toBe(true);
  });

  it('classifies PDF/eBook study repositories as curated_collection (Archetype #7) and builds a catalog chapter', () => {
    const base = buildHolidayApiDataset();
    const pdfDataset: RawGitHubDataset = {
      ...base,
      repo: {
        ...base.repo,
        name: 'tech-books-collection-',
        full_name: 'example/tech-books-collection-',
        language: null,
        description: 'Curated study books for backend and systems engineering',
      },
      topLevelEntries: [
        { name: 'README.md', path: 'README.md', type: 'file' },
        { name: 'Designing_Data_Intensive_Applications.pdf', path: 'Designing_Data_Intensive_Applications.pdf', type: 'file' },
        { name: 'Systems_Performance.pdf', path: 'Systems_Performance.pdf', type: 'file' },
        { name: 'Site_Reliability_Engineering.pdf', path: 'Site_Reliability_Engineering.pdf', type: 'file' },
      ],
      stackInspection: buildStackInspection({
        treePaths: [
          'README.md',
          'distributed/Designing_Data_Intensive_Applications.pdf',
          'performance/Systems_Performance.pdf',
          'sre/Site_Reliability_Engineering.pdf',
        ],
        readme: 'Collection of engineering study PDFs',
        manifestDependencies: [],
        dockerfileRaw: null,
        composeRaw: null,
        sourceSnippets: {},
      }),
    };

    const profile = classifyRepositoryArchetype(pdfDataset);
    expect(profile.id).toBe('curated_collection');

    const catalog = runEditorialDiscovery(pdfDataset);
    const catalogDiscovery = catalog.discoveries.find((d) =>
      d.title.includes('Curated Library & Reading Catalog')
    );
    expect(catalogDiscovery).toBeDefined();
    expect(translateEditorialStringToPtBr(catalogDiscovery!.title)).toContain(
      'Biblioteca Curada & Catálogo de Leitura'
    );
  });

  it('inspects Python CLI/Agent repos (reverse-api-engineer shape) with Playwright, Pydantic, and httpx signals', () => {
    const inspection = buildStackInspection({
      treePaths: [
        'pyproject.toml',
        'src/reverse_api/cli.py',
        'src/reverse_api/browser_capture.py',
        'src/reverse_api/har_parser.py',
        'src/reverse_api/client_generator.py',
        'tests/test_har_parser.py',
      ],
      readme: 'Reverse API Engineer — capture browser traffic and generate Python API clients.',
      manifestDependencies: ['playwright', 'pydantic', 'httpx', 'typer', 'rich'],
      dockerfileRaw: null,
      composeRaw: null,
      sourceSnippets: {
        'src/reverse_api/browser_capture.py': 'import httpx\nfrom playwright.sync_api import sync_playwright\n',
      },
    });

    expect(inspection.frameworks).toContain('Playwright');
    expect(inspection.frameworks).toContain('Pydantic');
    expect(inspection.frameworks).toContain('Typer CLI');
    expect(inspection.httpClients).toContain('httpx (Python)');
    expect(inspection.layers.controllers.length).toBeGreaterThanOrEqual(1);
    expect(inspection.layers.services.length).toBeGreaterThanOrEqual(2);
    expect(inspection.layers.clients.length).toBeGreaterThanOrEqual(1);
    expect(inspection.findings.some((f) => f.titleEn.includes('Pydantic'))).toBe(true);
    expect(inspection.findings.some((f) => f.titleEn.includes('traffic capture pipeline'))).toBe(true);
    expect(translateEditorialStringToPtBr('Documented purpose and problem space')).toBe(
      'Propósito documentado e espaço do problema'
    );
  });

  it('classifies AI Agent Harness (#8), Systems Engine (#9), and Skills Registry (#10) cleanly', () => {
    const base = buildHolidayApiDataset();

    const skillsRepo: RawGitHubDataset = {
      ...base,
      repo: { ...base.repo, name: 'agentic-awesome-skills', language: 'Python' },
      stackInspection: buildStackInspection({
        treePaths: [
          'skills/code-review/SKILL.md',
          'skills/db-migrations/SKILL.md',
          'skills/security-audit/SKILL.md',
          'skills/testing/SKILL.md',
        ],
        readme: 'Reusable AI agent skills catalog',
        manifestDependencies: [],
        dockerfileRaw: null,
        composeRaw: null,
        sourceSnippets: {},
      }),
    };
    expect(classifyRepositoryArchetype(skillsRepo).id).toBe('skills_or_plugin_registry');
    const skillsCatalog = runEditorialDiscovery(skillsRepo);
    expect(
      skillsCatalog.discoveries.some((d) => d.title.includes('Skills & Plugin Registry Architecture'))
    ).toBe(true);

    const agentRepo: RawGitHubDataset = {
      ...base,
      repo: {
        ...base.repo,
        name: 'NOCA',
        language: 'Python',
        description: 'Open computer-use coding agent harness and MCP runtime',
      },
      stackInspection: buildStackInspection({
        treePaths: ['src/agent/loop.py', 'src/tools/browser.py', 'src/mcp/server.py'],
        readme: 'Computer-use coding agent harness with MCP tool calling.',
        manifestDependencies: ['playwright', 'anthropic', 'pydantic'],
        dockerfileRaw: null,
        composeRaw: null,
        sourceSnippets: {},
      }),
    };
    expect(classifyRepositoryArchetype(agentRepo).id).toBe('ai_agent_harness');

    const systemsRepo: RawGitHubDataset = {
      ...base,
      repo: {
        ...base.repo,
        name: '3FS',
        language: 'C++',
        description: 'High-performance distributed file system for AI workloads',
      },
      stackInspection: buildStackInspection({
        treePaths: ['CMakeLists.txt', 'src/storage/chunk_engine.cpp', 'benchmarks/fio_bench.cpp'],
        readme: 'High-performance distributed filesystem in C++',
        manifestDependencies: [],
        dockerfileRaw: null,
        composeRaw: null,
        sourceSnippets: {},
      }),
    };
    expect(classifyRepositoryArchetype(systemsRepo).id).toBe('systems_engine');
  });

  it('supports hybrid ai_agent_harness + skills_or_plugin_registry, avoids Playwright false positives, and classifies starter_template and open_spec_or_theme', () => {
    const base = buildHolidayApiDataset();

    // 1. Code-dominated coding agent with embedded SKILL.md files -> Hybrid (ai_agent_harness + skills_or_plugin_registry)
    const hybridAgentPaths = [
      ...Array.from({ length: 24 }, (_, i) => `src/agent/module_${i}.ts`),
      'src/mcp/client.ts',
      '.agents/skills/review/SKILL.md',
      '.agents/skills/deploy/SKILL.md',
      '.agents/skills/testing/SKILL.md',
    ];
    const hybridAgent: RawGitHubDataset = {
      ...base,
      repo: {
        ...base.repo,
        name: 'open-coder',
        language: 'TypeScript',
        description: 'Autonomous coding agent runtime with MCP support',
      },
      stackInspection: buildStackInspection({
        treePaths: hybridAgentPaths,
        readme: 'Autonomous coding agent harness powered by MCP and Anthropic.',
        manifestDependencies: ['@anthropic-ai/sdk'],
        dockerfileRaw: null,
        composeRaw: null,
        sourceSnippets: {},
      }),
    };
    const hybridProfile = classifyRepositoryArchetype(hybridAgent);
    expect(hybridProfile.id).toBe('ai_agent_harness');
    expect(hybridProfile.secondaryLens?.id).toBe('skills_or_plugin_registry');
    const hybridCatalog = runEditorialDiscovery(hybridAgent);
    expect(
      hybridCatalog.discoveries.some((d) => d.title.includes('Skills & Plugin Registry Architecture'))
    ).toBe(true);

    // 2. Web upload SDK using Playwright for E2E tests must NOT trigger ai_agent_harness
    const uploadSdk: RawGitHubDataset = {
      ...base,
      repo: {
        ...base.repo,
        name: 'uploadthing',
        language: 'TypeScript',
        description: 'File uploads for modern TypeScript developers',
      },
      stackInspection: buildStackInspection({
        treePaths: ['packages/uploadthing/src/index.ts', 'tooling/eslint/index.js', 'tests/e2e.spec.ts'],
        readme: 'Type-safe file uploads for React and Next.js.',
        manifestDependencies: ['playwright', 'zod'],
        dockerfileRaw: null,
        composeRaw: null,
        sourceSnippets: {},
      }),
    };
    expect(classifyRepositoryArchetype(uploadSdk).id).not.toBe('ai_agent_harness');

    // 3. Starter / Scaffolding Template
    const starterRepo: RawGitHubDataset = {
      ...base,
      repo: {
        ...base.repo,
        name: 'create-t3-app',
        language: 'TypeScript',
        description: 'The best way to start a full-stack, typesafe Next.js app',
      },
      stackInspection: buildStackInspection({
        treePaths: ['cli/template/base/package.json', 'cli/src/index.ts', 'tsconfig.json'],
        readme: 'Interactive CLI to scaffold a full-stack TypeScript app.',
        manifestDependencies: ['zod'],
        dockerfileRaw: null,
        composeRaw: null,
        sourceSnippets: {},
      }),
    };
    expect(classifyRepositoryArchetype(starterRepo).id).toBe('starter_template');
    const starterCatalog = runEditorialDiscovery(starterRepo);
    expect(
      starterCatalog.discoveries.some((d) => d.title.includes('Scaffolding & Opinionated Defaults'))
    ).toBe(true);

    // 4. Open Specification / Theme / Design Tokens
    const specRepo: RawGitHubDataset = {
      ...base,
      readme: 'JSON Canvas open specification and schema for infinite canvas tools.',
      repo: {
        ...base.repo,
        name: 'jsoncanvas',
        language: 'Markdown',
        description: 'An open file format for infinite canvas data',
      },
      stackInspection: buildStackInspection({
        treePaths: ['spec/1.0.md', 'schema.json', 'README.md'],
        readme: 'JSON Canvas open specification and schema for infinite canvas tools.',
        manifestDependencies: [],
        dockerfileRaw: null,
        composeRaw: null,
        sourceSnippets: {},
      }),
    };
    expect(classifyRepositoryArchetype(specRepo).id).toBe('open_spec_or_theme');
    const specCatalog = runEditorialDiscovery(specRepo);
    expect(
      specCatalog.discoveries.some((d) => d.title.includes('Specification Contract & Design Tokens'))
    ).toBe(true);
  });

  it('cleanExcerpt snaps to complete sentences instead of chopping mid-word', () => {
    const text =
      'First complete sentence explaining the architecture clearly. Second sentence adds extra detail that would exceed the maximum length budget.';
    expect(cleanExcerpt(text, 90)).toBe(
      'First complete sentence explaining the architecture clearly.'
    );
  });
});
