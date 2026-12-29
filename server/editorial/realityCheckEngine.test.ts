import { describe, expect, it } from 'vitest';
import { resolveLocalizedText } from '../../src/types/storybook';
import { generateStoryBookFromLiveGitHub } from '../github/bookGenerator';
import type { RawGitHubDataset } from '../github/githubClient';
import { buildRealityCheckProfile } from './realityCheckEngine';

function makeBaseDataset(overrides: Partial<RawGitHubDataset> = {}): RawGitHubDataset {
  return {
    repo: {
      name: 'sample-repo',
      full_name: 'acme/sample-repo',
      owner: { login: 'acme', html_url: 'https://github.com/acme' },
      html_url: 'https://github.com/acme/sample-repo',
      description: 'Sample repository.',
      created_at: '2025-01-01T00:00:00Z',
      updated_at: '2026-12-28T00:00:00Z',
      pushed_at: '2026-12-28T00:00:00Z',
      language: 'TypeScript',
      topics: [],
      stargazers_count: 10,
      forks_count: 1,
      open_issues_count: 0,
      default_branch: 'main',
    },
    readmeExcerpt: 'Sample repository README.',
    topLevelEntries: [],
    docsEntries: [],
    languages: ['TypeScript'],
    pulls: [],
    issues: [],
    commits: [],
    releases: [],
    contributors: [],
    limitations: ['No formal releases published.'],
    ...overrides,
  };
}

