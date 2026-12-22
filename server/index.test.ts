import { describe, expect, it, vi } from 'vitest';
import type { DiscoveryEntity, DiscoveryItem } from '../src/types/editorial';
import type { StoryBook } from '../src/types/storybook';
import type {
  BookRepository,
  DiscoveryEntityPatch,
  DiscoveryRepository,
} from './core/repositories';
import { toDiscoveryEntity } from './editorial/discoveryStore';
import { listCuratedFallbackBooks } from './github/curatedFallbacks';
import { fetchLiveGitHubDataset } from './github/githubClient';
import { createApp, injectOpenGraphMeta } from './index';

/**
 * In-memory async repository implementations proving Cloud/Enterprise storage
 * can plug into the Application Core without touching server/index.ts or node:fs.
 */
class InMemoryAsyncBookRepo implements BookRepository {
  private readonly store = new Map<string, StoryBook>();

  async get(owner: string, repo: string): Promise<StoryBook | null> {
    return this.store.get(`${owner}/${repo}`.toLowerCase()) ?? null;
  }

  async save(owner: string, repo: string, book: StoryBook): Promise<void> {
    this.store.set(`${owner}/${repo}`.toLowerCase(), book);
  }

  async listAll(): Promise<StoryBook[]> {
    return Array.from(this.store.values());
  }
}

class InMemoryAsyncDiscoveryRepo implements DiscoveryRepository {
  private readonly store = new Map<string, DiscoveryEntity[]>();

  async saveAll(
    owner: string,
    repo: string,
    items: DiscoveryItem[]
  ): Promise<DiscoveryEntity[]> {
    const key = `${owner}/${repo}`.toLowerCase();
    const entities = items.map((item) => toDiscoveryEntity(`${owner}/${repo}`, item));
    this.store.set(key, entities);
    return entities;
  }

  async list(owner: string, repo: string): Promise<DiscoveryEntity[]> {
    return this.store.get(`${owner}/${repo}`.toLowerCase()) ?? [];
  }

  async getById(
    owner: string,
    repo: string,
    discoveryId: string
  ): Promise<DiscoveryEntity | null> {
    const list = await this.list(owner, repo);
    return list.find((d) => d.discovery_id === discoveryId) ?? null;
  }

  async update(
    owner: string,
    repo: string,
    discoveryId: string,
    patch: DiscoveryEntityPatch
  ): Promise<DiscoveryEntity | null> {
    const list = await this.list(owner, repo);
    const target = list.find((d) => d.discovery_id === discoveryId);
    if (!target) return null;
    if (patch.status) target.status = patch.status;
    if (typeof patch.approved_for_writing === 'boolean') {
      target.approved_for_writing = patch.approved_for_writing;
    }
    if (patch.chapter_recommendation) {
      target.chapter_recommendation = patch.chapter_recommendation;
    }
    return target;
  }
}

