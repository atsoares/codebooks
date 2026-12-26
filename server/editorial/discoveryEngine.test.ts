import { describe, expect, it } from 'vitest';
import type { RawGitHubDataset } from '../github/githubClient';
import { cleanExcerpt, extractReadmePurpose, runEditorialDiscovery } from './discoveryEngine';
import { buildEditorialBookPlan } from './planningEngine';

function makeVsCodeLikeDataset(): RawGitHubDataset {
  return {
    repo: {
      name: 'vscode',
      full_name: 'microsoft/vscode',
      owner: { login: 'microsoft', html_url: 'https://github.com/microsoft' },
      html_url: 'https://github.com/microsoft/vscode',
      description: 'Visual Studio Code',
      created_at: '2015-09-03T00:00:00Z',
      updated_at: '2026-12-16T00:00:00Z',
      pushed_at: '2026-12-16T00:00:00Z',
      language: 'TypeScript',
      topics: ['editor', 'electron', 'typescript'],
      stargazers_count: 165000,
      forks_count: 30000,
      open_issues_count: 9000,
      default_branch: 'main',
    },
    readmeExcerpt:
      'Visual Studio Code combines the simplicity of a code editor with what developers need for their core edit-build-debug cycle.',
    topLevelEntries: [
      { name: 'extensions', path: 'extensions', type: 'dir' },
      { name: 'src', path: 'src', type: 'dir' },
      { name: 'build', path: 'build', type: 'dir' },
    ],
    languages: ['TypeScript', 'CSS', 'JavaScript'],
    pulls: [
      {
        number: 20101,
        title: 'Isolate extension host IPC channel for workbench stability',
        state: 'closed',
        merged_at: '2024-05-10T00:00:00Z',
        created_at: '2024-04-20T00:00:00Z',
        updated_at: '2024-05-10T00:00:00Z',
        html_url: 'https://github.com/microsoft/vscode/pull/20101',
        body: 'Separates extension host IPC messages from main workbench UI thread.',
        user: { login: 'jrieken', html_url: 'https://github.com/jrieken' },
      },
      {
        number: 20202,
        title: 'Experimental plugin sandbox protocol proposal',
        state: 'closed',
        merged_at: null,
        created_at: '2024-06-01T00:00:00Z',
        updated_at: '2024-07-01T00:00:00Z',
        html_url: 'https://github.com/microsoft/vscode/pull/20202',
        body: 'Closed in favor of revised extension API boundary.',
        user: { login: 'alexdima', html_url: 'https://github.com/alexdima' },
      },
      {
        number: 20303,
        title: 'Alternative workbench layout engine draft',
        state: 'closed',
        merged_at: null,
        created_at: '2024-08-01T00:00:00Z',
        updated_at: '2024-08-20T00:00:00Z',
        html_url: 'https://github.com/microsoft/vscode/pull/20303',
        body: 'Explored alternative split-grid model.',
        user: { login: 'bpasero', html_url: 'https://github.com/bpasero' },
      },
    ],
    issues: [
      {
        number: 5001,
        title: 'Extension host memory usage and API compatibility across Electron upgrades',
        state: 'open',
        created_at: '2023-02-01T00:00:00Z',
        updated_at: '2026-10-01T00:00:00Z',
        html_url: 'https://github.com/microsoft/vscode/issues/5001',
        body: 'Tracking extension host isolation and memory limits.',
        comments: 120,
        user: { login: 'community-user', html_url: 'https://github.com/community-user' },
      },
    ],
    commits: [
      {
        sha: '111aaa',
        html_url: 'https://github.com/microsoft/vscode/commit/111aaa',
        commit: { message: 'Refine extension host IPC backpressure', author: { date: '2026-12-01T00:00:00Z' } },
        author: { login: 'jrieken', html_url: 'https://github.com/jrieken' },
      },
    ],
    releases: [
      {
        id: 1,
        tag_name: '1.95.0',
        name: 'October 2024',
        published_at: '2024-10-29T00:00:00Z',
        created_at: '2024-10-29T00:00:00Z',
        html_url: 'https://github.com/microsoft/vscode/releases/tag/1.95.0',
        body: 'Major workbench performance improvements and extension API updates.',
      },
      {
        id: 2,
        tag_name: '1.90.0',
        name: 'May 2024',
        published_at: '2024-05-30T00:00:00Z',
        created_at: '2024-05-30T00:00:00Z',
        html_url: 'https://github.com/microsoft/vscode/releases/tag/1.90.0',
        body: 'Improved terminal rendering latency and language server integration.',
      },
    ],
    contributors: [
      { login: 'bpasero', html_url: 'https://github.com/bpasero', contributions: 12000 },
      { login: 'jrieken', html_url: 'https://github.com/jrieken', contributions: 11000 },
      { login: 'alexdima', html_url: 'https://github.com/alexdima', contributions: 9500 },
    ],
    limitations: [],
  };
}

