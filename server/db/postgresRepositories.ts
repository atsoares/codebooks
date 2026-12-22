import { createHash } from 'node:crypto';
import type { StoryBook } from '../../src/types/storybook';
import type { BookRepository } from '../core/repositories';

export interface SqlQueryResult<T = Record<string, unknown>> {
  rows: T[];
}

export interface SqlExecutor {
  query<T = Record<string, unknown>>(
    text: string,
    params?: unknown[]
  ): Promise<SqlQueryResult<T>>;
}

export interface AnalyticsEventInput {
  eventName:
    | 'book_generated'
    | 'oauth_login'
    | 'reading_mode_switched'
    | 'language_switched'
    | 'pdf_exported'
    | 'markdown_exported'
    | 'colophon_opened'
    | 'author_studio_opened'
    | 'book_pinned_recommended'
    | 'share_clicked'
    | 'llm_enhanced'
    | 'llm_budget_fallback'
    | 'error_occurred';
  archetypeId?: string | null;
  repoVisibility?: 'public' | 'private' | null;
  /** Automatically stripped to null whenever repoVisibility === 'private'. */
  publicRepoSlug?: string | null;
  readingMode?: 'flipbook' | 'pdf' | null;
  readingLanguage?: 'en' | 'pt-BR' | null;
  durationMs?: number | null;
  /** Optional salted/hashed user identifier — NEVER raw OAuth tokens or emails. */
  userHash?: string | null;
  metadata?: Record<string, string | number | boolean | null>;
}

export interface MostReadBookStat {
  repoSlug: string;
  reads: number;
}

export interface AnalyticsRepository {
  record(event: AnalyticsEventInput): Promise<void>;
  getMostReadPublicBooks?(limit?: number): Promise<MostReadBookStat[]>;
}

/**
 * Privacy-safe one-way hash for correlating anonymous sessions/users in analytics
 * without storing raw GitHub handles or PII.
 */
export function hashUserIdentifier(rawLogin: string, salt = process.env.ANALYTICS_SALT || 'codebooks-v1'): string {
  return createHash('sha256').update(`${salt}:${rawLogin.toLowerCase()}`).digest('hex').slice(0, 24);
}

/**
 * Local Open-Source Mode: zero database dependency, zero tracking.
 */
export class NoopAnalyticsRepository implements AnalyticsRepository {
  async record(_event: AnalyticsEventInput): Promise<void> {
    // Intentionally a no-op in local open-source mode
  }

  async getMostReadPublicBooks(_limit = 6): Promise<MostReadBookStat[]> {
    return [];
  }
}

/**
 * Production Postgres BookRepository.
 * Security Invariant: REFUSES to persist any private or redacted book (`book.isPrivate === true`).
 */
export class PostgresBookRepository implements BookRepository {
  constructor(private readonly db: SqlExecutor) {}

  async get(owner: string, repo: string): Promise<StoryBook | null> {
    const slug = `${owner.toLowerCase()}/${repo.toLowerCase()}`;
    const res = await this.db.query<{ book_json: StoryBook }>(
      'SELECT book_json FROM public_books_cache WHERE repo_slug = $1 LIMIT 1',
      [slug]
    );
    return res.rows[0]?.book_json ?? null;
  }

  async save(owner: string, repo: string, book: StoryBook): Promise<void> {
    // Hard security boundary: private repositories NEVER touch SQL storage
    if (book.isPrivate || book.isRedactedShare) {
      return;
    }
    const slug = `${owner.toLowerCase()}/${repo.toLowerCase()}`;
    await this.db.query(
      `INSERT INTO public_books_cache (repo_slug, owner, repo, book_json, last_head_sha, updated_at)
       VALUES ($1, $2, $3, $4::jsonb, $5, NOW())
       ON CONFLICT (repo_slug) DO UPDATE SET
         book_json = EXCLUDED.book_json,
         last_head_sha = EXCLUDED.last_head_sha,
         updated_at = NOW()`,
      [slug, owner, repo, JSON.stringify(book), book.livingBook?.lastIndexedSha ?? null]
    );
  }

  async listAll(): Promise<StoryBook[]> {
    const res = await this.db.query<{ book_json: StoryBook }>(
      'SELECT book_json FROM public_books_cache ORDER BY updated_at DESC LIMIT 60'
    );
    return res.rows.map((r) => r.book_json);
  }
}

/**
 * Production Privacy-First AnalyticsRepository.
 * Security Invariant: Strictly strips `publicRepoSlug` whenever `repoVisibility === 'private'`.
 */
export class PostgresAnalyticsRepository implements AnalyticsRepository {
  constructor(private readonly db: SqlExecutor) {}

  async record(event: AnalyticsEventInput): Promise<void> {
    const safeSlug = event.repoVisibility === 'private' ? null : (event.publicRepoSlug ?? null);
    await this.db.query(
      `INSERT INTO analytics_events (
        event_name, archetype_id, repo_visibility, public_repo_slug,
        reading_mode, reading_language, duration_ms, user_hash, metadata
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb)`,
      [
        event.eventName,
        event.archetypeId ?? null,
        event.repoVisibility ?? null,
        safeSlug,
        event.readingMode ?? null,
        event.readingLanguage ?? null,
        typeof event.durationMs === 'number' ? Math.round(event.durationMs) : null,
        event.userHash ?? null,
        JSON.stringify(event.metadata ?? {}),
      ]
    );
  }

  async getMostReadPublicBooks(limit = 6): Promise<MostReadBookStat[]> {
    const safeLimit = Math.max(1, Math.min(20, Math.floor(limit)));
    const res = await this.db.query<{ repo_slug: string; reads: string | number }>(
      `SELECT public_repo_slug AS repo_slug, COUNT(*)::int AS reads
       FROM analytics_events
       WHERE public_repo_slug IS NOT NULL
         AND repo_visibility = 'public'
       GROUP BY public_repo_slug
       ORDER BY reads DESC
       LIMIT $1`,
      [safeLimit]
    );
    return res.rows.map((r) => ({
      repoSlug: r.repo_slug,
      reads: Number(r.reads) || 0,
    }));
  }
}
