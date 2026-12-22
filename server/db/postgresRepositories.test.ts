import { describe, expect, it, vi } from 'vitest';
import {
  hashUserIdentifier,
  PostgresAnalyticsRepository,
  PostgresBookRepository,
  type SqlExecutor,
} from './postgresRepositories';
import { listCuratedFallbackBooks } from '../github/curatedFallbacks';

describe('PostgresBookRepository & PostgresAnalyticsRepository Privacy Boundaries', () => {
  it('refuses to persist private or redacted books to SQL storage', async () => {
    const query = vi.fn(async () => ({ rows: [] }));
    const db: SqlExecutor = { query };
    const repo = new PostgresBookRepository(db);
    const sample = listCuratedFallbackBooks()[0]!;

    await repo.save('owner', 'secret-repo', { ...sample, isPrivate: true });
    await repo.save('owner', 'redacted-repo', { ...sample, isRedactedShare: true });
    expect(query).not.toHaveBeenCalled();

    await repo.save('reactjs', 'rfcs', sample);
    expect(query).toHaveBeenCalledTimes(1);
  });

  it('strips publicRepoSlug whenever repoVisibility is private in analytics events', async () => {
    const calls: Array<{ text: string; params?: unknown[] }> = [];
    const db: SqlExecutor = {
      async query(text, params) {
        calls.push({ text, params });
        return { rows: [] };
      },
    };
    const analytics = new PostgresAnalyticsRepository(db);

    await analytics.record({
      eventName: 'book_generated',
      archetypeId: 'solo_service',
      repoVisibility: 'private',
      publicRepoSlug: 'atsoares/secret-company-repo',
      readingLanguage: 'pt-BR',
    });

    expect(calls).toHaveLength(1);
    // Parameter 4 ($4 = public_repo_slug) MUST be null for private repos
    expect(calls[0]!.params?.[3]).toBeNull();
  });

  it('hashes user identifiers deterministically without exposing raw GitHub handles', () => {
    const h1 = hashUserIdentifier('AtSoares', 'salt-1');
    const h2 = hashUserIdentifier('atsoares', 'salt-1');
    expect(h1).toBe(h2);
    expect(h1.length).toBe(24);
    expect(h1).not.toContain('atsoares');
  });
});