function makeRedisLikeDataset(): RawGitHubDataset {
  return {
    repo: {
      name: 'redis',
      full_name: 'redis/redis',
      owner: { login: 'redis', html_url: 'https://github.com/redis' },
      html_url: 'https://github.com/redis/redis',
      description: 'In-memory database that persists on disk',
      created_at: '2009-03-21T00:00:00Z',
      updated_at: '2026-12-16T00:00:00Z',
      pushed_at: '2026-12-16T00:00:00Z',
      language: 'C',
      topics: ['redis', 'database', 'in-memory', 'c'],
      stargazers_count: 68000,
      forks_count: 24000,
      open_issues_count: 1800,
      default_branch: 'unstable',
    },
    readmeExcerpt:
      'Redis is an in-memory data structure store, used as a distributed, in-memory key-value database, cache and message broker, with optional durability via RDB and AOF.',
    topLevelEntries: [
      { name: 'src', path: 'src', type: 'dir' },
      { name: 'deps', path: 'deps', type: 'dir' },
      { name: 'tests', path: 'tests', type: 'dir' },
    ],
    languages: ['C', 'Tcl'],
    pulls: [
      {
        number: 13001,
        title: 'Reduce AOF rewrite memory overhead and latency spikes during fork',
        state: 'closed',
        merged_at: '2024-09-12T00:00:00Z',
        created_at: '2024-08-01T00:00:00Z',
        updated_at: '2024-09-12T00:00:00Z',
        html_url: 'https://github.com/redis/redis/pull/13001',
        body: 'Optimizes memory copy-on-write behavior during persistence rewrite.',
        user: { login: 'oranagra', html_url: 'https://github.com/oranagra' },
      },
      {
        number: 13102,
        title: 'Improve cluster replication thread concurrency under high load',
        state: 'closed',
        merged_at: '2024-11-05T00:00:00Z',
        created_at: '2024-10-10T00:00:00Z',
        updated_at: '2024-11-05T00:00:00Z',
        html_url: 'https://github.com/redis/redis/pull/13102',
        body: 'Addresses replication backlog memory pressure.',
        user: { login: 'madolson', html_url: 'https://github.com/madolson' },
      },
    ],
    issues: [
      {
        number: 9001,
        title: 'Memory fragmentation and latency spikes during RDB persistence',
        state: 'closed',
        created_at: '2022-03-01T00:00:00Z',
        updated_at: '2025-01-10T00:00:00Z',
        html_url: 'https://github.com/redis/redis/issues/9001',
        body: 'Investigating allocator fragmentation under heavy write workloads.',
        comments: 64,
        user: { login: 'ops-engineer', html_url: 'https://github.com/ops-engineer' },
      },
    ],
    commits: [
      {
        sha: '222bbb',
        html_url: 'https://github.com/redis/redis/commit/222bbb',
        commit: { message: 'Fix AOF persistence deadlock edge case', author: { date: '2026-11-10T00:00:00Z' } },
        author: { login: 'oranagra', html_url: 'https://github.com/oranagra' },
      },
    ],
    releases: [
      {
        id: 10,
        tag_name: '7.4.0',
        name: 'Redis 7.4.0',
        published_at: '2024-07-29T00:00:00Z',
        created_at: '2024-07-29T00:00:00Z',
        html_url: 'https://github.com/redis/redis/releases/tag/7.4.0',
        body: 'Hash field expiration, memory efficiency improvements, and cluster hardening.',
      },
      {
        id: 11,
        tag_name: '7.2.0',
        name: 'Redis 7.2.0',
        published_at: '2023-08-15T00:00:00Z',
        created_at: '2023-08-15T00:00:00Z',
        html_url: 'https://github.com/redis/redis/releases/tag/7.2.0',
        body: 'Cluster shard pub/sub and persistence optimizations.',
      },
    ],
    contributors: [
      { login: 'antirez', html_url: 'https://github.com/antirez', contributions: 9000 },
      { login: 'oranagra', html_url: 'https://github.com/oranagra', contributions: 2400 },
      { login: 'madolson', html_url: 'https://github.com/madolson', contributions: 1500 },
    ],
    limitations: [],
  };
}