describe('P1 — Deterministic Reality Check & 3 Reading Depths Metadata', () => {
  it('classifies a developer library (Express-like) honestly with zero mandatory paid APIs', () => {
    const dataset = makeBaseDataset({
      repo: {
        ...makeBaseDataset().repo,
        name: 'express',
        full_name: 'expressjs/express',
        description: 'Fast, unopinionated, minimalist web framework for node.',
        language: 'JavaScript',
        topics: ['nodejs', 'framework', 'http'],
      },
      topLevelEntries: [
        { name: 'lib', path: 'lib', type: 'dir' },
        { name: 'test', path: 'test', type: 'dir' },
      ],
      manifestSummary: {
        fileName: 'package.json',
        url: 'https://github.com/expressjs/express/blob/main/package.json',
        ecosystem: 'node',
        packageName: 'express',
        workspaces: [],
        dependencies: ['accepts', 'router', 'body-parser'],
        scripts: ['test'],
      },
      releases: [
        {
          id: 1,
          tag_name: 'v5.2.1',
          name: '5.2.1',
          published_at: '2026-01-01T00:00:00Z',
          created_at: '2026-01-01T00:00:00Z',
          html_url: 'https://github.com/expressjs/express/releases/tag/v5.2.1',
          body: 'Release notes',
        },
      ],
    });

    const profile = buildRealityCheckProfile(dataset);
    expect(profile.readinessKind).toBe('developer_library');
    expect(profile.externalRequirements).toEqual([]);
    expect(resolveLocalizedText(profile.costSignals[0], 'en')).toContain('zero direct API cost');
    expect(resolveLocalizedText(profile.readinessExplanation, 'pt-BR')).toContain('biblioteca');
  });

  it('classifies a full web application (UI + server) as ready_application', () => {
    const dataset = makeBaseDataset({
      repo: {
        ...makeBaseDataset().repo,
        name: 'codebooks',
        full_name: 'atsoares/codebooks',
        description: 'Transform GitHub repositories into interactive editorial books.',
      },
      manifestSummary: {
        fileName: 'package.json',
        url: 'https://github.com/atsoares/codebooks/blob/main/package.json',
        ecosystem: 'node',
        packageName: 'codebooks',
        workspaces: [],
        dependencies: ['react', 'hono'],
        scripts: ['dev', 'build', 'test'],
      },
      stackInspection: {
        treePaths: ['index.html', 'Dockerfile', 'src/App.tsx', 'server/index.ts'],
        sampledSources: {
          'server/index.ts': "app.get('/api/books', () => 'ok');",
        },
      } as unknown as RawGitHubDataset['stackInspection'],
    });

    const profile = buildRealityCheckProfile(dataset);
    expect(profile.readinessKind).toBe('ready_application');
  });

  it('flags experimental script, external paid APIs, non-automated steps, and medical/automation cautions on TikTok medical bot', () => {
    const dataset = makeBaseDataset({
      repo: {
        ...makeBaseDataset().repo,
        name: 'tiktok-medical-video-bot',
        full_name: 'demo/tiktok-medical-video-bot',
        description: 'Automated TikTok health and medical video generator using AI voice and auto-post.',
        language: 'Python',
        topics: ['tiktok', 'automation', 'health', 'medical'],
      },
      readmeExcerpt:
        'Configure OPENAI_API_KEY, ELEVENLABS_API_KEY and TIKTOK_ACCESS_TOKEN in .env to auto-post medical tips to TikTok.',
      stackInspection: {
        treePaths: ['run_bot.py', 'requirements.txt'],
        sampledSources: {
          'run_bot.py':
            'import os\nkey = os.environ["OPENAI_API_KEY"]\nvoice = os.environ["ELEVENLABS_API_KEY"]\ntiktok = os.environ["TIKTOK_ACCESS_TOKEN"]\n',
        },
      } as unknown as RawGitHubDataset['stackInspection'],
    });

    const profile = buildRealityCheckProfile(dataset);
    expect(profile.readinessKind).toBe('experimental_script');
    expect(profile.externalRequirements.some((r) => r.name.includes('OpenAI'))).toBe(true);
    expect(profile.externalRequirements.some((r) => r.name.includes('TikTok'))).toBe(true);
    expect(profile.externalRequirements.some((r) => r.kind === 'paid_service')).toBe(true);
    expect(resolveLocalizedText(profile.costSignals[0], 'en')).toContain('Usage-based external service costs');
    expect(profile.limitationsAndNotAutomated.length).toBeGreaterThanOrEqual(2);

    const domains = profile.risksAndDomainCautions.map((c) => c.domain);
    expect(domains).toContain('automation');
    expect(domains).toContain('health_medical');

    const medCautionPt = profile.risksAndDomainCautions.find((c) => c.domain === 'health_medical');
    expect(resolveLocalizedText(medCautionPt?.message, 'pt-BR')).toContain('evidência científica');
  });

  it('attaches realityCheck and chapter quickTakeaway/estimatedMinutes in generateStoryBookFromLiveGitHub', () => {
    const dataset = makeBaseDataset({
      repo: {
        ...makeBaseDataset().repo,
        name: 'demo-kit',
        full_name: 'acme/demo-kit',
        description: 'A compact developer toolkit.',
      },
      topLevelEntries: [{ name: 'src', path: 'src', type: 'dir' }],
      commits: [
        {
          sha: '1111111',
          html_url: 'https://github.com/acme/demo-kit/commit/1111111',
          commit: { message: 'Initial commit', author: { date: '2026-01-10T00:00:00Z' } },
          author: { login: 'dev', html_url: 'https://github.com/dev' },
        },
      ],
    });

    const book = generateStoryBookFromLiveGitHub(dataset);
    expect(book.realityCheck).toBeDefined();
    expect(book.editions.developer.chapters.length).toBeGreaterThanOrEqual(1);
    const ch01 = book.editions.developer.chapters[0]!;
    expect(ch01.quickTakeaway).toBeDefined();
    expect(ch01.guidedSummary).toBeDefined();
    expect(ch01.estimatedMinutes?.quick).toBe(1);
  });

  it('classifies a backend-only REST service (Spring Boot + Dockerfile) as ready_application', () => {
    const dataset = makeBaseDataset({
      repo: {
        ...makeBaseDataset().repo,
        name: 'holidayApi',
        full_name: 'atsoares/holidayApi',
        description: 'Spring Boot REST API for querying public holidays.',
        language: 'Java',
      },
      manifestSummary: {
        fileName: 'pom.xml',
        url: 'https://github.com/atsoares/holidayApi/blob/main/pom.xml',
        ecosystem: 'java',
        packageName: 'holiday-api',
        workspaces: [],
        dependencies: ['spring-boot-starter-web'],
        scripts: [],
      },
      stackInspection: {
        treePaths: ['Dockerfile', 'pom.xml', 'src/main/java/HolidayController.java'],
        sampledSources: {
          'src/main/java/HolidayController.java':
            '@RestController\n@RequestMapping("/api/holidays")\npublic class HolidayController {\n  @GetMapping("/{country}")\n  public List<String> getHolidays() { return List.of(); }\n}\n',
        },
      } as unknown as RawGitHubDataset['stackInspection'],
    });

    const profile = buildRealityCheckProfile(dataset);
    expect(profile.readinessKind).toBe('ready_application');
    expect(resolveLocalizedText(profile.readinessExplanation, 'pt-BR')).toContain('backend executável');
  });

  it('marks optional LLM/DB/OAuth signals accurately when the core runs deterministically without keys', () => {
    const dataset = makeBaseDataset({
      repo: {
        ...makeBaseDataset().repo,
        name: 'codebooks',
        full_name: 'atsoares/codebooks',
        description: '100% deterministic editorial core with optional LLM Narrative Edition and RAM-only OAuth for private repos.',
      },
      readmeExcerpt:
        'Works without requiring external LLM API keys. Optional Gemini API key enables Narrative Edition. In-memory fallback works without Postgres database. Optional OAuth enables private repos.',
      manifestSummary: {
        fileName: 'package.json',
        url: 'https://github.com/atsoares/codebooks/blob/main/package.json',
        ecosystem: 'node',
        packageName: 'codebooks',
        workspaces: [],
        dependencies: ['react', 'hono', 'pg'],
        scripts: ['dev', 'build', 'test'],
      },
      stackInspection: {
        treePaths: ['index.html', 'src/App.tsx', 'server/index.ts', 'server/editorial/llmEditorialWriter.ts'],
        sampledSources: {
          'server/index.ts': 'const cid = process.env.GITHUB_CLIENT_ID;',
          'server/editorial/llmEditorialWriter.ts': 'const k = process.env.GEMINI_API_KEY;',
        },
      } as unknown as RawGitHubDataset['stackInspection'],
    });

    const profile = buildRealityCheckProfile(dataset);
    expect(profile.externalRequirements.length).toBeGreaterThanOrEqual(3);
    expect(profile.externalRequirements.every((r) => r.optional === true)).toBe(true);
    expect(resolveLocalizedText(profile.costSignals[0], 'pt-BR')).toContain('custo zero de API');
    expect(resolveLocalizedText(profile.limitationsAndNotAutomated[0], 'pt-BR')).toContain('Integrações opcionais');
  });
});