describe('GitHub Project Storybook API — Decoupled Core & Storage Injection', () => {
  it('responds to /api/health without leaking token values and reflects injected token presence', async () => {
    const app = createApp({
      bookRepository: new InMemoryAsyncBookRepo(),
      discoveryRepository: new InMemoryAsyncDiscoveryRepo(),
      resolveGitHubToken: () => 'ghp_test_never_leak_this_value',
    });

    const res = await app.request('/api/health');
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.status).toBe('ok');
    expect(body.githubTokenConfigured).toBe(true);
    expect(JSON.stringify(body)).not.toContain('ghp_test_never_leak_this_value');
  });

  it('serves books from an injected async BookRepository without touching filesystem', async () => {
    const bookRepo = new InMemoryAsyncBookRepo();
    const sample = listCuratedFallbackBooks()[0];
    await bookRepo.save('acme', 'widget', {
      ...sample,
      id: 'acme-widget',
      owner: 'acme',
      repo: 'widget',
      provenance: 'live_github',
    });

    const app = createApp({
      bookRepository: bookRepo,
      discoveryRepository: new InMemoryAsyncDiscoveryRepo(),
    });

    const listRes = await app.request('/api/books');
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as { books: Array<{ id: string }> };
    expect(listBody.books.some((b) => b.id === 'acme-widget')).toBe(true);

    const getRes = await app.request('/api/books/acme/widget');
    expect(getRes.status).toBe(200);
    const getBody = (await getRes.json()) as { book: { id: string } };
    expect(getBody.book.id).toBe('acme-widget');
  });

  it('blocks cross-origin and non-JSON CSRF attempts on POST /api/books/analyze', async () => {
    const app = createApp({
      bookRepository: new InMemoryAsyncBookRepo(),
      discoveryRepository: new InMemoryAsyncDiscoveryRepo(),
    });

    const crossOriginRes = await app.request('/api/books/analyze', {
      method: 'POST',
      headers: {
        Origin: 'https://evil.example.com',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ url: 'https://github.com/reactjs/rfcs' }),
    });
    expect(crossOriginRes.status).toBe(403);

    const textPlainRes = await app.request('/api/books/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ url: 'https://github.com/reactjs/rfcs' }),
    });
    expect(textPlainRes.status).toBe(415);
  });

  it('injects authToken cleanly into githubClient without reading global env when explicitly passed', async () => {
    const capturedAuthHeaders: Array<string | undefined> = [];
    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const headers = (init?.headers ?? {}) as Record<string, string>;
      capturedAuthHeaders.push(headers.Authorization);
      const url = String(input);
      if (url.endsWith('/repos/acme/demo')) {
        return new Response(
          JSON.stringify({
            name: 'demo',
            full_name: 'acme/demo',
            owner: { login: 'acme', html_url: 'https://github.com/acme' },
            html_url: 'https://github.com/acme/demo',
            description: 'Demo repo',
            created_at: '2024-01-01T00:00:00Z',
            updated_at: '2026-12-01T00:00:00Z',
            pushed_at: '2026-12-01T00:00:00Z',
            language: 'TypeScript',
            stargazers_count: 10,
            forks_count: 1,
            open_issues_count: 0,
            default_branch: 'main',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as unknown as typeof fetch;

    await fetchLiveGitHubDataset('acme', 'demo', {
      authToken: 'injected-token-xyz',
      fetchImpl: mockFetch,
    });
    expect(capturedAuthHeaders[0]).toBe('Bearer injected-token-xyz');

    capturedAuthHeaders.length = 0;
    await fetchLiveGitHubDataset('acme', 'demo', {
      authToken: '',
      fetchImpl: mockFetch,
    });
    expect(capturedAuthHeaders[0]).toBeUndefined();
  });

  it('injects strictly escaped dynamic Open Graph and Twitter meta tags per book route', () => {
    const template = `<!doctype html><html><head>
      <title>Codebooks — The Developer Library</title>
      <meta name="description" content="default" />
      <meta property="og:title" content="Codebooks" />
      <meta property="og:description" content="default" />
      <meta name="twitter:title" content="Codebooks" />
      <meta name="twitter:description" content="default" />
    </head></html>`;

    const rendered = injectOpenGraphMeta(template, {
      title: 'Reverse API <script> & "Friends" — Codebooks',
      description: 'Deterministic 10-chapter engineering book.',
      url: 'https://codebooks.dev/book/kalil0321/reverse-api-engineer',
    });

    expect(rendered).toContain(
      '<title>Reverse API &lt;script&gt; &amp; &quot;Friends&quot; — Codebooks</title>'
    );
    expect(rendered).toContain(
      '<meta property="og:url" content="https://codebooks.dev/book/kalil0321/reverse-api-engineer" />'
    );
    expect(rendered).toContain(
      '<meta name="twitter:description" content="Deterministic 10-chapter engineering book." />'
    );
    expect(rendered).not.toContain('<script>');
  });
});