describe('Editorial Discovery & Planning Engines (Level 2 & Level 3)', () => {
  it('discovers genuinely different stories for microsoft/vscode vs redis/redis with scores & lifecycle', () => {
    const vscodeCatalog = runEditorialDiscovery(makeVsCodeLikeDataset());
    const redisCatalog = runEditorialDiscovery(makeRedisLikeDataset());

    const vscodeTitles = vscodeCatalog.discoveries.map((d) => d.title);
    const redisTitles = redisCatalog.discoveries.map((d) => d.title);

    expect(vscodeTitles.some((t) => t.includes('Extensibility'))).toBe(true);
    expect(vscodeTitles.some((t) => t.includes('Rejected Proposals'))).toBe(true);

    expect(redisTitles.some((t) => t.includes('Performance, Memory & Concurrency'))).toBe(true);
    expect(redisTitles.some((t) => t.includes('Extensibility'))).toBe(false);

    // Verify lifecycle & scoring invariants
    for (const d of [...vscodeCatalog.discoveries, ...redisCatalog.discoveries]) {
      expect(d.scores.total).toBeGreaterThanOrEqual(0);
      expect(d.scores.total).toBeLessThanOrEqual(35);
      if (d.scores.evidenceStrength < 3) {
        expect(d.status).not.toBe('chapter_ready');
        expect(d.status).not.toBe('editorial_approved');
      }
    }

    // Editorial Planning Engine creates coherent chapter plans from approved discoveries
    const devPlan = buildEditorialBookPlan(vscodeCatalog, 'developer', '2015–2026');
    const prodPlan = buildEditorialBookPlan(vscodeCatalog, 'product', '2015–2026');
    expect(devPlan.chapters.length).toBeGreaterThanOrEqual(2);
    expect(prodPlan.chapters.length).toBeGreaterThanOrEqual(2);
    expect(devPlan.chapters[0].introduction.default).not.toBe(
      prodPlan.chapters[0].introduction.default
    );
  });

  it('strips linked Markdown badges, raw links, and HTML entities from README & PR excerpts', () => {
    const reactReadme = [
      '# [React](https://react.dev/) &middot; [![GitHub license](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/react/react/blob/main/LICENSE) [![npm version](https://img.shields.io/npm/v/react.svg)](https://www.npmjs.com/package/react) [![Build](https://github.com/react/react/actions/workflows/runtime_build_and_test.yml/badge.svg)](https://github.com/react/react/actions/workflows/runtime_build_and_test.yml)',
      '',
      'React is a JavaScript library for building user interfaces &mdash; declarative, component-based, and learn-once, write-anywhere. Read the [documentation](https://react.dev/learn) &amp; [contributing guide](https://legacy.reactjs.org/docs/how-to-contribute.html).',
    ].join('\n');

    const cleanedHeader = cleanExcerpt(reactReadme.split('\n')[0]);
    expect(cleanedHeader).not.toContain('[](');
    expect(cleanedHeader).not.toContain('&middot;');
    expect(cleanedHeader).not.toContain('https://');
    expect(cleanedHeader).toContain('React');

    const purpose = extractReadmePurpose(reactReadme, 'The library for web and native user interfaces.');
    expect(purpose).toContain('React is a JavaScript library for building user interfaces');
    expect(purpose).toContain('—');
    expect(purpose).toContain('&');
    expect(purpose).toContain('documentation');
    expect(purpose).not.toContain('[](');
    expect(purpose).not.toContain('https://');
    expect(purpose).not.toContain('&mdash;');
    expect(purpose).not.toContain('&amp;');
  });

  it('strips truncated base64 shields.io Markdown image badges from README purpose', () => {
    const truncatedBadgeReadme = [
      '![OpenClaw](https://img.shields.io/badge/OpenClaw-C83232?style=flat-square&logo=data:image/svg%2bxml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI2NCIgaGVpZ2h0PSI2NCIgdmlld0JveD0iMCAwIDE2IDE2IiBh',
      '',
      'Horizon is an autonomous briefing and open-source research pipeline that aggregates daily engineering signals into structured digests.',
    ].join('\n');

    expect(cleanExcerpt(truncatedBadgeReadme.split('\n')[0])).toBe('');

    const purpose = extractReadmePurpose(truncatedBadgeReadme, 'Autonomous engineering briefing pipeline.');
    expect(purpose).toContain('Horizon is an autonomous briefing');
    expect(purpose).not.toContain('![OpenClaw]');
    expect(purpose).not.toContain('img.shields.io');
    expect(purpose).not.toContain('base64');
  });
});
