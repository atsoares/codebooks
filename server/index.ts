import 'dotenv/config';
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { z } from 'zod';
import type { LibraryBookSummary, StoryBook } from '../src/types/storybook';
import type { BookRepository, DiscoveryRepository } from './core/repositories';
import { runEditorialDiscovery } from './editorial/discoveryEngine';
import { DiscoveryEntityStore } from './editorial/discoveryStore';
import { generateStoryBookFromLiveGitHub } from './github/bookGenerator';
import { BookCacheStore } from './github/cacheStore';
import {
  getCuratedFallbackBook,
  listCuratedFallbackBooks,
} from './github/curatedFallbacks';
import { fetchLiveGitHubDataset, GitHubApiError } from './github/githubClient';
import { parseGitHubRepoUrl } from './github/urlParser';

const AnalyzeRepoRequestSchema = z.object({
  url: z.string().trim().min(3).max(300),
  forceRefresh: z.boolean().optional(),
  useIllustrativeFallback: z.boolean().optional(),
});

const DiscoveryPatchSchema = z.object({
  status: z
    .enum([
      'candidate',
      'investigating',
      'evidence_verified',
      'editorial_approved',
      'chapter_ready',
      'rejected',
    ])
    .optional(),
  approved_for_writing: z.boolean().optional(),
  chapter_recommendation: z
    .enum(['standalone', 'section', 'feature', 'timeline', 'sidebar', 'needs-research'])
    .optional(),
});

function toLibrarySummary(book: StoryBook): LibraryBookSummary {
  return {
    id: book.id,
    owner: book.owner,
    repo: book.repo,
    repoUrl: book.repoUrl,
    title: book.title,
    subtitle: book.subtitle,
    description: book.description,
    period: book.period,
    updatedAt: book.updatedAt,
    primaryLanguage: book.primaryLanguage,
    provenance: book.provenance,
    visual: book.visual,
    userRelationship: book.userRelationship,
    userContributionsLabel: book.userContributionsLabel,
    contributorsCount: book.contributorsCount,
  };
}

const LOCAL_ORIGIN_REGEX = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i;

export interface CreateAppOptions {
  /** Local filesystem cache directory (used only when bookRepository is not injected). */
  cacheDir?: string;
  /** Local filesystem discoveries directory (used only when discoveryRepository is not injected). */
  discoveriesDir?: string;
  /** Storage-agnostic BookRepository (defaults to local BookCacheStore). */
  bookRepository?: BookRepository;
  /** Storage-agnostic DiscoveryRepository (defaults to local DiscoveryEntityStore). */
  discoveryRepository?: DiscoveryRepository;
  /** Injectable GitHub token provider (defaults to process.env.GITHUB_TOKEN for local mode). */
  resolveGitHubToken?: () => string | undefined;
}

