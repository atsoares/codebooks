import { describe, expect, it } from 'vitest';
import { generateStoryBookFromLiveGitHub } from '../github/bookGenerator';
import type { RawGitHubDataset } from '../github/githubClient';
import { evaluateBookCohort, evaluateBookEditorialDidactics } from './editorialEval';
import { CURRENT_EDITORIAL_ENGINE_VERSION, selectNarrativeArc } from './narrativeArcs';

function buildFixtureDataset(params: {
  owner: string;
  repo: string;
  language: string;
  description: string;
  readme: string;
  dirs: string[];
  topics: string[];
}): RawGitHubDataset {
  return {
    repo: {
      name: params.repo,
      full_name: `${params.owner}/${params.repo}`,
      html_url: `https://github.com/${params.owner}/${params.repo}`,
      description: params.description,
      created_at: '2024-01-10T00:00:00Z',
      updated_at: '2026-03-10T00:00:00Z',
      pushed_at: '2026-03-10T00:00:00Z',
      language: params.language,
      stargazers_count: 1400,
      forks_count: 120,
      open_issues_count: 18,
      topics: params.topics,
      default_branch: 'main',
      private: false,
      owner: { login: params.owner, html_url: `https://github.com/${params.owner}` },
    },
    languages: [params.language],
    readme: params.readme,
    readmeExcerpt: params.readme,
    limitations: [],
    topLevelEntries: params.dirs.map((name) => ({ name, type: 'dir' as const, path: name })),
    commits: [
      {
        sha: 'abc1234',
        html_url: `https://github.com/${params.owner}/${params.repo}/commit/abc1234`,
        commit: {
          message: `feat(${params.dirs[0]}): introduce core ${params.repo} runtime boundary`,
          author: { name: params.owner, date: '2025-06-01T12:00:00Z' },
        },
        author: { login: params.owner, html_url: `https://github.com/${params.owner}` },
      },
    ],
    pulls: [
      {
        number: 42,
        title: `Refactor ${params.dirs[0]} architecture for lower latency`,
        body: `Separates ${params.dirs[0]} from ${params.dirs[1] ?? 'core'} to avoid coupling and improve predictability.`,
        state: 'closed',
        merged_at: '2025-11-12T10:00:00Z',
        created_at: '2025-11-01T10:00:00Z',
        updated_at: '2025-11-12T10:00:00Z',
        html_url: `https://github.com/${params.owner}/${params.repo}/pull/42`,
        user: { login: params.owner, html_url: `https://github.com/${params.owner}` },
      },
    ],
    issues: [],
    releases: [
      {
        id: 1,
        tag_name: 'v1.0.0',
        name: `${params.repo} 1.0`,
        body: `First stable release of ${params.repo} covering ${params.dirs.join(', ')}.`,
        created_at: '2026-01-15T00:00:00Z',
        published_at: '2026-01-15T00:00:00Z',
        html_url: `https://github.com/${params.owner}/${params.repo}/releases/tag/v1.0.0`,
      },
    ],
    contributors: [
      {
        login: params.owner,
        html_url: `https://github.com/${params.owner}`,
        contributions: 84,
      },
    ],
  };
}

