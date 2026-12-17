import 'dotenv/config';
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { z } from 'zod';
import type { LibraryBookSummary, StoryBook } from '../src/types/storybook';
import { generateStoryBookFromLiveGitHub } from './github/bookGenerator';
import { runEditorialDiscovery } from './editorial/discoveryEngine';
import { DiscoveryEntityStore } from './editorial/discoveryStore';
import { BookCacheStore } from './github/cacheStore';
import {
  getCuratedFallbackBook,
  listCuratedFallbackBooks,
} from './github/curatedFallbacks';
import { fetchLiveGitHubDataset, GitHubApiError } from './github/githubClient';
import { parseGitHubRepoUrl } from './github/urlParser';
import {
  ALLOWED_SECTIONS,
  RepoAccessService,
  RepoSecurityError,
} from './repoAccess';
import {
  buildLocalEntryDraft,
  buildLocalWeeklyReviewDraft,
} from './templateDrafts';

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

const EntryDraftRequestSchema = z.object({
  rawText: z
    .string()
    .trim()
    .min(3, 'Escreva ou cole algum texto livre antes de estruturar.')
    .max(50_000, 'Texto excede o limite máximo de 50.000 caracteres.'),
  targetSection: z.enum(ALLOWED_SECTIONS).optional(),
});

const WeeklyReviewRequestSchema = z.object({
  weekId: z
    .string()
    .regex(/^\d{4}-W(?:0[1-9]|[1-4]\d|5[0-3])$/)
    .optional(),
});

const CommitEntryRequestSchema = z.object({
  section: z.enum(ALLOWED_SECTIONS),
  filename: z.string().min(4).max(120),
  markdownContent: z.string().trim().min(1).max(50_000),
  confirmedByUser: z.literal(true, {
    errorMap: () => ({
      message: 'Gravação bloqueada: confirmação explícita do rascunho a lápis é obrigatória.',
    }),
  }),
});

const LOCAL_ORIGIN_REGEX = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i;

export interface CreateAppOptions {
  repoPath?: string;
  cacheDir?: string;
  discoveriesDir?: string;
}

