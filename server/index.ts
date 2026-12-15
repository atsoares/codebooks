import 'dotenv/config';
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { z } from 'zod';
import { GeminiDraftService, type LlmDraftService } from './llmAgent';
import {
  ALLOWED_SECTIONS,
  RepoAccessService,
  RepoSecurityError,
} from './repoAccess';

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
  llmService?: LlmDraftService;
}

export function createApp(options?: CreateAppOptions) {
  const app = new Hono();

  // Localhost CSRF protection: reject cross-origin requests and non-JSON POSTs
  app.use('/api/*', async (c, next) => {
    const origin = c.req.header('origin');
    if (origin && !LOCAL_ORIGIN_REGEX.test(origin)) {
      return c.json({ error: 'Origem não autorizada.' }, 403);
    }
    if (c.req.method === 'POST') {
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

  const resolveLlm = (): LlmDraftService => {
    if (options?.llmService) return options.llmService;
    return new GeminiDraftService({
      apiKey: process.env.GEMINI_API_KEY,
      model: process.env.GEMINI_MODEL,
    });
  };

  app.get('/api/health', (c) => {
    const repoPathConfigured = Boolean(
      (options?.repoPath ?? process.env.JOURNAL_REPO_PATH)?.trim()
    );
    const llmConfigured = Boolean(options?.llmService || process.env.GEMINI_API_KEY?.trim());
    return c.json({
      status: 'ok',
      host: '127.0.0.1',
      repoPathConfigured,
      llmConfigured,
    });
  });

  app.get('/api/journal', (c) => {
    try {
      const repo = resolveRepo();
      const entries = repo.listEntries();
      return c.json({
        repoConfigured: true,
        llmConfigured: Boolean(options?.llmService || process.env.GEMINI_API_KEY?.trim()),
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
          llmConfigured: Boolean(options?.llmService || process.env.GEMINI_API_KEY?.trim()),
          entries: [],
          error: message,
        },
        200
      );
    }
  });

  // In-memory ONLY: never writes to disk (MVP-06)
  app.post('/api/drafts/entry', async (c) => {
    try {
      const body = await c.req.json();
      const parsed = EntryDraftRequestSchema.safeParse(body);
      if (!parsed.success) {
        return c.json({ error: parsed.error.issues[0]?.message ?? 'Entrada inválida.' }, 400);
      }

      const repo = resolveRepo();
      const templates = repo.readTemplates();
      const llm = resolveLlm();

      const proposal = await llm.generateEntryDraft({
        rawText: parsed.data.rawText,
        targetSection: parsed.data.targetSection,
        templates,
      });

      return c.json(proposal);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao gerar rascunho.';
      return c.json({ error: message }, 500);
    }
  });

  // In-memory ONLY: never writes to disk (MVP-07)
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
      const llm = resolveLlm();

      const proposal = await llm.generateWeeklyReviewDraft({
        weekId: parsed.data.weekId,
        entries,
        reviewTemplate,
      });

      return c.json(proposal);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erro ao gerar revisão semanal.';
      return c.json({ error: message }, 500);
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
      const message = err instanceof Error ? err.message : 'Erro ao gravar arquivo.';
      return c.json({ error: message }, 500);
    }
  });

  return app;
}

const isDirectExecution =
  process.argv[1]?.endsWith('index.ts') || process.argv[1]?.endsWith('index.js');

if (isDirectExecution) {
  const port = Number(process.env.PORT ?? 3001);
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
