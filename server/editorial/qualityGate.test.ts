import { describe, expect, it } from 'vitest';
import type { EditorialDiscoveryCatalog } from '../../src/types/editorial';
import { generateStoryBookFromLiveGitHub } from '../github/bookGenerator';
import { parseManifestContent, type RawGitHubDataset } from '../github/githubClient';
import { composePerspectiveEdition } from './bookComposer';
import { runEditorialDiscovery } from './discoveryEngine';
import { buildEditorialBookPlan } from './planningEngine';
import { evaluateBookQuality } from './qualityGate';

describe('Increment 1 & 2 — Manifest Ingestion, Orientation, Reference Index & Quality Gate', () => {
  it('deterministically parses package.json, Cargo.toml, go.mod, and pyproject.toml manifests', () => {
    const pkg = parseManifestContent(
      'package.json',
      JSON.stringify({
        name: 'react',
        workspaces: ['packages/*'],
        dependencies: { scheduler: '^0.23.0' },
        devDependencies: { typescript: '^5.6.0', vitest: '^3.0.0' },
        scripts: { build: 'node build.js', test: 'jest' },
      }),
      'https://github.com/facebook/react/blob/main/package.json'
    );
    expect(pkg?.ecosystem).toBe('node');
    expect(pkg?.workspaces).toEqual(['packages/*']);
    expect(pkg?.dependencies).toContain('scheduler');
    expect(pkg?.scripts).toEqual(['build', 'test']);

    const cargo = parseManifestContent(
      'Cargo.toml',
      '[workspace]\nmembers = ["crates/core", "crates/cli"]\n[dependencies]\ntokio = "1"\nserde = "1"\n',
      'https://github.com/example/rust-app/blob/main/Cargo.toml'
    );
    expect(cargo?.ecosystem).toBe('rust');
    expect(cargo?.workspaces).toEqual(['crates/core', 'crates/cli']);
    expect(cargo?.dependencies).toEqual(['tokio', 'serde']);

    const gomod = parseManifestContent(
      'go.mod',
      'module github.com/example/svc\n\nrequire (\n\tgithub.com/gin-gonic/gin v1.10.0\n)\n',
      'https://github.com/example/svc/blob/main/go.mod'
    );
    expect(gomod?.ecosystem).toBe('go');
    expect(gomod?.packageName).toBe('github.com/example/svc');
    expect(gomod?.dependencies).toContain('github.com/gin-gonic/gin');
  });

  it('generates architecture discovery, Reader Orientation, Reference Index, and passing Quality Gate', () => {
    const dataset: RawGitHubDataset = {
      repo: {
        name: 'react',
        full_name: 'facebook/react',
        owner: { login: 'facebook', html_url: 'https://github.com/facebook' },
        html_url: 'https://github.com/facebook/react',
        description: 'The library for web and native user interfaces.',
        created_at: '2013-05-24T00:00:00Z',
        updated_at: '2026-12-16T00:00:00Z',
        pushed_at: '2026-12-16T00:00:00Z',
        language: 'JavaScript',
        topics: ['react', 'ui'],
        stargazers_count: 230000,
        forks_count: 47000,
        open_issues_count: 900,
        default_branch: 'main',
      },
      readmeExcerpt:
        'React is a JavaScript library for building user interfaces with declarative components and concurrent rendering.',
      topLevelEntries: [
        { name: 'packages', path: 'packages', type: 'dir' },
        { name: 'compiler', path: 'compiler', type: 'dir' },
        { name: 'scripts', path: 'scripts', type: 'dir' },
      ],
      docsEntries: [
        { name: 'architecture.md', path: 'docs/architecture.md', type: 'file' },
        { name: 'reconciler.md', path: 'docs/reconciler.md', type: 'file' },
      ],
      manifestSummary: {
        fileName: 'package.json',
        url: 'https://github.com/facebook/react/blob/main/package.json',
        ecosystem: 'node',
        packageName: 'react',
        workspaces: ['packages/*'],
        dependencies: ['scheduler', 'shared'],
        scripts: ['build', 'test'],
      },
      architectureDoc: {
        path: 'CONTRIBUTING.md',
        url: 'https://github.com/facebook/react/blob/main/CONTRIBUTING.md',
        excerpt: 'React separates core reconciler, scheduler, and renderer packages across workspaces.',
      },
      latestEvidenceDate: '2026-12-16',
      languages: ['JavaScript', 'TypeScript'],
      pulls: [
        {
          number: 29001,
          title: 'Refine fiber scheduler transition batching in reconciler',
          state: 'closed',
          merged_at: '2025-11-10T00:00:00Z',
          created_at: '2025-10-01T00:00:00Z',
          updated_at: '2025-11-10T00:00:00Z',
          html_url: 'https://github.com/facebook/react/pull/29001',
          body: 'Improves concurrent transition scheduling.',
          user: { login: 'acdlite', html_url: 'https://github.com/acdlite' },
        },
      ],
      issues: [
        {
          number: 28001,
          title: 'Hydration and Suspense boundary behavior during server rendering',
          state: 'open',
          created_at: '2024-08-01T00:00:00Z',
          updated_at: '2026-11-15T00:00:00Z',
          html_url: 'https://github.com/facebook/react/issues/28001',
          body: 'Investigating SSR hydration mismatch recovery.',
          comments: 84,
          user: { login: 'gaearon', html_url: 'https://github.com/gaearon' },
        },
      ],
      commits: [
        {
          sha: 'abc123',
          html_url: 'https://github.com/facebook/react/commit/abc123',
          commit: { message: 'Stabilize compiler hydration pass', author: { date: '2026-12-16T00:00:00Z' } },
          author: { login: 'sebmarkbage', html_url: 'https://github.com/sebmarkbage' },
        },
      ],
      releases: [
        {
          id: 1,
          tag_name: 'v19.0.0',
          name: 'React 19',
          published_at: '2024-12-05T00:00:00Z',
          created_at: '2024-12-05T00:00:00Z',
          html_url: 'https://github.com/facebook/react/releases/tag/v19.0.0',
          body: 'Actions, Server Components stabilization, and improved hydration diagnostics.',
        },
      ],
      contributors: [
        { login: 'gaearon', html_url: 'https://github.com/gaearon', contributions: 3200 },
        { login: 'sebmarkbage', html_url: 'https://github.com/sebmarkbage', contributions: 2900 },
        { login: 'acdlite', html_url: 'https://github.com/acdlite', contributions: 2600 },
      ],
      limitations: [
        'GitHub Discussions require authenticated GraphQL access.',
      ],
    };

    const catalog = runEditorialDiscovery(dataset);
    expect(catalog.understanding.researchCoverage?.latestEvidenceDate).toBe('2026-12-16');
    expect(catalog.discoveries.some((d) => d.title.includes('Subsystem Architecture & Dependency Map'))).toBe(true);

    const book = generateStoryBookFromLiveGitHub(dataset);
    expect(book.latestEvidenceDate).toBe('2026-12-16');
    expect(book.qualityReport?.passed).toBe(true);
    expect(book.qualityReport?.score).toBe(100);

    const devPages = book.editions.developer.pages;
    expect(devPages.some((p) => p.layout === 'reader-orientation')).toBe(true);
    expect(devPages.some((p) => p.layout === 'reference-index')).toBe(true);

    // Quality Gate catches generic metadata filler if injected
    const pollutedEdition = {
      ...book.editions.developer,
      pages: [
        ...devPages.slice(0, 1),
        {
          ...devPages[0],
          id: 'p-filler',
          lead: { default: 'The repository has attracted significant community interest.' },
        },
        ...devPages.slice(1),
      ],
    };
    const failedReport = evaluateBookQuality(pollutedEdition, catalog);
    expect(failedReport.passed).toBe(false);
    expect(failedReport.checks.find((c) => c.dimension === 'editorial')?.passed).toBe(false);
  });

  it('Phase A regression: blocks body-text false positives, deduplicates overlapping chapters, and flags temporal bias', () => {
    const fizzyLikeDataset: RawGitHubDataset = {
      repo: {
        name: 'fizzy',
        full_name: 'basecamp/fizzy',
        owner: { login: 'basecamp', html_url: 'https://github.com/basecamp' },
        html_url: 'https://github.com/basecamp/fizzy',
        description: 'Kanban as it should be.',
        created_at: '2024-06-21T00:00:00Z',
        updated_at: '2026-12-17T00:00:00Z',
        pushed_at: '2026-12-17T00:00:00Z',
        language: 'Ruby',
        topics: ['rails', 'kanban'],
        stargazers_count: 5000,
        forks_count: 400,
        open_issues_count: 85,
        default_branch: 'main',
      },
      readmeExcerpt: 'This is the source code of Fizzy, the Kanban tracking tool for issues and ideas by 37signals.',
      topLevelEntries: [
        { name: 'app', path: 'app', type: 'dir' },
        { name: 'db', path: 'db', type: 'dir' },
      ],
      languages: ['Ruby', 'HTML', 'CSS'],
      pulls: [
        {
          number: 3212,
          title: 'Design the OAuth consent screen and Connected apps (Decision 8)',
          state: 'closed',
          merged_at: '2026-10-27T00:00:00Z',
          created_at: '2026-10-20T00:00:00Z',
          updated_at: '2026-10-27T00:00:00Z',
          html_url: 'https://github.com/basecamp/fizzy/pull/3212',
          body: 'Updated UI copy from memory during design review.',
          user: { login: 'designer', html_url: 'https://github.com/designer' },
        },
        {
          number: 3214,
          title: 'OAuth: delegation exchange for the hosted MCP server (RFC 8693)',
          state: 'closed',
          merged_at: '2026-10-27T00:00:00Z',
          created_at: '2026-10-20T00:00:00Z',
          updated_at: '2026-10-27T00:00:00Z',
          html_url: 'https://github.com/basecamp/fizzy/pull/3214',
          body: 'Implements RFC 8693 token exchange with secure auth protocol.',
          user: { login: 'dev1', html_url: 'https://github.com/dev1' },
        },
        {
          number: 3205,
          title: 'Issue personal access tokens from a first-party client, and backfill existing ones',
          state: 'closed',
          merged_at: '2026-10-27T00:00:00Z',
          created_at: '2026-10-17T00:00:00Z',
          updated_at: '2026-10-27T00:00:00Z',
          html_url: 'https://github.com/basecamp/fizzy/pull/3205',
          body: 'Safe concurrent backfill avoiding race conditions in memory.',
          user: { login: 'dev2', html_url: 'https://github.com/dev2' },
        },
      ],
      issues: [],
      commits: [],
      releases: [],
      contributors: [
        { login: 'dev1', html_url: 'https://github.com/dev1', contributions: 200 },
        { login: 'dev2', html_url: 'https://github.com/dev2', contributions: 150 },
      ],
      limitations: ['Public REST sample only.'],
    };

    const catalog = runEditorialDiscovery(fizzyLikeDataset);
    // Must NOT fabricate a Performance, Memory & Concurrency discovery from body-only words!
    expect(
      catalog.discoveries.some((d) => d.title.includes('Performance, Memory & Concurrency'))
    ).toBe(false);
    // researchPriorities must have zero duplicate strings
    expect(new Set(catalog.researchPriorities).size).toBe(catalog.researchPriorities.length);

    const book = generateStoryBookFromLiveGitHub(fizzyLikeDataset);
    // Overlapping PR chapters must be deduplicated cleanly so Quality Gate editorial check passes
    expect(
      book.qualityReport?.checks.find((c) => c.dimension === 'editorial')?.passed
    ).toBe(true);
  });

  it('Phase B: parses Gemfile, filters bot/SHA-deploy releases, and discovers longitudinal domain shifts', () => {
    const gemfile = parseManifestContent(
      'Gemfile',
      'source "https://rubygems.org"\ngem "rails", "~> 8.0"\ngem "turbo-rails"\ngem "solid_queue"\ngem "sqlite3"\n',
      'https://github.com/basecamp/fizzy/blob/main/Gemfile'
    );
    expect(gemfile?.ecosystem).toBe('ruby');
    expect(gemfile?.dependencies).toEqual(['rails', 'turbo-rails', 'solid_queue', 'sqlite3']);

    const longitudinalDataset: RawGitHubDataset = {
      repo: {
        name: 'fizzy',
        full_name: 'basecamp/fizzy',
        owner: { login: 'basecamp', html_url: 'https://github.com/basecamp' },
        html_url: 'https://github.com/basecamp/fizzy',
        description: 'Kanban as it should be.',
        created_at: '2024-06-21T00:00:00Z',
        updated_at: '2026-12-17T00:00:00Z',
        pushed_at: '2026-12-17T00:00:00Z',
        language: 'Ruby',
        topics: ['rails', 'kanban'],
        stargazers_count: 5000,
        forks_count: 400,
        open_issues_count: 85,
        default_branch: 'main',
      },
      readmeExcerpt: 'This is the source code of Fizzy, the Kanban tracking tool for issues and ideas by 37signals.',
      topLevelEntries: [
        { name: 'app', path: 'app', type: 'dir' },
        { name: 'Gemfile', path: 'Gemfile', type: 'file' },
      ],
      manifestSummary: gemfile,
      languages: ['Ruby', 'HTML', 'CSS'],
      pulls: [],
      issues: [],
      commits: [],
      historicalCommits: [
        {
          sha: '111aaaa',
          html_url: 'https://github.com/basecamp/fizzy/commit/111aaaa',
          commit: { message: "Let's try bubbles for grouping ideas on the board", author: { date: '2024-09-12T00:00:00Z' } },
          author: { login: 'jorgemanrubia', html_url: 'https://github.com/jorgemanrubia' },
        },
        {
          sha: '222bbbb',
          html_url: 'https://github.com/basecamp/fizzy/commit/222bbbb',
          commit: { message: 'Rename bubbles => cards across models and views', author: { date: '2025-05-18T00:00:00Z' } },
          author: { login: 'jorgemanrubia', html_url: 'https://github.com/jorgemanrubia' },
        },
        {
          sha: '333cccc',
          html_url: 'https://github.com/basecamp/fizzy/commit/333cccc',
          commit: { message: 'Refine card spacing, light mode contrast, and mobile columns', author: { date: '2026-01-12T00:00:00Z' } },
          author: { login: 'designer', html_url: 'https://github.com/designer' },
        },
      ],
      renameCommits: [
        {
          sha: '222bbbb',
          html_url: 'https://github.com/basecamp/fizzy/commit/222bbbb',
          commit: { message: 'Rename bubbles => cards', author: { date: '2025-05-18T00:00:00Z' } },
          author: { login: 'jorgemanrubia', html_url: 'https://github.com/jorgemanrubia' },
        },
        {
          sha: '222bbbc',
          html_url: 'https://github.com/basecamp/fizzy/commit/222bbbc',
          commit: { message: 'Rename buckets to boards', author: { date: '2025-03-10T00:00:00Z' } },
          author: { login: 'jorgemanrubia', html_url: 'https://github.com/jorgemanrubia' },
        },
      ],
      deletionCommits: [
        {
          sha: '760cbb6',
          html_url: 'https://github.com/basecamp/fizzy/commit/760cbb6',
          commit: { message: 'Remove boosts across boards and cards', author: { date: '2025-04-15T00:00:00Z' } },
          author: { login: 'dhh', html_url: 'https://github.com/dhh' },
        },
        {
          sha: '999dddd',
          html_url: 'https://github.com/basecamp/fizzy/commit/999dddd',
          commit: { message: 'Remove Fizzy Ask assistant from app', author: { date: '2025-10-08T00:00:00Z' } },
          author: { login: 'dhh', html_url: 'https://github.com/dhh' },
        },
      ],
      releases: [
        {
          id: 1,
          tag_name: 'fizzy@b48257f',
          name: 'fizzy@b48257f',
          published_at: '2026-12-14T00:00:00Z',
          created_at: '2026-12-14T00:00:00Z',
          html_url: 'https://github.com/basecamp/fizzy/releases/tag/fizzy@b48257f',
          body: "What's Changed: Bump the github-actions group with 2 updates by @dependabot[bot]",
        },
        {
          id: 2,
          tag_name: 'fizzy@b46f0fc',
          name: 'fizzy@b46f0fc',
          published_at: '2026-12-04T00:00:00Z',
          created_at: '2026-12-04T00:00:00Z',
          html_url: 'https://github.com/basecamp/fizzy/releases/tag/fizzy@b46f0fc',
          body: "What's Changed: Bump the github-actions group by @dependabot[bot]",
        },
      ],
      contributors: [{ login: 'jorgemanrubia', html_url: 'https://github.com/jorgemanrubia', contributions: 900 }],
      limitations: ['Stratified REST sample only.'],
    };

    const catalog = runEditorialDiscovery(longitudinalDataset);
    // Bot-only SHA-deploy releases must NOT become a Release Milestones chapter
    expect(catalog.discoveries.some((d) => d.title.includes('Release Milestones'))).toBe(false);
    // Longitudinal, Domain Rename (T02/T22), and Deliberate Deletion (T03/T21) discoveries must all be detected
    expect(
      catalog.discoveries.some((d) => d.title.includes('Evolved (2024–2026)'))
    ).toBe(true);
    expect(
      catalog.discoveries.some((d) => d.title.includes('Domain & Concept Renames'))
    ).toBe(true);
    expect(
      catalog.discoveries.some((d) => d.title.includes('Deletion as a Feature'))
    ).toBe(true);

    // Reference Index must preserve kind: 'commit' for commit evidence
    const book = generateStoryBookFromLiveGitHub(longitudinalDataset);
    const refPage = book.editions.developer.pages.find((p) => p.layout === 'reference-index');
    expect(refPage?.referenceIndex?.some((r) => r.kind === 'commit')).toBe(true);
  });

  it('P1 & Multi-Repo Fixes: parses Cargo [workspace.dependencies], filters camelCase symbol renames, maps contributor domains, and surfaces anchor quotes & proposals', () => {
    const cargoWorkspace = parseManifestContent(
      'Cargo.toml',
      '[workspace]\nmembers = ["cli", "runtime", "ext/http"]\n\n[workspace.dependencies]\ntokio = "1.40"\ndeno_core = "0.310"\nserde = "1.0"\n',
      'https://github.com/denoland/deno/blob/main/Cargo.toml'
    );
    expect(cargoWorkspace?.ecosystem).toBe('rust');
    expect(cargoWorkspace?.workspaces).toEqual(['cli', 'runtime', 'ext/http']);
    expect(cargoWorkspace?.dependencies).toEqual(['tokio', 'deno_core', 'serde']);

    const p1Dataset: RawGitHubDataset = {
      repo: {
        name: 'deno-like',
        full_name: 'org/deno-like',
        owner: { login: 'org', html_url: 'https://github.com/org' },
        html_url: 'https://github.com/org/deno-like',
        description: 'A modern runtime for JavaScript and TypeScript.',
        created_at: '2018-05-15T00:00:00Z',
        updated_at: '2026-06-01T00:00:00Z',
        pushed_at: '2026-06-01T00:00:00Z',
        language: 'Rust',
        topics: ['rust', 'runtime'],
        stargazers_count: 95000,
        forks_count: 5000,
        open_issues_count: 200,
        default_branch: 'main',
      },
      readmeExcerpt: 'A secure runtime for JavaScript and TypeScript built on V8 and Rust.',
      topLevelEntries: [
        { name: 'cli', path: 'cli', type: 'dir' },
        { name: 'runtime', path: 'runtime', type: 'dir' },
        { name: 'rfcs', path: 'rfcs', type: 'dir' },
        { name: 'Cargo.toml', path: 'Cargo.toml', type: 'file' },
      ],
      proposalEntries: [
        { name: '0001-permissions.md', path: 'rfcs/0001-permissions.md', type: 'file' },
        { name: '0002-node-compat.md', path: 'rfcs/0002-node-compat.md', type: 'file' },
      ],
      manifestSummary: cargoWorkspace,
      languages: ['Rust', 'TypeScript'],
      pulls: [
        {
          number: 101,
          title: 'runtime: optimize async worker scheduler and cache',
          state: 'closed',
          merged_at: '2022-03-10T00:00:00Z',
          created_at: '2022-03-01T00:00:00Z',
          updated_at: '2026-01-01T00:00:00Z',
          html_url: 'https://github.com/org/deno-like/pull/101',
          body: null,
          user: { login: 'ry', html_url: 'https://github.com/ry' },
        },
        {
          number: 102,
          title: 'core: refactor runtime engine memory layout',
          state: 'closed',
          merged_at: '2023-07-15T00:00:00Z',
          created_at: '2023-07-01T00:00:00Z',
          updated_at: '2026-01-01T00:00:00Z',
          html_url: 'https://github.com/org/deno-like/pull/102',
          body: null,
          user: { login: 'ry', html_url: 'https://github.com/ry' },
        },
        {
          number: 103,
          title: 'security: enforce TLS permission flags on HTTP client',
          state: 'closed',
          merged_at: '2024-04-20T00:00:00Z',
          created_at: '2024-04-10T00:00:00Z',
          updated_at: '2026-01-01T00:00:00Z',
          html_url: 'https://github.com/org/deno-like/pull/103',
          body: null,
          user: { login: 'alice', html_url: 'https://github.com/alice' },
        },
        {
          number: 104,
          title: 'auth: harden OAuth token permission checks',
          state: 'closed',
          merged_at: '2024-09-10T00:00:00Z',
          created_at: '2024-09-01T00:00:00Z',
          updated_at: '2026-01-01T00:00:00Z',
          html_url: 'https://github.com/org/deno-like/pull/104',
          body: null,
          user: { login: 'alice', html_url: 'https://github.com/alice' },
        },
      ],
      issues: [
        {
          number: 55,
          title: 'RFC: Permission prompt ergonomics for production workloads',
          state: 'closed',
          comments: 42,
          created_at: '2021-06-01T00:00:00Z',
          updated_at: '2021-08-01T00:00:00Z',
          html_url: 'https://github.com/org/deno-like/issues/55',
          body: null,
          user: { login: 'alice', html_url: 'https://github.com/alice' },
        },
      ],
      anchorDiscussions: [
        {
          parentNumber: 55,
          parentType: 'issue',
          parentTitle: 'RFC: Permission prompt ergonomics for production workloads',
          parentUrl: 'https://github.com/org/deno-like/issues/55',
          author: 'ry',
          body: 'We chose explicit opt-in flags because silent ambient authority caused the exact security issues we wanted to avoid.',
          date: '2021-06-03T12:00:00Z',
          commentUrl: 'https://github.com/org/deno-like/issues/55#issuecomment-1',
        },
      ],
      commits: [],
      renameCommits: [
        {
          sha: 'aaa1111',
          html_url: 'https://github.com/org/deno-like/commit/aaa1111',
          commit: { message: 'Rename sendMsgFromObject to sendMsg', author: { date: '2020-01-01T00:00:00Z' } },
          author: { login: 'ry', html_url: 'https://github.com/ry' },
        },
        {
          sha: 'bbb2222',
          html_url: 'https://github.com/org/deno-like/commit/bbb2222',
          commit: { message: 'Rename foo_bar to baz_qux', author: { date: '2020-02-01T00:00:00Z' } },
          author: { login: 'ry', html_url: 'https://github.com/ry' },
        },
      ],
      releases: [],
      contributors: [
        { login: 'ry', html_url: 'https://github.com/ry', contributions: 1200 },
        { login: 'alice', html_url: 'https://github.com/alice', contributions: 450 },
        { login: 'bob', html_url: 'https://github.com/bob', contributions: 80 },
      ],
      limitations: ['Stratified REST sample only.'],
    };

    const catalog = runEditorialDiscovery(p1Dataset);
    // Internal camelCase / snake_case renames must NOT trigger Domain & Concept Renames
    expect(catalog.discoveries.some((d) => d.title.includes('Domain & Concept Renames'))).toBe(false);
    // Formal proposals directory must be surfaced in System Architecture discovery
    const archDisc = catalog.discoveries.find((d) =>
      d.title.includes('Subsystem Architecture & Dependency Map')
    );
    expect(archDisc?.evidence.some((e) => e.id === 'ev-proposals-dir')).toBe(true);
    // Verbatim anchor discussion quote must be surfaced in Collective Stewardship discovery
    const commDisc = catalog.discoveries.find((d) =>
      d.title.includes('Engineering Debates & Maintainer Decisions')
    );
    expect(commDisc?.evidence.some((e) => e.url.includes('#issuecomment-1'))).toBe(true);

    // Contributor Domain Specialization Map (T05) must populate StoryBook.contributors[].roleLabel
    const book = generateStoryBookFromLiveGitHub(p1Dataset);
    const ry = book.contributors.find((c) => c.login === 'ry');
    const alice = book.contributors.find((c) => c.login === 'alice');
    const bob = book.contributors.find((c) => c.login === 'bob');
    expect(ry?.roleLabel.default).toContain('Runtime & Core');
    expect(alice?.roleLabel.default).toContain('Auth & Security');
    expect(bob?.roleLabel.default).toBe('Public Contributor');
  });

  it('P2 (T08 & T09): detects multi-year migrations and production incidents while rejecting routine DB/CI noise', () => {
    const p2Dataset: RawGitHubDataset = {
      repo: {
        name: 'sentry-like',
        full_name: 'org/sentry-like',
        owner: { login: 'org', html_url: 'https://github.com/org' },
        html_url: 'https://github.com/org/sentry-like',
        description: 'Error tracking and performance monitoring.',
        created_at: '2016-01-01T00:00:00Z',
        updated_at: '2026-06-01T00:00:00Z',
        pushed_at: '2026-06-01T00:00:00Z',
        language: 'Python',
        topics: ['observability', 'monitoring'],
        stargazers_count: 35000,
        forks_count: 4000,
        open_issues_count: 500,
        default_branch: 'master',
      },
      readmeExcerpt: 'Real-time error tracking and distributed performance monitoring.',
      topLevelEntries: [
        { name: 'src', path: 'src', type: 'dir' },
        { name: 'static', path: 'static', type: 'dir' },
      ],
      languages: ['Python', 'TypeScript'],
      pulls: [],
      issues: [],
      commits: [],
      migrationEvidence: [
        {
          number: 1200,
          title: 'feat(ts): Convert core issue list views to TypeScript',
          state: 'closed',
          comments: 14,
          created_at: '2019-03-10T00:00:00Z',
          closed_at: '2019-03-18T00:00:00Z',
          updated_at: '2025-01-01T00:00:00Z',
          html_url: 'https://github.com/org/sentry-like/pull/1200',
          body: null,
          user: { login: 'devA', html_url: 'https://github.com/devA' },
          pull_request: { html_url: 'https://github.com/org/sentry-like/pull/1200' },
        },
        {
          number: 4500,
          title: 'ref(ts): Migrate remaining dashboard components to TypeScript',
          state: 'closed',
          comments: 19,
          created_at: '2021-07-05T00:00:00Z',
          closed_at: '2021-07-12T00:00:00Z',
          updated_at: '2025-01-01T00:00:00Z',
          html_url: 'https://github.com/org/sentry-like/pull/4500',
          body: null,
          user: { login: 'devB', html_url: 'https://github.com/devB' },
          pull_request: { html_url: 'https://github.com/org/sentry-like/pull/4500' },
        },
        {
          number: 8900,
          title: 'ref(ts): Complete frontend TypeScript migration and drop JS entrypoints',
          state: 'closed',
          comments: 28,
          created_at: '2023-02-01T00:00:00Z',
          closed_at: '2023-02-10T00:00:00Z',
          updated_at: '2025-01-01T00:00:00Z',
          html_url: 'https://github.com/org/sentry-like/pull/8900',
          body: null,
          user: { login: 'devA', html_url: 'https://github.com/devA' },
          pull_request: { html_url: 'https://github.com/org/sentry-like/pull/8900' },
        },
        {
          // Routine DB migration noise — must be ignored
          number: 9001,
          title: 'chore: Add migration for user preferences table',
          state: 'closed',
          comments: 0,
          created_at: '2024-01-01T00:00:00Z',
          closed_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z',
          html_url: 'https://github.com/org/sentry-like/pull/9001',
          body: null,
          user: { login: 'devC', html_url: 'https://github.com/devC' },
          pull_request: { html_url: 'https://github.com/org/sentry-like/pull/9001' },
        },
      ],
      incidentEvidence: [
        {
          number: 7100,
          title: 'Postmortem: Ingestion pipeline outage under Kafka partition rebalance',
          state: 'closed',
          comments: 31,
          created_at: '2022-05-14T00:00:00Z',
          closed_at: '2022-05-20T00:00:00Z',
          updated_at: '2022-06-01T00:00:00Z',
          html_url: 'https://github.com/org/sentry-like/issues/7100',
          body: null,
          user: { login: 'ops1', html_url: 'https://github.com/ops1' },
        },
        {
          number: 7450,
          title: 'Revert "Optimize batch writer" due to critical regression in event storage',
          state: 'closed',
          comments: 12,
          created_at: '2022-08-03T00:00:00Z',
          closed_at: '2022-08-03T00:00:00Z',
          updated_at: '2022-08-04T00:00:00Z',
          html_url: 'https://github.com/org/sentry-like/pull/7450',
          body: null,
          user: { login: 'devB', html_url: 'https://github.com/devB' },
          pull_request: { html_url: 'https://github.com/org/sentry-like/pull/7450' },
        },
        {
          // Flaky CI noise — must be ignored
          number: 7499,
          title: 'Revert flaky CI test snapshot update',
          state: 'closed',
          comments: 1,
          created_at: '2022-09-01T00:00:00Z',
          closed_at: '2022-09-01T00:00:00Z',
          updated_at: '2022-09-01T00:00:00Z',
          html_url: 'https://github.com/org/sentry-like/pull/7499',
          body: null,
          user: { login: 'devC', html_url: 'https://github.com/devC' },
          pull_request: { html_url: 'https://github.com/org/sentry-like/pull/7499' },
        },
      ],
      releases: [],
      contributors: [
        { login: 'devA', html_url: 'https://github.com/devA', contributions: 500 },
        { login: 'devB', html_url: 'https://github.com/devB', contributions: 300 },
      ],
      limitations: ['Stratified REST sample only.'],
    };

    const catalog = runEditorialDiscovery(p2Dataset);
    const migDisc = catalog.discoveries.find((d) =>
      d.title.includes('Long-Running Migrations & Architectural Rewrites (2019–2023)')
    );
    expect(migDisc).toBeDefined();
    expect(migDisc?.evidence.some((e) => e.identifier === 'PR #9001')).toBe(false);
    expect(migDisc?.evidence.some((e) => e.identifier === 'PR #1200')).toBe(true);
    expect(migDisc?.evidence.some((e) => e.identifier === 'PR #8900')).toBe(true);

    const incDisc = catalog.discoveries.find((d) =>
      d.title.includes('Incidents, Regressions & Production Hardening')
    );
    expect(incDisc).toBeDefined();
    expect(incDisc?.evidence.some((e) => e.identifier === 'Issue #7100')).toBe(true);
    expect(incDisc?.evidence.some((e) => e.identifier === 'PR #7450')).toBe(true);
    expect(incDisc?.evidence.some((e) => e.identifier === 'PR #7499')).toBe(false);
  });

  it('Dynamic chapter/page scaling: exceeds 5 chapters and 16 pages with 2-page TOC when evidence warrants it', () => {
    const richCatalog: EditorialDiscoveryCatalog = {
      repoFullName: 'org/rich-repo',
      generatedAt: '2026-12-18T00:00:00Z',
      understanding: {
        fullName: 'org/rich-repo',
        whatItDoes: 'Large distributed system.',
        documentedPurpose: 'Large distributed system.',
        technicalNature: 'Primary language: Rust.',
        topLevelModules: ['core', 'api', 'ui'],
        historicalCoverage: 'Public REST archive spanning 2018–2026.',
        researchLimitations: ['Public REST sample only.'],
      },
      overview: {
        totalCandidates: 8,
        strongOrExceptional: 8,
        needsMoreResearch: 0,
        rejected: 0,
        mainThemes: ['origins', 'architectural_evolution'],
        mostPromisingNarratives: [],
      },
      discoveries: Array.from({ length: 8 }, (_, idx) => ({
        id: `DISC-${String(idx + 1).padStart(3, '0')}`,
        title: `Verified Story ${idx + 1}`,
        category: idx === 0 ? 'origins' : 'architectural_evolution',
        status: 'chapter_ready',
        editorialHypothesis: `Distinct hypothesis ${idx + 1}.`,
        discoverySummary: `Summary ${idx + 1}.`,
        whyItMatters: `Matters ${idx + 1}.`,
        evidence: [
          {
            id: `ev-${idx + 1}-a`,
            sourceType: 'pull_request',
            identifier: `PR #${idx * 10 + 1}`,
            url: `https://github.com/org/rich-repo/pull/${idx * 10 + 1}`,
            date: '2024-01-10',
            summary: `Evidence A for story ${idx + 1}`,
            role: 'direct',
            proves: 'Proves A',
            doesNotProve: 'Does not prove B',
          },
          {
            id: `ev-${idx + 1}-b`,
            sourceType: 'pull_request',
            identifier: `PR #${idx * 10 + 2}`,
            url: `https://github.com/org/rich-repo/pull/${idx * 10 + 2}`,
            date: '2025-06-15',
            summary: `Evidence B for story ${idx + 1}`,
            role: 'direct',
            proves: 'Proves B',
            doesNotProve: 'Does not prove C',
          },
        ],
        evidenceLimitations: ['Public REST sample only.'],
        scores: {
          historicalSignificance: 5,
          technicalOrProductDepth: 5,
          evidenceStrength: 5,
          narrativePotential: 4,
          readerValue: 5,
          originality: 4,
          researchPotential: 4,
          total: 32,
          classification: 'Exceptional',
        },
        perspectiveRelevance: {
          developer: { relevant: true, angle: 'Dev angle', score: 5 },
          product: { relevant: true, angle: 'Product angle', score: 4 },
        },
        researchGaps: [],
        recommendedResearch: [],
        chapterPotential: {
          format: idx % 2 === 0 ? 'technical-deep-dive' : 'timeline',
          placement: 'standalone-chapter',
          outline: ['Part 1', 'Part 2'],
          readerTakeaway: `Takeaway ${idx + 1}`,
        },
        relatedDiscoveryIds: [],
      })),
      narrativeMap: [],
      researchPriorities: [],
    };

    const plan = buildEditorialBookPlan(richCatalog, 'developer', '2018–2026');
    expect(plan.chapters.length).toBe(8);

    const minimalDataset: RawGitHubDataset = {
      repo: {
        name: 'rich-repo',
        full_name: 'org/rich-repo',
        owner: { login: 'org', html_url: 'https://github.com/org' },
        html_url: 'https://github.com/org/rich-repo',
        description: 'Large distributed system.',
        created_at: '2018-01-01T00:00:00Z',
        updated_at: '2026-06-01T00:00:00Z',
        pushed_at: '2026-06-01T00:00:00Z',
        language: 'Rust',
        topics: [],
        stargazers_count: 1000,
        forks_count: 100,
        open_issues_count: 10,
        default_branch: 'main',
      },
      readmeExcerpt: 'Large distributed system.',
      topLevelEntries: [],
      languages: ['Rust'],
      pulls: [],
      issues: [],
      commits: [],
      releases: [],
      contributors: [{ login: 'dev1', html_url: 'https://github.com/dev1', contributions: 100 }],
      limitations: ['Public REST sample only.'],
    };

    const edition = composePerspectiveEdition(
      minimalDataset,
      richCatalog,
      plan,
      'The Story of Rich Repo',
      'Subtitle',
      '2018–2026',
      []
    );
    expect(edition.chapters.length).toBe(8);
    // 6 front-matter + 8*2 chapter pages + 2 back-matter = 24 pages
    expect(edition.pages.length).toBe(24);
    const tocPages = edition.pages.filter((p) => p.layout === 'table-of-contents');
    expect(tocPages.length).toBe(2);
    expect(tocPages[0].pageNumber).toBe(3);
    expect(tocPages[1].pageNumber).toBe(4);
    expect(tocPages[0].tocEntries?.[0]?.startPageNumber).toBe(7);
  });

  it('Stage 6 Quality Gate: rejects hollow stub chapters, boilerplate titles, and PT-BR engine glue leaks (no false 100/100)', () => {
    const shallowCatalog = {
      repoFullName: 'acme/shallow',
      generatedAt: '2026-12-25T00:00:00Z',
      understanding: {
        fullName: 'acme/shallow',
        whatItDoes: 'Backend CLI utility',
        technicalNature: 'CLI tool',
        documentedPurpose: 'Backend CLI utility',
        topLevelModules: ['src'],
        historicalCoverage: '2026–2026',
        evidenceGaps: [],
        researchLimitations: ['Static sample only.'],
      },
      overview: {
        totalCandidates: 1,
        strongOrExceptional: 1,
        needsMoreResearch: 0,
        rejected: 0,
        mainThemes: ['shallow'],
        mostPromisingNarratives: [],
      },
      discoveries: [
        {
          id: 'DISC-001',
          title: 'The Problem Space & Structural Identity of shallow',
          category: 'origins' as const,
          status: 'chapter_ready' as const,
          editorialHypothesis: 'Short stub.',
          discoverySummary: 'Short stub.',
          whyItMatters: 'Short.',
          evidence: [
            {
              id: 'ev-1',
              sourceType: 'manifest' as const,
              identifier: 'package.json',
              url: 'https://github.com/acme/shallow/blob/main/package.json',
              summary: 'manifest',
              role: 'direct' as const,
              proves: 'manifest exists',
              doesNotProve: 'runtime',
            },
            {
              id: 'ev-2',
              sourceType: 'doc' as const,
              identifier: 'README.md',
              url: 'https://github.com/acme/shallow/blob/main/README.md',
              summary: 'readme',
              role: 'direct' as const,
              proves: 'readme exists',
              doesNotProve: 'runtime',
            },
          ],
          evidenceLimitations: ['Static sample only.'],
          scores: {
            historicalSignificance: 3,
            technicalOrProductDepth: 3,
            evidenceStrength: 4,
            narrativePotential: 3,
            readerValue: 3,
            originality: 3,
            researchPotential: 3,
            total: 22,
            classification: 'Strong' as const,
          },
          perspectiveRelevance: {
            developer: { relevant: true, angle: 'Stub.', score: 4 },
            product: { relevant: true, angle: 'Stub.', score: 4 },
          },
          researchGaps: [],
          recommendedResearch: [],
          chapterPotential: {
            format: 'technical-deep-dive' as const,
            placement: 'standalone-chapter' as const,
            outline: ['Stub'],
            readerTakeaway: 'Stub',
          },
          relatedDiscoveryIds: [],
        },
      ],
      narrativeMap: [],
      researchPriorities: [],
    };

    const shallowEdition = {
      perspective: 'developer' as const,
      subtitle: { default: 'Shallow test edition' },
      editorialNote: { default: 'Test note' },
      chapters: [
        {
          id: 'ch-disc-001',
          number: '01',
          title: { default: 'The Problem Space & Structural Identity of shallow' },
          introduction: { default: 'Short.' },
          period: '2026–2026',
          category: 'origins' as const,
          evidenceCount: 1,
          startPageNumber: 4,
          endPageNumber: 5,
        },
      ],
      pages: [
        {
          id: 'p-ori',
          pageNumber: 2,
          layout: 'reader-orientation' as const,
          headline: { default: 'Orientation' },
          evidence: [],
          classification: 'editorial_summary' as const,
        },
        {
          id: 'p-toc',
          pageNumber: 3,
          layout: 'table-of-contents' as const,
          headline: { default: 'TOC' },
          evidence: [],
          classification: 'editorial_summary' as const,
        },
        {
          id: 'p-open',
          pageNumber: 4,
          chapterId: 'ch-disc-001',
          chapterNumber: '01',
          layout: 'chapter-opening' as const,
          headline: { default: 'The Problem Space & Structural Identity of shallow' },
          evidence: [],
          classification: 'evidence_interpretation' as const,
        },
        {
          id: 'p-body',
          pageNumber: 5,
          chapterId: 'ch-disc-001',
          chapterNumber: '01',
          layout: 'technical' as const,
          headline: { default: 'Stub', translations: { 'pt-BR': 'Stub' } },
          lead: { default: 'Static inspection of 1 core file(s) only.', translations: { 'pt-BR': 'Static inspection of 1 core file(s) only.' } },
          body: [{ default: 'Too short.', translations: { 'pt-BR': 'Too short.' } }],
          evidence: [
            {
              id: 'ev-1',
              kind: 'repository' as const,
              label: 'package.json',
              url: 'https://github.com/acme/shallow/blob/main/package.json',
              classification: 'verified_fact' as const,
            },
          ],
          classification: 'evidence_interpretation' as const,
        },
        {
          id: 'p-ref',
          pageNumber: 6,
          layout: 'reference-index' as const,
          headline: { default: 'References' },
          evidence: [],
          classification: 'verified_fact' as const,
        },
      ],
    };

    const report = evaluateBookQuality(shallowEdition, shallowCatalog);
    expect(report.passed).toBe(false);
    expect(report.score).toBeLessThan(100);
    expect(report.checks.find((c) => c.dimension === 'educational')?.passed).toBe(false);
    expect(report.checks.find((c) => c.dimension === 'editorial')?.passed).toBe(false);
  });
});