export function createApp(options?: CreateAppOptions) {
  const app = new Hono();
  const bookRepository: BookRepository =
    options?.bookRepository ?? new BookCacheStore(options?.cacheDir);
  const discoveryRepository: DiscoveryRepository =
    options?.discoveryRepository ?? new DiscoveryEntityStore(options?.discoveriesDir);
  const resolveGitHubToken =
    options?.resolveGitHubToken ?? (() => process.env.GITHUB_TOKEN?.trim() || undefined);

  // Localhost CSRF protection: reject cross-origin requests and non-JSON mutations
  app.use('/api/*', async (c, next) => {
    const origin = c.req.header('origin');
    if (origin && !LOCAL_ORIGIN_REGEX.test(origin)) {
      return c.json({ error: 'Unauthorized origin.' }, 403);
    }
    if (c.req.method === 'POST' || c.req.method === 'PATCH') {
      const contentType = c.req.header('content-type') ?? '';
      if (!contentType.toLowerCase().includes('application/json')) {
        return c.json({ error: 'Content-Type application/json is required.' }, 415);
      }
    }
    await next();
  });

  app.get('/api/health', (c) => {
    return c.json({
      status: 'ok',
      host: '127.0.0.1',
      mode: 'github-storybook-hybrid',
      githubTokenConfigured: Boolean(resolveGitHubToken()),
    });
  });

  // =========================================================================
  // GitHub Project Storybook API (ADR-0002 — Decoupled Core + Pluggable Storage)
  // =========================================================================
  app.get('/api/books', async (c) => {
    const cachedBooks = await bookRepository.listAll();
    const byId = new Map<string, StoryBook>();

    for (const demo of listCuratedFallbackBooks()) {
      byId.set(demo.id, demo);
    }
    // Persisted live GitHub analyses take precedence over illustrative previews
    for (const live of cachedBooks) {
      byId.set(live.id, live);
    }

    const books = Array.from(byId.values()).map(toLibrarySummary);
    return c.json({ books });
  });

  app.get('/api/books/:owner/:repo/discovery', async (c) => {
    const owner = c.req.param('owner');
    const repo = c.req.param('repo');
    try {
      const dataset = await fetchLiveGitHubDataset(owner, repo, {
        authToken: resolveGitHubToken(),
      });
      const catalog = runEditorialDiscovery(dataset);
      const entities = await discoveryRepository.saveAll(owner, repo, catalog.discoveries);
      return c.json({ catalog, discoveries: entities });
    } catch (err) {
      const message =
        err instanceof GitHubApiError
          ? err.message
          : 'Unable to run live discovery from GitHub.';
      return c.json({ error: message }, 503);
    }
  });

  app.get('/api/books/:owner/:repo/discoveries', async (c) => {
    const owner = c.req.param('owner');
    const repo = c.req.param('repo');
    const discoveries = await discoveryRepository.list(owner, repo);
    return c.json({ discoveries });
  });

  app.get('/api/books/:owner/:repo/discoveries/:discoveryId', async (c) => {
    const owner = c.req.param('owner');
    const repo = c.req.param('repo');
    const discoveryId = c.req.param('discoveryId');
    try {
      const discovery = await discoveryRepository.getById(owner, repo, discoveryId);
      if (!discovery) {
        return c.json({ error: `Discovery ${discoveryId} not found.` }, 404);
      }
      return c.json({ discovery });
    } catch {
      return c.json({ error: 'Invalid discovery_id.' }, 400);
    }
  });

  app.patch('/api/books/:owner/:repo/discoveries/:discoveryId', async (c) => {
    const owner = c.req.param('owner');
    const repo = c.req.param('repo');
    const discoveryId = c.req.param('discoveryId');
    try {
      const body = await c.req.json();
      const parsed = DiscoveryPatchSchema.safeParse(body);
      if (!parsed.success) {
        return c.json(
          { error: parsed.error.issues[0]?.message ?? 'Invalid discovery patch.' },
          400
        );
      }
      const updated = await discoveryRepository.update(
        owner,
        repo,
        discoveryId,
        parsed.data
      );
      if (!updated) {
        return c.json({ error: `Discovery ${discoveryId} not found.` }, 404);
      }
      return c.json({ discovery: updated });
    } catch {
      return c.json({ error: 'Invalid discovery update request.' }, 400);
    }
  });

  app.get('/api/books/:owner/:repo', async (c) => {
    const owner = c.req.param('owner');
    const repo = c.req.param('repo');

    const cached = await bookRepository.get(owner, repo);
    if (cached) {
      return c.json({ book: cached });
    }

    const curated = getCuratedFallbackBook(owner, repo);
    if (curated) {
      return c.json({ book: curated });
    }

    return c.json({ error: 'Book not found in local cache.' }, 404);
  });

  app.post('/api/books/analyze', async (c) => {
    try {
      const body = await c.req.json();
      const parsedBody = AnalyzeRepoRequestSchema.safeParse(body);
      if (!parsedBody.success) {
        return c.json(
          { error: parsedBody.error.issues[0]?.message ?? 'Invalid repository URL.' },
          400
        );
      }

      let target;
      try {
        target = parseGitHubRepoUrl(parsedBody.data.url);
      } catch (err) {
        return c.json(
          { error: err instanceof Error ? err.message : 'Invalid GitHub URL.' },
          400
        );
      }

      // Explicit user opt-in to curated illustrative fallback
      if (parsedBody.data.useIllustrativeFallback) {
        const curated = getCuratedFallbackBook(target.owner, target.repo);
        if (curated) {
          return c.json({ book: curated });
        }
        return c.json(
          { error: `No curated illustrative dataset exists for ${target.owner}/${target.repo}.` },
          404
        );
      }

      if (!parsedBody.data.forceRefresh) {
        const cached = await bookRepository.get(target.owner, target.repo);
        if (cached) {
          return c.json({ book: cached });
        }
      }

      try {
        const dataset = await fetchLiveGitHubDataset(target.owner, target.repo, {
          authToken: resolveGitHubToken(),
        });
        const catalog = runEditorialDiscovery(dataset);
        await discoveryRepository.saveAll(target.owner, target.repo, catalog.discoveries);
        const book = generateStoryBookFromLiveGitHub(dataset);
        await bookRepository.save(target.owner, target.repo, book);
        return c.json({ book, discoveriesCount: catalog.discoveries.length });
      } catch (err) {
        const hasFallback = Boolean(getCuratedFallbackBook(target.owner, target.repo));
        if (err instanceof GitHubApiError) {
          const status = err.code === 'NOT_FOUND' ? 404 : err.code === 'RATE_LIMITED' ? 429 : 503;
          return c.json(
            {
              error: err.message,
              code: err.code,
              owner: target.owner,
              repo: target.repo,
              hasIllustrativeFallback: hasFallback,
            },
            status
          );
        }
        return c.json(
          {
            error: 'Unable to analyze repository from GitHub right now.',
            code: 'NETWORK_ERROR',
            owner: target.owner,
            repo: target.repo,
            hasIllustrativeFallback: hasFallback,
          },
          503
        );
      }
    } catch {
      return c.json({ error: 'Invalid request payload.' }, 400);
    }
  });

  return app;
}

const isDirectExecution =
  process.argv[1]?.endsWith('index.ts') || process.argv[1]?.endsWith('index.js');

if (isDirectExecution) {
  const port = Number(process.env.PORT ?? 3002);
  const app = createApp();
  serve(
    {
      fetch: app.fetch,
      hostname: '127.0.0.1',
      port,
    },
    (info) => {
      console.log(`[github-storybook] Local API listening on http://127.0.0.1:${info.port}`);
    }
  );
}
