import 'dotenv/config';
import { serve } from '@hono/node-server';
import { Hono } from 'hono';

export function createApp() {
  const app = new Hono();

  app.get('/api/health', (c) => {
    const repoPathConfigured = Boolean(process.env.JOURNAL_REPO_PATH?.trim());
    const llmConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
    return c.json({
      status: 'ok',
      host: '127.0.0.1',
      repoPathConfigured,
      llmConfigured,
    });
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
