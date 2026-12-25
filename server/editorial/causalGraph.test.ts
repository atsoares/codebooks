import { describe, expect, it } from 'vitest';
import { generateStoryBookFromLiveGitHub } from '../github/bookGenerator';
import type { RawGitHubDataset } from '../github/githubClient';
import { buildRepositoryCausalGraph, extractIssueReferences } from './causalGraph';

function makeCausalDataset(): RawGitHubDataset {
  return {
    repo: {
      name: 'engine',
      full_name: 'acme/engine',
      owner: { login: 'acme', html_url: 'https://github.com/acme' },
      html_url: 'https://github.com/acme/engine',
      description: 'High-throughput event ingestion engine.',
      created_at: '2022-01-01T00:00:00Z',
      updated_at: '2025-02-01T00:00:00Z',
      pushed_at: '2025-02-01T00:00:00Z',
      language: 'Rust',
      stargazers_count: 500,
      forks_count: 45,
      open_issues_count: 12,
      default_branch: 'main',
    },
    readmeExcerpt: 'Engine processes streaming telemetry with strict backpressure and low memory overhead.',
    topLevelEntries: [
      { name: 'src', path: 'src', type: 'dir' },
      { name: 'docs', path: 'docs', type: 'dir' },
    ],
    languages: ['Rust', 'TypeScript'],
    issues: [
      {
        number: 10,
        title: 'Memory leak under high concurrency worker crash',
        state: 'closed',
        created_at: '2023-03-01T10:00:00Z',
        updated_at: '2023-04-01T10:00:00Z',
        html_url: 'https://github.com/acme/engine/issues/10',
        body: 'Workers hit OOM under sustained burst traffic.',
        comments: 28,
        user: { login: 'alice', html_url: 'https://github.com/alice' },
      },
    ],
    pulls: [
      {
        number: 42,
        title: 'Fix worker memory leak with bounded async channel',
        state: 'closed',
        merged_at: '2023-03-18T12:00:00Z',
        created_at: '2023-03-10T12:00:00Z',
        updated_at: '2023-03-18T12:00:00Z',
        html_url: 'https://github.com/acme/engine/pull/42',
        body: 'Fixes #10 by bounding the internal channel capacity.',
        user: { login: 'bob', html_url: 'https://github.com/bob' },
        comments: 14,
      },
      {
        number: 55,
        title: 'Revert "Fix worker memory leak with bounded async channel" (#42)',
        state: 'closed',
        merged_at: '2023-03-22T09:00:00Z',
        created_at: '2023-03-21T09:00:00Z',
        updated_at: '2023-03-22T09:00:00Z',
        html_url: 'https://github.com/acme/engine/pull/55',
        body: 'Reverts #42 due to deadlock under backpressure.',
        user: { login: 'alice', html_url: 'https://github.com/alice' },
        comments: 9,
      },
      {
        number: 60,
        title: 'Experimental lock-free ring buffer for worker queue',
        state: 'closed',
        merged_at: null,
        created_at: '2023-05-01T10:00:00Z',
        updated_at: '2023-05-12T10:00:00Z',
        html_url: 'https://github.com/acme/engine/pull/60',
        body: 'Alternative to #42 using an unsafe ring buffer.',
        user: { login: 'carol', html_url: 'https://github.com/carol' },
        comments: 11,
      },
      {
        number: 64,
        title: 'Draft zero-copy mmap queue prototype',
        state: 'closed',
        merged_at: null,
        created_at: '2023-06-01T10:00:00Z',
        updated_at: '2023-06-15T10:00:00Z',
        html_url: 'https://github.com/acme/engine/pull/64',
        body: 'Explores disk-backed mmap queue.',
        user: { login: 'carol', html_url: 'https://github.com/carol' },
        comments: 6,
      },
    ],
    closedUnmergedComments: [
      {
        parentType: 'pull_request',
        parentNumber: 60,
        parentTitle: 'Experimental lock-free ring buffer for worker queue',
        parentUrl: 'https://github.com/acme/engine/pull/60',
        commentUrl: 'https://github.com/acme/engine/pull/60#issuecomment-999',
        author: 'alice',
        date: '2023-05-12',
        body: 'Closing this in favor of a simpler bounded channel with explicit backpressure; the unsafe ring buffer adds too much maintenance risk.',
      },
    ],
    commits: [
      {
        sha: 'abc1234567890',
        html_url: 'https://github.com/acme/engine/commit/abc1234567890',
        commit: {
          message: 'Add backpressure telemetry (#55)',
          author: { name: 'Alice', date: '2023-04-02T12:00:00Z' },
        },
        author: { login: 'alice', html_url: 'https://github.com/alice' },
      },
    ],
    releases: [
      {
        id: 1,
        tag_name: 'v1.0.0',
        name: 'v1.0.0',
        published_at: '2023-01-15T00:00:00Z',
        created_at: '2023-01-15T00:00:00Z',
        html_url: 'https://github.com/acme/engine/releases/tag/v1.0.0',
        body: 'Initial stable release.',
      },
      {
        id: 2,
        tag_name: 'v1.1.0',
        name: 'v1.1.0',
        published_at: '2023-04-10T00:00:00Z',
        created_at: '2023-04-10T00:00:00Z',
        html_url: 'https://github.com/acme/engine/releases/tag/v1.1.0',
        body: 'Hardened worker queue after #55.',
      },
    ],
    contributors: [
      { login: 'alice', html_url: 'https://github.com/alice', contributions: 120 },
      { login: 'bob', html_url: 'https://github.com/bob', contributions: 85 },
      { login: 'carol', html_url: 'https://github.com/carol', contributions: 40 },
    ],
    limitations: ['Sample dataset for causal graph unit test.'],
  };
}

