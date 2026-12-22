import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../index';
import {
  fetchTrendingGitHubRepos,
  getFallbackTrendingRepos,
  resetTrendingCacheForTests,
} from './trendingClient';

describe('trendingClient & Home showcase endpoints', () => {
  beforeEach(() => {
    resetTrendingCacheForTests();
  });

  it('parses live GitHub trending search results and caches them', async () => {
    let calls = 0;
    const mockFetch = (async () => {
      calls += 1;
      return new Response(
        JSON.stringify({
          items: [
            {
              name: 'alpha-engine',
              full_name: 'acme/alpha-engine',
              owner: { login: 'acme' },
              description: 'Fast deterministic engine',
              language: 'Rust',
              stargazers_count: 1200,
              html_url: 'https://github.com/acme/alpha-engine',
            },
            {
              name: 'beta-ui',
              full_name: 'acme/beta-ui',
              owner: { login: 'acme' },
              description: 'Clean design system',
              language: 'TypeScript',
              stargazers_count: 900,
              html_url: 'https://github.com/acme/beta-ui',
            },
            {
              name: 'gamma-api',
              full_name: 'acme/gamma-api',
              owner: { login: 'acme' },
              description: null,
              language: 'Python',
              stargazers_count: 650,
              html_url: 'https://github.com/acme/gamma-api',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch;

    const first = await fetchTrendingGitHubRepos({ fetchImpl: mockFetch });
    const second = await fetchTrendingGitHubRepos({ fetchImpl: mockFetch });

    expect(calls).toBe(1);
    expect(first).toHaveLength(3);
    expect(first[0]?.title).toBe('Alpha Engine');
    expect(first[0]?.language).toBe('Rust');
    expect(second).toEqual(first);
  });

  it('falls back cleanly to curated trending repos when GitHub API fails', async () => {
    const failingFetch = (async () => new Response('rate limited', { status: 403 })) as typeof fetch;

    const items = await fetchTrendingGitHubRepos({ fetchImpl: failingFetch });
    expect(items).toEqual(getFallbackTrendingRepos());
    expect(items.some((i) => i.fullName === 'kalil0321/reverse-api-engineer')).toBe(true);
  });

  it('exposes GET /api/trending and GET /api/books/most-read with cache headers', async () => {
    const failingFetch = (async () => new Response('offline', { status: 503 })) as typeof fetch;
    const app = createApp({ fetchImpl: failingFetch });

    const trendingRes = await app.request('/api/trending');
    expect(trendingRes.status).toBe(200);
    expect(trendingRes.headers.get('Cache-Control')).toContain('s-maxage=1800');
    const trendingJson = (await trendingRes.json()) as { items: unknown[] };
    expect(trendingJson.items.length).toBeGreaterThanOrEqual(4);

    const mostReadRes = await app.request('/api/books/most-read');
    expect(mostReadRes.status).toBe(200);
    expect(mostReadRes.headers.get('Cache-Control')).toContain('s-maxage=300');
    const mostReadJson = (await mostReadRes.json()) as {
      items: Array<{ repoSlug: string }>;
      isLiveRanking: boolean;
    };
    expect(mostReadJson.items.length).toBeGreaterThanOrEqual(3);
    expect(mostReadJson.isLiveRanking).toBe(false);
  });
});
