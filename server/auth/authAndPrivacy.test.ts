import { describe, expect, it, vi } from 'vitest';
import type { BookRepository, DiscoveryRepository } from '../core/repositories';
import { listCuratedFallbackBooks } from '../github/curatedFallbacks';
import { createApp } from '../index';
import {
  InMemoryRedactedShareStore,
  redactPrivateBookForSharing,
} from './redactedShareStore';
import {
  InMemorySessionStore,
  SESSION_COOKIE_NAME,
} from './sessionStore';

function createSpyRepos() {
  const saveBook = vi.fn(async () => {});
  const saveDiscoveries = vi.fn(async () => []);
  const bookRepository: BookRepository = {
    listAll: async () => [],
    get: async () => null,
    save: saveBook,
  };
  const discoveryRepository: DiscoveryRepository = {
    list: async () => [],
    getById: async () => null,
    saveAll: saveDiscoveries,
    update: async () => null,
  };
  return { bookRepository, discoveryRepository, saveBook, saveDiscoveries };
}

describe('GitHub Auth, Private Zero-Storage, Public Profile Shelf & Redacted Share Security', () => {
  it('blocks unauthenticated access to personal repos and private share creation (401)', async () => {
    const app = createApp({ ...createSpyRepos() });

    const reposRes = await app.request('/api/auth/repos');
    expect(reposRes.status).toBe(401);

    const shareRes = await app.request('/api/shares/private', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ allowSharePrivate: true, book: listCuratedFallbackBooks()[0] }),
    });
    expect(shareRes.status).toBe(401);
  });

  it('redacts ALL repo/PR/commit/issue URLs server-side while preserving ONLY public contributor links, and enforces owner-only revoke (403 cross-user)', async () => {
    const sessionStore = new InMemorySessionStore();
    const shareStore = new InMemoryRedactedShareStore();
    const aliceSess = sessionStore.createSession(
      { login: 'alice', profileUrl: 'https://github.com/alice' },
      'gho_alice_ephemeral_token'
    );
    const bobSess = sessionStore.createSession(
      { login: 'bob', profileUrl: 'https://github.com/bob' },
      'gho_bob_ephemeral_token'
    );

    const app = createApp({
      ...createSpyRepos(),
      sessionStore,
      redactedShareStore: shareStore,
    });

    const sampleBook = listCuratedFallbackBooks()[0];
    const createRes = await app.request('/api/shares/private', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `${SESSION_COOKIE_NAME}=${aliceSess.sessionId}`,
      },
      body: JSON.stringify({ allowSharePrivate: true, book: sampleBook }),
    });
    expect(createRes.status).toBe(200);
    const created = (await createRes.json()) as { token: string; sharePath: string };
    expect(created.token.length).toBeGreaterThanOrEqual(24);

    // Public reader (no cookie) can read the redacted book
    const readRes = await app.request(`/api/shares/${created.token}`);
    expect(readRes.status).toBe(200);
    const { book: sharedBook } = (await readRes.json()) as {
      book: ReturnType<typeof redactPrivateBookForSharing>;
    };
    expect(sharedBook.isPrivate).toBe(true);
    expect(sharedBook.isRedactedShare).toBe(true);
    expect(sharedBook.repoUrl).toBe('');

    // Verify zero non-contributor URLs remain in either edition
    for (const edition of [sharedBook.editions.developer, sharedBook.editions.product]) {
      for (const page of edition.pages) {
        for (const ev of page.evidence) expect(ev.url).toBe('');
        for (const ref of page.referenceIndex ?? []) expect(ref.url).toBe('');
        for (const disc of page.discussions ?? []) expect(disc.evidenceUrl).toBe('');
      }
    }
    // Contributor GitHub profile links MUST remain intact
    expect(sharedBook.contributors.length).toBeGreaterThan(0);
    for (const c of sharedBook.contributors) {
      expect(c.profileUrl).toMatch(/^https:\/\/github\.com\/[a-zA-Z0-9-]+$/);
    }

    // Cross-user AuthZ: Bob CANNOT revoke Alice's share link (403)
    const bobRevoke = await app.request(`/api/shares/${created.token}`, {
      method: 'DELETE',
      headers: { Cookie: `${SESSION_COOKIE_NAME}=${bobSess.sessionId}` },
    });
    expect(bobRevoke.status).toBe(403);

    // Owner Alice CAN revoke her own link -> subsequent GET returns 404
    const aliceRevoke = await app.request(`/api/shares/${created.token}`, {
      method: 'DELETE',
      headers: { Cookie: `${SESSION_COOKIE_NAME}=${aliceSess.sessionId}` },
    });
    expect(aliceRevoke.status).toBe(200);

    const afterRevoke = await app.request(`/api/shares/${created.token}`);
    expect(afterRevoke.status).toBe(404);
  });

  it('public profile shelf strictly excludes private repositories and validates usernames', async () => {
    const mockFetch: typeof fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/users/octocat')) {
        return new Response(
          JSON.stringify({
            login: 'octocat',
            name: 'The Octocat',
            avatar_url: 'https://avatars.githubusercontent.com/u/583231',
            html_url: 'https://github.com/octocat',
          }),
          { status: 200 }
        );
      }
      if (url.includes('/users/octocat/repos')) {
        return new Response(
          JSON.stringify([
            {
              name: 'public-demo',
              full_name: 'octocat/public-demo',
              owner: { login: 'octocat', html_url: 'https://github.com/octocat' },
              html_url: 'https://github.com/octocat/public-demo',
              description: 'Public repository',
              created_at: '2022-01-01T00:00:00Z',
              updated_at: '2026-01-01T00:00:00Z',
              pushed_at: '2026-01-01T00:00:00Z',
              language: 'TypeScript',
              stargazers_count: 10,
              forks_count: 2,
              open_issues_count: 1,
              default_branch: 'main',
              private: false,
            },
            {
              name: 'octocat',
              full_name: 'octocat/octocat',
              owner: { login: 'octocat', html_url: 'https://github.com/octocat' },
              html_url: 'https://github.com/octocat/octocat',
              description: 'Special GitHub profile README repo — must be excluded',
              created_at: '2021-01-01T00:00:00Z',
              updated_at: '2026-01-01T00:00:00Z',
              pushed_at: '2026-01-01T00:00:00Z',
              language: null,
              stargazers_count: 5,
              forks_count: 0,
              open_issues_count: 0,
              default_branch: 'main',
              private: false,
            },
            {
              name: 'leaked-private-repo',
              full_name: 'octocat/leaked-private-repo',
              owner: { login: 'octocat', html_url: 'https://github.com/octocat' },
              html_url: 'https://github.com/octocat/leaked-private-repo',
              description: 'Must NEVER appear in public profile mode',
              created_at: '2024-01-01T00:00:00Z',
              updated_at: '2026-01-01T00:00:00Z',
              pushed_at: '2026-01-01T00:00:00Z',
              language: 'Rust',
              stargazers_count: 0,
              forks_count: 0,
              open_issues_count: 0,
              default_branch: 'main',
              private: true,
            },
          ]),
          { status: 200 }
        );
      }
      return new Response('{}', { status: 404 });
    });

    const app = createApp({ ...createSpyRepos(), fetchImpl: mockFetch });

    const invalidRes = await app.request('/api/profiles/bad..user/books');
    expect(invalidRes.status).toBe(400);

    const res = await app.request('/api/profiles/octocat/books');
    expect(res.status).toBe(200);
    const data = (await res.json()) as { books: Array<{ repo: string; isPrivate?: boolean }> };
    expect(data.books.map((b) => b.repo)).toEqual(['public-demo']);
    expect(data.books.some((b) => b.repo === 'leaked-private-repo')).toBe(false);
  });

  it('requires explicit consent for private repos and guarantees ZERO disk persistence when authorized', async () => {
    const spies = createSpyRepos();
    const sessionStore = new InMemorySessionStore();
    const sess = sessionStore.createSession(
      { login: 'alice', profileUrl: 'https://github.com/alice' },
      'gho_alice_token'
    );

    const mockFetch: typeof fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/repos/alice/secret-app')) {
        return new Response(
          JSON.stringify({
            name: 'secret-app',
            full_name: 'alice/secret-app',
            owner: { login: 'alice', html_url: 'https://github.com/alice' },
            html_url: 'https://github.com/alice/secret-app',
            description: 'Internal private project',
            created_at: '2025-01-01T00:00:00Z',
            updated_at: '2026-01-01T00:00:00Z',
            pushed_at: '2026-01-01T00:00:00Z',
            language: 'TypeScript',
            stargazers_count: 0,
            forks_count: 0,
            open_issues_count: 0,
            default_branch: 'main',
            private: true,
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify([]), { status: 200 });
    });

    const app = createApp({
      ...spies,
      sessionStore,
      fetchImpl: mockFetch,
    });

    // Without allowPrivateConsent -> 403 PRIVATE_CONSENT_REQUIRED
    const blockedRes = await app.request('/api/books/analyze', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `${SESSION_COOKIE_NAME}=${sess.sessionId}`,
      },
      body: JSON.stringify({ url: 'alice/secret-app' }),
    });
    expect(blockedRes.status).toBe(403);
    expect(spies.saveBook).not.toHaveBeenCalled();
    expect(spies.saveDiscoveries).not.toHaveBeenCalled();

    // With explicit allowPrivateConsent: true -> 200 ephemeral, STILL ZERO disk writes!
    const allowedRes = await app.request('/api/books/analyze', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `${SESSION_COOKIE_NAME}=${sess.sessionId}`,
      },
      body: JSON.stringify({ url: 'alice/secret-app', allowPrivateConsent: true }),
    });
    expect(allowedRes.status).toBe(200);
    const body = (await allowedRes.json()) as {
      book: { isPrivate?: boolean };
      ephemeral?: boolean;
    };
    expect(body.book.isPrivate).toBe(true);
    expect(body.ephemeral).toBe(true);
    expect(spies.saveBook).not.toHaveBeenCalled();
    expect(spies.saveDiscoveries).not.toHaveBeenCalled();
  });
});
