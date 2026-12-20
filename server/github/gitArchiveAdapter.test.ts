import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { runEditorialDiscovery } from '../editorial/discoveryEngine';
import type { RawGitHubDataset } from './githubClient';
import {
  analyzeGitBloblessArchive,
  detectLanguageShifts,
  extractSubsystemFromPath,
  parseCommitTimelineOutput,
  parseNameStatusLogOutput,
  parseTreeSnapshotOutput,
  validateRepoSegment,
  type GitCommandRunner,
} from './gitArchiveAdapter';

describe('gitArchiveAdapter — security & pure parsers', () => {
  it('rejects unsafe owner/repo segments (path traversal and git flag injection)', () => {
    expect(validateRepoSegment('getsentry')).toBe(true);
    expect(validateRepoSegment('stakpak.agent-v2')).toBe(true);
    expect(validateRepoSegment('../etc')).toBe(false);
    expect(validateRepoSegment('--upload-pack=evil')).toBe(false);
    expect(validateRepoSegment('owner;rm -rf /')).toBe(false);
    expect(validateRepoSegment('..')).toBe(false);
    expect(validateRepoSegment('')).toBe(false);
  });

  it('extracts meaningful 2-level subsystems for monorepos and 1-level for standard repos', () => {
    expect(extractSubsystemFromPath('src/sentry/api/endpoints.py')).toBe('src/sentry');
    expect(extractSubsystemFromPath('crates/stakpak-mcp/src/lib.rs')).toBe('crates/stakpak-mcp');
    expect(extractSubsystemFromPath('docs/architecture.md')).toBe('docs');
    expect(extractSubsystemFromPath('README.md')).toBe('(root)');
  });

  it('detects quantitative JavaScript -> TypeScript migration curves from ls-tree snapshots (T08)', () => {
    const earlyTree = [
      ...Array.from({ length: 18 }, (_, i) => `src/app/file${i}.js`),
      'src/app/types.ts',
      'src/app/index.tsx',
    ].join('\n');
    const lateTree = [
      'src/app/legacy.js',
      ...Array.from({ length: 24 }, (_, i) => `src/app/file${i}.ts`),
      ...Array.from({ length: 8 }, (_, i) => `src/app/view${i}.tsx`),
    ].join('\n');

    const snap1 = parseTreeSnapshotOutput('aaa1111', '2019-03-15', earlyTree);
    const snap2 = parseTreeSnapshotOutput('bbb2222', '2023-11-20', lateTree);

    expect(snap1.quarter).toBe('2019-Q1');
    expect(snap2.quarter).toBe('2023-Q4');

    const shifts = detectLanguageShifts([snap1, snap2]);
    expect(shifts.length).toBeGreaterThanOrEqual(1);
    expect(shifts[0].fromExt).toContain('JavaScript');
    expect(shifts[0].toExt).toContain('TypeScript');
    expect(shifts[0].startToSharePct).toBe(10);
    expect(shifts[0].endToSharePct).toBe(97);
    expect(shifts[0].summary).toContain('2019-Q1');
    expect(shifts[0].summary).toContain('2023-Q4');
  });

  it('extracts author x subsystem matrix (T05), structural renames (T02), deletions (T03), and magnitude checkpoints (T01)', () => {
    const sampleLog = [
      'COMMIT\x1f1111111aaaa\x1f2024-02-10T10:00:00Z\x1falice\x1fRename bubbles subsystem to cards',
      'R100\tsrc/bubbles/board.ts\tsrc/cards/board.ts',
      'R095\tsrc/bubbles/item.ts\tsrc/cards/item.ts',
      'R090\tsrc/bubbles/view.tsx\tsrc/cards/view.tsx',
      'M\tsrc/cards/index.ts',
      'M\tsrc/cards/store.ts',
      '',
      'COMMIT\x1f2222222bbbb\x1f2024-04-12T12:00:00Z\x1falice\x1fRemove legacy asks workflow',
      'D\tsrc/asks/engine.ts',
      'D\tsrc/asks/prompt.ts',
      'D\tsrc/asks/ui.tsx',
      'D\tsrc/asks/routes.ts',
      'M\tsrc/cards/index.ts',
      '',
      'COMMIT\x1f3333333cccc\x1f2024-05-01T08:00:00Z\x1fdependabot[bot]\x1fBump lodash',
      'M\tpackage-lock.json',
      '',
      'COMMIT\x1f4444444dddd\x1f2024-06-15T14:00:00Z\x1fbob\x1fAdd distributed ingestion worker',
      'A\tsrc/ingest/queue.rs',
      'A\tsrc/ingest/worker.rs',
      'A\tsrc/ingest/codec.rs',
      'A\tsrc/ingest/metrics.rs',
      'A\tsrc/ingest/retry.rs',
      'A\tsrc/ingest/mod.rs',
      '',
      'COMMIT\x1f5555555eeee\x1f2024-07-01T14:00:00Z\x1fbob\x1fHarden ingestion backpressure',
      'M\tsrc/ingest/queue.rs',
      'M\tsrc/ingest/worker.rs',
    ].join('\n');

    const parsed = parseNameStatusLogOutput(sampleLog, 'https://github.com/acme/demo');
    expect(parsed.sampledCommits).toBe(5);

    // Bots excluded from authorSubsystems
    expect(parsed.authorSubsystems.map((a) => a.author)).not.toContain('dependabot[bot]');
    const alice = parsed.authorSubsystems.find((a) => a.author === 'alice');
    expect(alice).toBeDefined();
    expect(alice!.topSubsystems[0].subsystem).toBe('src/cards');

    const bob = parsed.authorSubsystems.find((a) => a.author === 'bob');
    expect(bob).toBeDefined();
    expect(bob!.topSubsystems[0].subsystem).toBe('src/ingest');

    // Structural renames (T02)
    expect(parsed.structuralRenames.length).toBe(1);
    expect(parsed.structuralRenames[0].shortSha).toBe('1111111');
    expect(parsed.structuralRenames[0].renamedCount).toBe(3);

    // Structural deletions (T03)
    expect(parsed.structuralDeletions.length).toBe(1);
    expect(parsed.structuralDeletions[0].shortSha).toBe('2222222');
    expect(parsed.structuralDeletions[0].deletedCount).toBe(4);

    // Magnitude checkpoints (T01)
    expect(parsed.magnitudeCheckpoints.length).toBeGreaterThanOrEqual(2);
    expect(parsed.magnitudeCheckpoints.some((c) => c.shortSha === '4444444' && c.filesChanged === 6)).toBe(true);
  });

  it('parses Pass A commit timeline cleanly', () => {
    const out = [
      'aaa1111\x1f2025-01-10T09:00:00Z\x1falice\x1fLatest commit',
      'bbb2222\x1f2020-06-01T09:00:00Z\x1fbob\x1fInitial import',
    ].join('\n');
    const commits = parseCommitTimelineOutput(out);
    expect(commits).toHaveLength(2);
    expect(commits[0].date).toBe('2025-01-10');
    expect(commits[1].date).toBe('2020-06-01');
  });
});

