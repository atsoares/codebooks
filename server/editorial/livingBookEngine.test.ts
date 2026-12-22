import { describe, expect, it } from 'vitest';
import { resolveLocalizedText } from '../../src/types/storybook';
import { generateStoryBookFromLiveGitHub } from '../github/bookGenerator';
import { validateGitSha } from '../github/gitArchiveAdapter';
import type { RawGitHubDataset } from '../github/githubClient';
import { applyLivingBookState } from './livingBookEngine';

function makeDataset(headSha: string, newCommitsSincePrevious?: number, extraRelease = false): RawGitHubDataset {
  return {
    repo: {
      name: 'living-demo',
      full_name: 'acme/living-demo',
      owner: { login: 'acme', html_url: 'https://github.com/acme' },
      html_url: 'https://github.com/acme/living-demo',
      description: 'Incremental living book test repository.',
      created_at: '2023-01-01T00:00:00Z',
      updated_at: '2026-01-10T00:00:00Z',
      pushed_at: '2026-01-10T00:00:00Z',
      language: 'TypeScript',
      stargazers_count: 100,
      forks_count: 10,
      open_issues_count: 2,
      default_branch: 'main',
    },
    readmeExcerpt: 'Living Demo is a modular workflow runtime built in TypeScript.',
    topLevelEntries: [{ name: 'src', path: 'src', type: 'dir' }],
    languages: ['TypeScript'],
    pulls: [],
    issues: [],
    commits: [
      {
        sha: headSha,
        html_url: `https://github.com/acme/living-demo/commit/${headSha}`,
        commit: {
          message: 'Latest commit',
          author: { name: 'Alice', date: '2026-01-10T00:00:00Z' },
        },
        author: { login: 'alice', html_url: 'https://github.com/alice' },
      },
    ],
    releases: extraRelease
      ? [
          {
            id: 1,
            tag_name: 'v1.0.0',
            name: 'v1.0.0',
            published_at: '2025-06-01T00:00:00Z',
            created_at: '2025-06-01T00:00:00Z',
            html_url: 'https://github.com/acme/living-demo/releases/tag/v1.0.0',
            body: 'Initial public release with full workflow engine.',
          },
          {
            id: 2,
            tag_name: 'v2.0.0',
            name: 'v2.0.0',
            published_at: '2026-01-10T00:00:00Z',
            created_at: '2026-01-10T00:00:00Z',
            html_url: 'https://github.com/acme/living-demo/releases/tag/v2.0.0',
            body: 'Major v2 runtime milestone with streaming execution.',
          },
        ]
      : [],
    contributors: [{ login: 'alice', html_url: 'https://github.com/alice', contributions: 50 }],
    limitations: ['Test dataset.'],
    gitArchive: {
      repoFullName: 'acme/living-demo',
      headSha,
      totalCommits: newCommitsSincePrevious ? 200 + newCommitsSincePrevious : 200,
      firstCommitDate: '2023-01-05',
      latestCommitDate: '2026-01-10',
      sampledCommitsForDiffs: 200,
      ephemeral: false,
      newCommitsSincePrevious,
      languageSnapshots: [],
      languageShifts: [],
      authorSubsystems: [],
      magnitudeCheckpoints: [],
      structuralRenames: [],
      structuralDeletions: [],
    },
  };
}