describe('Editorial Engine v4 — 4 Narrative Arcs & Didactic Eval', () => {
  it('maps distinct repository archetypes to all 5 narrative arcs', () => {
    expect(selectNarrativeArc('collaborative_product').id).toBe('aosa_architecture');
    expect(selectNarrativeArc('ai_agent_harness').id).toBe('ddia_tradeoffs');
    expect(selectNarrativeArc('skills_or_plugin_registry').id).toBe('crafting_journey');
    expect(selectNarrativeArc('passive_fork').id).toBe('philosophy_design');
    expect(selectNarrativeArc('curated_collection').id).toBe('field_guide');
  });

  it('stamps engineVersion=4, injects Layer-1 accessible intuition, and achieves zero ANTI-01/03 flags across 4 distinct repos', () => {
    const datasets = [
      buildFixtureDataset({
        owner: 'acme',
        repo: 'edge-gateway',
        language: 'Go',
        description: 'High-throughput HTTP API gateway and reverse proxy.',
        readme: '# edge-gateway\nHTTP API router and rate-limiting proxy built in Go.',
        dirs: ['router', 'middleware', 'proxy'],
        topics: ['api', 'backend', 'http'],
      }),
      buildFixtureDataset({
        owner: 'acme',
        repo: 'agent-eval-harness',
        language: 'Python',
        description: 'LLM agent runtime, MCP tools, and guardrail evaluation harness.',
        readme: '# agent-eval-harness\nMCP agent runner with deterministic guardrails and evals.',
        dirs: ['agents', 'mcp', 'evals'],
        topics: ['ai', 'llm', 'mcp', 'agents'],
      }),
      buildFixtureDataset({
        owner: 'acme',
        repo: 'plugin-registry',
        language: 'TypeScript',
        description: 'Composable agent skills and plugin registry for coding workflows.',
        readme: '# plugin-registry\nModular skills and plugins registry.',
        dirs: ['skills', 'plugins', 'templates'],
        topics: ['plugins', 'skills', 'devtools'],
      }),
      buildFixtureDataset({
        owner: 'acme',
        repo: 'awesome-systems-books',
        language: 'Markdown',
        description: 'Curated reading list of distributed systems papers and engineering books.',
        readme: '# awesome-systems-books\nCurated reading list and study library.',
        dirs: ['books', 'papers', 'notes'],
        topics: ['awesome', 'books', 'resources'],
      }),
    ];

    const books = datasets.map((ds) => generateStoryBookFromLiveGitHub(ds));
    const evals = books.map((b) => evaluateBookEditorialDidactics(b, 'pt-BR'));
    const cohort = evaluateBookCohort(books, 'pt-BR');

    for (let i = 0; i < books.length; i++) {
      const book = books[i]!;
      const report = evals[i]!;
      expect(book.editorialEngine?.engineVersion).toBe(CURRENT_EDITORIAL_ENGINE_VERSION);
      expect(book.editorialEngine?.narrativeArc).toBeTruthy();
      expect(book.title.default).not.toMatch(/^The Story of /i);
      expect(report.antiPatternsTriggered.filter((a) => a.startsWith('ANTI-01'))).toHaveLength(0);
      expect(report.antiPatternsTriggered.filter((a) => a.startsWith('ANTI-03'))).toHaveLength(0);
    }

    expect(cohort.averageScore).toBeGreaterThanOrEqual(72);
  });

  it('generates a Field Guide book with README curated sections for awesome-obsidian without "The Story of"', () => {
    const obsidianDataset = buildFixtureDataset({
      owner: 'thebigby10',
      repo: 'awesome-obsidian',
      language: 'Markdown',
      description: 'Curated list of essential Obsidian plugins, themes, CSS snippets, and CLI workflows.',
      readme: [
        '# Awesome Obsidian',
        'A curated guide to Obsidian plugins, themes, CSS snippets, and developer vaults.',
        '## Essential Plugins',
        '- [Dataview](https://github.com/blacksmithgu/obsidian-dataview) - Query your vault like a database.',
        '- [Templater](https://github.com/SilentVoid13/Templater) - Programmable note templates.',
        '- [Excalidraw](https://github.com/zsviczian/obsidian-excalidraw-plugin) - Visual diagrams inside Obsidian.',
        '## Themes & CSS Snippets',
        '- [Minimal](https://github.com/kepano/obsidian-minimal) - Distraction-free theme by Steph Ango.',
        '- [Things](https://github.com/colineckert/obsidian-things) - Clean task-friendly styling.',
      ].join('\n'),
      dirs: ['snippets'],
      topics: ['obsidian', 'awesome', 'pkm'],
    });

    const book = generateStoryBookFromLiveGitHub(obsidianDataset);
    expect(book.title.default).toBe('Obsidian Field Guide');
    expect(book.title.translations?.['pt-BR']).toBe('Guia de Campo: Obsidian');
    expect(book.editorialEngine?.narrativeArc).toBe('field_guide');
    const allChapterTitles = book.editions.developer.chapters.map((c) => c.title.default).join(' | ');
    expect(allChapterTitles).toMatch(/Essential Plugins|Themes & CSS Snippets/i);
  });
});