describe('gitArchiveAdapter — privacy invariant & graceful fallback', () => {
  it('private repos use ephemeral os.tmpdir(), pass token via extraheader (never URL), and clean up even on error', async () => {
    const capturedCalls: string[][] = [];
    let observedCloneTarget = '';

    const failingRunner: GitCommandRunner = async (args) => {
      capturedCalls.push(args);
      if (args.includes('clone')) {
        observedCloneTarget = args[args.length - 1];
        // Simulate partial clone directory created before failure
        await fs.mkdir(observedCloneTarget, { recursive: true });
        await fs.writeFile(path.join(observedCloneTarget, 'HEAD'), 'ref: refs/heads/main\n');
        throw new Error('Simulated git network failure');
      }
      return { stdout: '', stderr: '' };
    };

    const result = await analyzeGitBloblessArchive('secret-org', 'private-repo', {
      authToken: 'ghp_super_secret_token_value',
      isPrivate: true,
      runGit: failingRunner,
    });

    expect(result).toBeNull();
    expect(capturedCalls).toHaveLength(1);
    const cloneArgs = capturedCalls[0];

    // Token must NEVER appear in the clone URL
    const urlArg = cloneArgs.find((a) => a.startsWith('https://'));
    expect(urlArg).toBe('https://github.com/secret-org/private-repo.git');
    expect(urlArg).not.toContain('ghp_super_secret_token_value');

    // Token must be passed via base64 extraheader
    const extraHeaderArg = cloneArgs.find((a) => a.startsWith('http.https://github.com/.extraheader='));
    expect(extraHeaderArg).toBeDefined();

    // Ephemeral directory under os.tmpdir() MUST be removed in finally even after error
    expect(observedCloneTarget.startsWith(os.tmpdir())).toBe(true);
    const ephemeralParent = path.dirname(observedCloneTarget);
    await expect(fs.access(ephemeralParent)).rejects.toThrow();
  });

  it('integrates GitArchiveAnalysis into runEditorialDiscovery (T05 + T08 + coverage)', () => {
    const dataset: RawGitHubDataset = {
      repo: {
        name: 'demo',
        full_name: 'acme/demo',
        owner: { login: 'acme', html_url: 'https://github.com/acme' },
        html_url: 'https://github.com/acme/demo',
        description: 'Demo repository for deterministic git archive testing.',
        created_at: '2019-01-01T00:00:00Z',
        updated_at: '2025-01-01T00:00:00Z',
        pushed_at: '2025-01-01T00:00:00Z',
        language: 'TypeScript',
        stargazers_count: 100,
        forks_count: 10,
        open_issues_count: 5,
        default_branch: 'main',
      },
      readmeExcerpt: 'Demo is a distributed data platform designed for reliable event ingestion.',
      topLevelEntries: [
        { name: 'src', path: 'src', type: 'dir' },
        { name: 'docs', path: 'docs', type: 'dir' },
      ],
      languages: ['TypeScript', 'JavaScript'],
      pulls: [],
      issues: [],
      commits: [],
      releases: [],
      contributors: [{ login: 'alice', html_url: 'https://github.com/alice', contributions: 42 }],
      limitations: [],
      gitArchive: {
        repoFullName: 'acme/demo',
        headSha: 'abc1234567890',
        totalCommits: 4200,
        firstCommitDate: '2019-01-05',
        latestCommitDate: '2025-01-01',
        sampledCommitsForDiffs: 1200,
        ephemeral: false,
        languageSnapshots: [
          {
            sha: '1111111',
            date: '2019-03-01',
            quarter: '2019-Q1',
            totalFiles: 100,
            extensionCounts: { js: 90, ts: 5 },
            topDirectories: [{ dir: 'src/app', files: 95 }],
          },
          {
            sha: '2222222',
            date: '2024-12-01',
            quarter: '2024-Q4',
            totalFiles: 150,
            extensionCounts: { js: 5, ts: 140 },
            topDirectories: [{ dir: 'src/app', files: 145 }],
          },
        ],
        languageShifts: [
          {
            fromExt: 'JavaScript (.js/.jsx)',
            toExt: 'TypeScript (.ts/.tsx)',
            startQuarter: '2019-Q1',
            endQuarter: '2024-Q4',
            startFromCount: 90,
            startToCount: 5,
            endFromCount: 5,
            endToCount: 140,
            startToSharePct: 5.3,
            endToSharePct: 96.6,
            summary: 'JavaScript (.js/.jsx) → TypeScript (.ts/.tsx): 2019-Q1 (5/95 files, 5.3%) → 2024-Q4 (140/145 files, 96.6%).',
          },
        ],
        authorSubsystems: [
          {
            author: 'alice',
            totalCommits: 38,
            topSubsystems: [{ subsystem: 'src/ingest', touches: 112 }],
          },
        ],
        magnitudeCheckpoints: [
          {
            sha: 'aaa1111000',
            shortSha: 'aaa1111',
            date: '2020-04-01',
            author: 'alice',
            subject: 'Introduce streaming ingestion pipeline',
            url: 'https://github.com/acme/demo/commit/aaa1111000',
            filesChanged: 28,
            addedCount: 24,
            deletedCount: 0,
            renamedCount: 0,
            topSubsystems: ['src/ingest'],
            samplePaths: ['src/ingest/pipeline.ts'],
          },
        ],
        structuralRenames: [],
        structuralDeletions: [],
      },
    };

    const catalog = runEditorialDiscovery(dataset);

    // T05: contributorDomains populated from git archive even with 0 REST pulls
    expect(catalog.understanding.contributorDomains).toBeDefined();
    expect(catalog.understanding.contributorDomains![0].login).toBe('alice');
    expect(catalog.understanding.contributorDomains![0].domains).toContain('src/ingest');

    // Coverage reflects blobless git archive
    expect(catalog.understanding.historicalCoverage).toContain('4,200 total commits indexed');
    expect(
      catalog.understanding.researchCoverage?.sourcesInvestigated.some((s) =>
        s.includes('Blobless git archive')
      )
    ).toBe(true);

    // T08: Migration discovery triggered by quantitative git tree curve
    const migDiscovery = catalog.discoveries.find((d) =>
      d.title.includes('Long-Running Migrations')
    );
    expect(migDiscovery).toBeDefined();
    expect(migDiscovery!.editorialHypothesis).toContain('5.3%');
    expect(migDiscovery!.editorialHypothesis).toContain('96.6%');
  });
});
