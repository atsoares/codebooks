import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../index';
import {
  fetchTrendingGitHubRepos,
  getFallbackTrendingRepos,
  parseGitHubTrendingHtml,
  resetTrendingCacheForTests,
} from './trendingClient';

const SAMPLE_TRENDING_HTML = `
<article class="Box-row">
  <h2><a href="/NVIDIA/NOCA">NVIDIA / NOCA</a></h2>
  <p>NVIDIA Open Computer Agent (NOCA)</p>
  <span itemprop="programmingLanguage">Python</span>
  <a href="/NVIDIA/NOCA/stargazers">7,867</a>
  <span>2,494 stars today</span>
</article>
<article class="Box-row">
  <h2><a href="/google/GNM">google / GNM</a></h2>
  <p>Parametric human models and perception stacks</p>
  <span itemprop="programmingLanguage">Python</span>
  <a href="/google/GNM/stargazers">7,959</a>
  <span>2,300 stars today</span>
</article>
<article class="Box-row">
  <h2><a href="/deepseek-ai/3FS">deepseek-ai / 3FS</a></h2>
  <p>High-performance distributed file system</p>
  <span itemprop="programmingLanguage">C++</span>
  <a href="/deepseek-ai/3FS/stargazers">12,001</a>
  <span>568 stars today</span>
</article>
`;

describe('trendingClient & Home showcase endpoints', () => {
  beforeEach(() => {
    resetTrendingCacheForTests();
  });

  it('parses official github.com/trending HTML in exact ranking order with starsToday', async () => {
    let calls = 0;
    const mockFetch = (async () => {
      calls += 1;
      return new Response(SAMPLE_TRENDING_HTML, {
        status: 200,
        headers: { 'Content-Type': 'text/html' },
      });
    }) as typeof fetch;

    const first = await fetchTrendingGitHubRepos({ fetchImpl: mockFetch });
    const second = await fetchTrendingGitHubRepos({ fetchImpl: mockFetch });

    expect(calls).toBe(1);
    expect(first).toHaveLength(3);
    expect(first[0]?.rank).toBe(1);
    expect(first[0]?.fullName).toBe('NVIDIA/NOCA');
    expect(first[0]?.stars).toBe(7867);
    expect(first[0]?.starsToday).toBe(2494);
    expect(first[2]?.fullName).toBe('deepseek-ai/3FS');
    expect(first[2]?.language).toBe('C++');
    expect(second).toEqual(first);
  });

  it('parseGitHubTrendingHtml preserves exact ordering directly', () => {
    const parsed = parseGitHubTrendingHtml(SAMPLE_TRENDING_HTML);
    expect(parsed.map((r) => r.fullName)).toEqual([
      'NVIDIA/NOCA',
      'google/GNM',
      'deepseek-ai/3FS',
    ]);
  });

  it('falls back cleanly to curated trending repos when GitHub fails', async () => {
    const failingFetch = (async () => new Response('rate limited', { status: 403 })) as typeof fetch;

    const items = await fetchTrendingGitHubRepos({ fetchImpl: failingFetch });
    expect(items).toEqual(getFallbackTrendingRepos());
    expect(items.some((i) => i.fullName === 'kalil0321/reverse-api-engineer')).toBe(true);
  });

  it('exposes GET /api/trending, /api/collections, /api/collections/:slug, and /api/books/most-read', async () => {
    const failingFetch = (async () => new Response('offline', { status: 503 })) as typeof fetch;
    const app = createApp({ fetchImpl: failingFetch });

    const trendingRes = await app.request('/api/trending');
    expect(trendingRes.status).toBe(200);
    expect(trendingRes.headers.get('Cache-Control')).toContain('s-maxage=1800');
    const trendingJson = (await trendingRes.json()) as { items: unknown[] };
    expect(trendingJson.items.length).toBeGreaterThanOrEqual(4);

    const colsRes = await app.request('/api/collections');
    expect(colsRes.status).toBe(200);
    const colsJson = (await colsRes.json()) as {
      collections: Array<{ slug: string; kind: string }>;
    };
    const careerSlugs = colsJson.collections
      .filter((c) => c.kind === 'career')
      .map((c) => c.slug);
    const githubSlugs = colsJson.collections
      .filter((c) => c.kind === 'github')
      .map((c) => c.slug);

    expect(careerSlugs).toContain('ai-systems-infra');
    expect(careerSlugs).toContain('ai-security-governance');
    expect(careerSlugs).toContain('agentic-product-ux');
    expect(careerSlugs).toContain('physical-ai-robotics');
    expect(careerSlugs).toContain('backend-apis');
    expect(careerSlugs).toContain('frontend-ui-architecture');

    expect(githubSlugs).toContain('made-in-brazil');
    expect(githubSlugs).toContain('game-engines');
    expect(githubSlugs).toContain('choosing-projects');
    expect(githubSlugs.length).toBeGreaterThanOrEqual(40);

    const brRes = await app.request('/api/collections/made-in-brazil');
    expect(brRes.status).toBe(200);
    const brJson = (await brRes.json()) as { collection: { slug: string; items: unknown[] } };
    expect(brJson.collection.slug).toBe('made-in-brazil');
    expect(brJson.collection.items.length).toBeGreaterThanOrEqual(3);

    const aiTrackRes = await app.request('/api/collections/ai-systems-infra');
    expect(aiTrackRes.status).toBe(200);
    const aiTrackJson = (await aiTrackRes.json()) as {
      collection: { slug: string; kind: string; items: Array<{ fullName: string }> };
    };
    expect(aiTrackJson.collection.kind).toBe('career');
    expect(aiTrackJson.collection.items.some((i) => i.fullName === 'vllm-project/vllm')).toBe(true);

    const sitemapRes = await app.request('/sitemap.xml');
    expect(sitemapRes.status).toBe(200);
    const sitemapXml = await sitemapRes.text();
    for (const slug of [
      'ai-systems-infra',
      'backend-apis',
      'frontend-ui-architecture',
      'made-in-brazil',
      'game-engines',
    ]) {
      expect(sitemapXml).toContain(`/collections/${slug}</loc>`);
    }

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
