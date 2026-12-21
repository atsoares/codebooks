import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { generateStoryBookFromLiveGitHub } from './bookGenerator';
import { BookCacheStore } from './cacheStore';
import type { RawGitHubDataset } from './githubClient';
import { parseGitHubRepoUrl } from './urlParser';

function makeDataset(overrides?: Partial<RawGitHubDataset>): RawGitHubDataset {
  return {
    repo: {
      name: 'rfcs',
      full_name: 'reactjs/rfcs',
      owner: { login: 'reactjs', html_url: 'https://github.com/reactjs' },
      html_url: 'https://github.com/reactjs/rfcs',
      description: 'RFCs for changes to React',
      created_at: '2018-01-19T00:00:00Z',
      updated_at: '2026-12-01T00:00:00Z',
      pushed_at: '2026-12-01T00:00:00Z',
      language: 'Markdown',
      topics: ['react', 'rfc'],
      stargazers_count: 5000,
      forks_count: 800,
      open_issues_count: 42,
      default_branch: 'main',
    },
    readmeExcerpt: 'RFCs for substantial changes to React before implementation.',
    topLevelEntries: [
      { name: 'text', path: 'text', type: 'dir' },
      { name: 'README.md', path: 'README.md', type: 'file' },
    ],
    languages: ['Markdown'],
    pulls: [
      {
        number: 68,
        title: 'React Hooks',
        state: 'closed',
        merged_at: '2019-02-01T00:00:00Z',
        created_at: '2018-10-25T00:00:00Z',
        updated_at: '2019-02-01T00:00:00Z',
        html_url: 'https://github.com/reactjs/rfcs/pull/68',
        body: 'Proposal for stateful logic reuse without classes.',
        user: { login: 'sebmarkbage', html_url: 'https://github.com/sebmarkbage' },
      },
      {
        number: 99,
        title: 'Superseded draft proposal',
        state: 'closed',
        merged_at: null,
        created_at: '2020-05-10T00:00:00Z',
        updated_at: '2020-08-12T00:00:00Z',
        html_url: 'https://github.com/reactjs/rfcs/pull/99',
        body: 'Closed without merge.',
        user: { login: 'author', html_url: 'https://github.com/author' },
      },
    ],
    issues: [
      {
        number: 12,
        title: 'Clarify RFC final comment period',
        state: 'open',
        created_at: '2019-03-01T00:00:00Z',
        updated_at: '2024-01-10T00:00:00Z',
        html_url: 'https://github.com/reactjs/rfcs/issues/12',
        body: 'Discussion on review timeline.',
        comments: 34,
        user: { login: 'reviewer', html_url: 'https://github.com/reviewer' },
      },
    ],
    commits: [
      {
        sha: 'abc1234',
        html_url: 'https://github.com/reactjs/rfcs/commit/abc1234',
        commit: { message: 'Add Hooks RFC', author: { name: 'Author', date: '2019-02-01T00:00:00Z' } },
        author: { login: 'sebmarkbage', html_url: 'https://github.com/sebmarkbage' },
      },
    ],
    releases: [],
    contributors: [
      { login: 'sebmarkbage', html_url: 'https://github.com/sebmarkbage', contributions: 40 },
    ],
    limitations: ['No formal GitHub Releases were published for this repository.'],
    ...overrides,
  };
}

describe('parseGitHubRepoUrl', () => {
  it('parses full URLs and owner/repo shorthand cleanly', () => {
    expect(parseGitHubRepoUrl('https://github.com/reactjs/rfcs')).toEqual({
      owner: 'reactjs',
      repo: 'rfcs',
      canonicalUrl: 'https://github.com/reactjs/rfcs',
      slug: 'reactjs-rfcs',
    });

    expect(parseGitHubRepoUrl('microsoft/vscode')).toEqual({
      owner: 'microsoft',
      repo: 'vscode',
      canonicalUrl: 'https://github.com/microsoft/vscode',
      slug: 'microsoft-vscode',
    });
  });

  it('rejects non-GitHub hosts and traversal attempts', () => {
    expect(() => parseGitHubRepoUrl('https://gitlab.com/foo/bar')).toThrow();
    expect(() => parseGitHubRepoUrl('https://github.com/..//etc')).toThrow();
    expect(() => parseGitHubRepoUrl('')).toThrow();
  });
});

describe('generateStoryBookFromLiveGitHub — Story Discovery & Multilingual Model', () => {
  it('discovers different chapter structures based on actual evidence (no fabricated chapters)', () => {
    // 1. RFC repo with PRs, closed unmerged PRs, issues, no releases
    const rfcBook = generateStoryBookFromLiveGitHub(makeDataset());
    expect(rfcBook.provenance).toBe('live_github');
    expect(rfcBook.sourceLanguage).toBe('en');
    expect(rfcBook.bookLanguage).toBe('en');
    const rfcChapterTitles = rfcBook.editions.developer.chapters.map((c) => c.title.default);
    expect(rfcChapterTitles.length).toBeGreaterThanOrEqual(2);
    expect(rfcChapterTitles.some((t) => t.includes('Problem Space'))).toBe(true);

    // 2. Tiny repo with zero PRs, zero issues, zero releases -> smaller honest book!
    const tinyBook = generateStoryBookFromLiveGitHub(
      makeDataset({
        repo: {
          ...makeDataset().repo,
          name: 'tiny-util',
          full_name: 'acme/tiny-util',
          owner: { login: 'acme', html_url: 'https://github.com/acme' },
          html_url: 'https://github.com/acme/tiny-util',
          language: 'TypeScript',
        },
        pulls: [],
        issues: [],
        releases: [],
        contributors: [],
      })
    );
    expect(tinyBook.editions.developer.chapters.length).toBe(1);
    expect(tinyBook.editions.developer.pages.length).toBeLessThan(
      rfcBook.editions.developer.pages.length
    );
  });

  it('produces distinct Developer and Product perspectives reusing the same underlying evidence', () => {
    const book = generateStoryBookFromLiveGitHub(makeDataset());
    expect(book.editions.developer.subtitle.default).not.toBe(
      book.editions.product.subtitle.default
    );
    expect(book.editions.developer.editorialNote.default).not.toBe(
      book.editions.product.editorialNote.default
    );
  });
});

describe('BookCacheStore', () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gh-book-cache-'));
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('stores and retrieves cached books cleanly with cached_github provenance', () => {
    const cache = new BookCacheStore(tmpDir);
    const book = generateStoryBookFromLiveGitHub(makeDataset());
    cache.set('reactjs', 'rfcs', book);

    const loaded = cache.get('reactjs', 'rfcs');
    expect(loaded).not.toBeNull();
    expect(loaded?.id).toBe('reactjs-rfcs');
    expect(loaded?.provenance).toBe('cached_github');
    expect(cache.listAll()).toHaveLength(1);
  });
});