export function createApp(options?: CreateAppOptions) {
  const app = new Hono();
  const bookCache = new BookCacheStore(options?.cacheDir);
  const discoveryStore = new DiscoveryEntityStore(options?.discoveriesDir);

  // Localhost CSRF protection: reject cross-origin requests and non-JSON mutations
  app.use('/api/*', async (c, next) => {
    const origin = c.req.header('origin');
    if (origin && !LOCAL_ORIGIN_REGEX.test(origin)) {
      return c.json({ error: 'Origem não autorizada.' }, 403);
    }
    if (c.req.method === 'POST' || c.req.method === 'PATCH') {
      const contentType = c.req.header('content-type') ?? '';
      if (!contentType.toLowerCase().includes('application/json')) {
        return c.json({ error: 'Content-Type application/json é obrigatório.' }, 415);
      }
    }
    await next();
  });

  const resolveRepo = (): RepoAccessService => {
    const repoPath = options?.repoPath ?? process.env.JOURNAL_REPO_PATH ?? '';
    return new RepoAccessService(repoPath);
  };

  app.get('/api/health', (c) => {
    const repoPathConfigured = Boolean(
      (options?.repoPath ?? process.env.JOURNAL_REPO_PATH)?.trim()
    );
    return c.json({
      status: 'ok',
      host: '127.0.0.1',
      mode: 'github-storybook-hybrid',
      repoPathConfigured,
      githubTokenConfigured: Boolean(process.env.GITHUB_TOKEN?.trim()),
    });
  });

  // =========================================================================
  // GitHub Project Storybook API (ADR-0002 — Hybrid Live GitHub + Cache)
  // =========================================================================
  app.get('/api/books', (c) => {
    const cachedBooks = bookCache.listAll();
    const byId = new Map<string, StoryBook>();

    for (const demo of listCuratedFallbackBooks()) {
      byId.set(demo.id, demo);
    }
    // Cached live GitHub analyses take precedence over illustrative previews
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
      const dataset = await fetchLiveGitHubDataset(owner, repo);
      const catalog = runEditorialDiscovery(dataset);
      const entities = discoveryStore.saveAll(owner, repo, catalog.discoveries);
      return c.json({ catalog, discoveries: entities });
    } catch (err) {
      const message =
        err instanceof GitHubApiError
          ? err.message
          : 'Unable to run live discovery from GitHub.';
      return c.json({ error: message }, 503);
    }
  });

  app.get('/api/books/:owner/:repo/discoveries', (c) => {
    const owner = c.req.param('owner');
    const repo = c.req.param('repo');
    const discoveries = discoveryStore.list(owner, repo);
    return c.json({ discoveries });
  });

  app.get('/api/books/:owner/:repo/discoveries/:discoveryId', (c) => {
    const owner = c.req.param('owner');
    const repo = c.req.param('repo');
    const discoveryId = c.req.param('discoveryId');
    try {
      const discovery = discoveryStore.getById(owner, repo, discoveryId);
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
      const updated = discoveryStore.update(owner, repo, discoveryId, parsed.data);
      if (!updated) {
        return c.json({ error: `Discovery ${discoveryId} not found.` }, 404);
      }
      return c.json({ discovery: updated });
    } catch {
      return c.json({ error: 'Invalid discovery update request.' }, 400);
    }
  });

  app.get('/api/books/:owner/:repo', (c) => {
    const owner = c.req.param('owner');
    const repo = c.req.param('repo');

    const cached = bookCache.get(owner, repo);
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
        const cached = bookCache.get(target.owner, target.repo);
        if (cached) {
          return c.json({ book: cached });
        }
      }

      try {
        const dataset = await fetchLiveGitHubDataset(target.owner, target.repo);
        const catalog = runEditorialDiscovery(dataset);
        discoveryStore.saveAll(target.owner, target.repo, catalog.discoveries);
        const book = generateStoryBookFromLiveGitHub(dataset);
        bookCache.set(target.owner, target.repo, book);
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

  app.get('/api/journal', (c) => {
    try {
      const repo = resolveRepo();
      const entries = repo.listEntries();
      return c.json({
        repoConfigured: true,
        entries,
      });
    } catch (err) {
      const message =
        err instanceof RepoSecurityError
          ? err.message
          : 'Erro ao ler repositório local.';
      return c.json(
        {
          repoConfigured: false,
          entries: [],
          error: message,
        },
        200
      );
    }
  });

  // In-memory ONLY: never writes to disk (100% local template structurer)
  app.post('/api/drafts/entry', async (c) => {
    try {
      const body = await c.req.json();
      const parsed = EntryDraftRequestSchema.safeParse(body);
      if (!parsed.success) {
        return c.json({ error: parsed.error.issues[0]?.message ?? 'Entrada inválida.' }, 400);
      }

      const repo = resolveRepo();
      const templates = repo.readTemplates();
      const proposal = buildLocalEntryDraft({
        rawText: parsed.data.rawText,
        targetSection: parsed.data.targetSection,
        templates,
      });

      return c.json(proposal);
    } catch {
      return c.json({ error: 'Erro ao montar rascunho local.' }, 500);
    }
  });

  // In-memory ONLY: never writes to disk (100% local weekly review template)
  app.post('/api/drafts/weekly-review', async (c) => {
    try {
      const body = await c.req.json().catch(() => ({}));
      const parsed = WeeklyReviewRequestSchema.safeParse(body);
      if (!parsed.success) {
        return c.json({ error: 'Formato de semana inválido (esperado YYYY-Www).' }, 400);
      }

      const repo = resolveRepo();
      const reviewTemplate = repo.readTemplate('reviews');
      const entries = repo.listEntries();
      const proposal = buildLocalWeeklyReviewDraft({
        weekId: parsed.data.weekId,
        entries,
        reviewTemplate,
      });

      return c.json(proposal);
    } catch {
      return c.json({ error: 'Erro ao montar revisão semanal local.' }, 500);
    }
  });

  // ONLY endpoint allowed to write to disk — strictly gated by confirmedByUser: true
  app.post('/api/entries/commit', async (c) => {
    try {
      const body = await c.req.json();
      const parsed = CommitEntryRequestSchema.safeParse(body);
      if (!parsed.success) {
        return c.json(
          { error: parsed.error.issues[0]?.message ?? 'Confirmação inválida.' },
          400
        );
      }

      const repo = resolveRepo();
      const entry = repo.writeConfirmedEntry(
        parsed.data.section,
        parsed.data.filename,
        parsed.data.markdownContent
      );

      return c.json({ entry }, 201);
    } catch (err) {
      if (err instanceof RepoSecurityError) {
        return c.json({ error: err.message }, 403);
      }
      return c.json({ error: 'Erro ao gravar arquivo.' }, 500);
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
      console.log(`[brainstorm-gba] Local API listening on http://127.0.0.1:${info.port}`);
    }
  );
}