describe('livingBookEngine — incremental editions & Living Changelog (Etapa 2C)', () => {
  it('validates git SHAs strictly against flag injection', () => {
    expect(validateGitSha('abc1234')).toBe(true);
    expect(validateGitSha('0123456789abcdef0123456789abcdef01234567')).toBe(true);
    expect(validateGitSha('--all')).toBe(false);
    expect(validateGitSha('abc1234..HEAD')).toBe(false);
    expect(validateGitSha(undefined)).toBe(false);
  });

  it('starts at Edition 1, stays idempotent on same HEAD, and increments to Edition 2 with delta changelog when HEAD advances', () => {
    const ds1 = makeDataset('aaaa1111bbbb2222');
    const ed1 = applyLivingBookState(
      generateStoryBookFromLiveGitHub(ds1),
      null,
      ds1,
      '2026-01-01T10:00:00Z'
    );

    expect(ed1.livingBook?.editionNumber).toBe(1);
    expect(ed1.livingBook?.lastIndexedSha).toBe('aaaa1111bbbb2222');
    expect(ed1.livingBook?.changelog).toHaveLength(1);

    // Same HEAD -> idempotent (still Edition 1)
    const ed1Same = applyLivingBookState(
      generateStoryBookFromLiveGitHub(ds1),
      ed1,
      ds1,
      '2026-01-05T10:00:00Z'
    );
    expect(ed1Same.livingBook?.editionNumber).toBe(1);
    expect(ed1Same.livingBook?.changelog).toHaveLength(1);

    // New HEAD + 42 new commits + new Release chapter -> Edition 2
    const ds2 = makeDataset('cccc3333dddd4444', 42, true);
    const ed2 = applyLivingBookState(
      generateStoryBookFromLiveGitHub(ds2),
      ed1,
      ds2,
      '2026-01-10T10:00:00Z'
    );

    expect(ed2.livingBook?.editionNumber).toBe(2);
    expect(ed2.livingBook?.lastIndexedSha).toBe('cccc3333dddd4444');
    expect(ed2.livingBook?.changelog).toHaveLength(2);
    expect(ed2.livingBook?.changelog[0].newCommitsCount).toBe(42);
    expect(ed2.livingBook?.changelog[0].addedChapters.length).toBeGreaterThanOrEqual(1);
    expect(ed2.livingBook?.changelog[0].summary).toContain('+42 new commits');

    // Closing page in both editions includes the Living Edition Changelog
    const devClosing = ed2.editions.developer.pages.find((p) => p.layout === 'closing');
    const prodClosing = ed2.editions.product.pages.find((p) => p.layout === 'closing');
    expect(
      devClosing?.body?.some((b) => resolveLocalizedText(b).includes('Living Edition Changelog —'))
    ).toBe(true);
    expect(
      prodClosing?.body?.some((b) => resolveLocalizedText(b).includes('Edition 2'))
    ).toBe(true);
  });

  it('tracks key file git blob SHAs and flags affected chapters when a key file changes', () => {
    const ds1 = makeDataset('aaaa1111bbbb2222');
    ds1.keyFileBlobShas = {
      'README.md': '1111111111111111111111111111111111111111',
      Gemfile: '2222222222222222222222222222222222222222',
    };

    const ed1 = applyLivingBookState(
      generateStoryBookFromLiveGitHub(ds1),
      null,
      ds1,
      '2026-01-01T10:00:00Z'
    );
    expect(ed1.livingBook?.trackedBlobShas).toEqual(ds1.keyFileBlobShas);

    const ds2 = makeDataset('cccc3333dddd4444', 5);
    ds2.keyFileBlobShas = {
      'README.md': '9999999999999999999999999999999999999999', // changed!
      Gemfile: '2222222222222222222222222222222222222222',
    };

    const ed2 = applyLivingBookState(
      generateStoryBookFromLiveGitHub(ds2),
      ed1,
      ds2,
      '2026-01-12T10:00:00Z'
    );
    expect(ed2.livingBook?.editionNumber).toBe(2);
    expect(ed2.livingBook?.changelog[0].changedKeyFiles).toEqual(['README.md']);
    expect(ed2.livingBook?.changelog[0].affectedChapters?.length).toBeGreaterThanOrEqual(1);
    expect(ed2.livingBook?.changelog[0].affectedChapters?.[0].changedFiles).toContain('README.md');
    expect(ed2.livingBook?.changelog[0].summary).toContain('Key files changed: README.md');
  });
});