describe('causalGraph — T15 cross-artifact chains & T07 closing rationale', () => {
  it('extracts typed GitHub #NNN references with strict precedence', () => {
    const refs = extractIssueReferences(
      'Reverts #42. Supersedes #19. Fixes #10 and mentions #99 for context.'
    );
    expect(refs).toEqual([
      { number: 42, linkType: 'revert_chain' },
      { number: 19, linkType: 'supersedes' },
      { number: 10, linkType: 'explicit_fix' },
      { number: 99, linkType: 'explicit_reference' },
    ]);
  });

  it('connects Issue #10 -> PR #42 (fix) -> PR #55 (revert) -> PR #60 (alternative) -> v1.1.0 into a verified causal arc', () => {
    const graph = buildRepositoryCausalGraph(makeCausalDataset());
    expect(graph.directEdgeCount).toBeGreaterThanOrEqual(4);
    expect(graph.arcs.length).toBeGreaterThanOrEqual(1);

    const primaryArc = graph.arcs[0];
    expect(primaryArc.hasDirectCausalLinks).toBe(true);
    const ids = primaryArc.nodes.map((n) => n.identifier);
    expect(ids).toContain('Issue #10');
    expect(ids).toContain('PR #42');
    expect(ids).toContain('PR #55');
    expect(primaryArc.edges.some((e) => e.linkType === 'explicit_fix')).toBe(true);
    expect(primaryArc.edges.some((e) => e.linkType === 'revert_chain')).toBe(true);
    expect(primaryArc.edges.some((e) => e.linkType === 'supersedes')).toBe(true);
  });

  it('composes multi-page causal chapters and embeds verbatim closing rationale for unmerged PRs (T07)', () => {
    const book = generateStoryBookFromLiveGitHub(makeCausalDataset());
    const devPages = book.editions.developer.pages;

    // Causal chain page generated and linked to a chapter
    const causalChainPage = devPages.find((p) => p.id.endsWith('-causal-chain'));
    expect(causalChainPage).toBeDefined();
    expect(causalChainPage!.timelineEvents?.length).toBeGreaterThanOrEqual(2);

    // Chapter owning the causal arc should span 3 non-filler pages (opening + body + causal chain,
    // without the redundant causal-implications filler page)
    const causalChapterPages = devPages.filter((p) => p.chapterId === causalChainPage!.chapterId);
    expect(causalChapterPages.length).toBe(3);
    expect(devPages.some((p) => p.id.endsWith('-causal-implications'))).toBe(false);

    // Verbatim closing rationale page generated for unmerged PR #60
    const closingPage = devPages.find((p) => p.id.endsWith('-closing-rationale'));
    expect(closingPage).toBeDefined();
    expect(closingPage!.discussions?.[0]?.originalQuote).toContain('unsafe ring buffer');

    // TOC startPageNumber matches actual chapter opening pageNumber
    const tocPage = devPages.find((p) => p.layout === 'table-of-contents');
    expect(tocPage?.tocEntries?.length).toBeGreaterThan(0);
    for (const entry of tocPage!.tocEntries!) {
      const opening = devPages.find(
        (p) => p.chapterId === entry.chapterId && p.layout === 'chapter-opening'
      );
      expect(opening?.pageNumber).toBe(entry.startPageNumber);
    }
  });
});
