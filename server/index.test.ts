import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from './index';
import { ALLOWED_SECTIONS, TEMPLATE_MAP } from './repoAccess';

describe('Local API server — Draft-only vs Confirmed Commit (T1.1, T2.1, T3.2, T3.3)', () => {
  let tmpRoot: string;

  beforeEach(() => {
    tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'brainstorm-gba-api-'));
    fs.mkdirSync(path.join(tmpRoot, 'templates'), { recursive: true });
    for (const section of ALLOWED_SECTIONS) {
      fs.mkdirSync(path.join(tmpRoot, section), { recursive: true });
      fs.writeFileSync(
        path.join(tmpRoot, 'templates', TEMPLATE_MAP[section]),
        `# Template ${section}\n\n- **Date:** \`YYYY-MM-DD\`\n`,
        'utf8'
      );
    }
    fs.writeFileSync(
      path.join(tmpRoot, 'studies', '2026-12-14-existing.md'),
      '# Study Note — Existing\n\nConteúdo prévio.\n',
      'utf8'
    );
  });

  afterEach(() => {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  });

  it('responds to /api/health without leaking secret values', async () => {
    const app = createApp({ repoPath: tmpRoot });
    const res = await app.request('/api/health');
    expect(res.status).toBe(200);

    const body = (await res.json()) as Record<string, unknown>;
    expect(body.status).toBe('ok');
    expect(body.host).toBe('127.0.0.1');
    expect(body.repoPathConfigured).toBe(true);
    expect(JSON.stringify(body)).not.toContain('GEMINI_API_KEY');
  });

  it('lists entries from the configured repository via GET /api/journal', async () => {
    const app = createApp({ repoPath: tmpRoot });
    const res = await app.request('/api/journal');
    expect(res.status).toBe(200);
    const body = (await res.json()) as { entries: Array<{ filename: string }> };
    expect(body.entries).toHaveLength(1);
    expect(body.entries[0].filename).toBe('2026-12-14-existing.md');
  });

  it('generates entry and weekly review drafts strictly in memory with ZERO disk writes', async () => {
    const app = createApp({ repoPath: tmpRoot });

    const entryRes = await app.request('/api/drafts/entry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        rawText: 'Estudei trade-offs de paginação sem scroll no caderno tátil.',
        targetSection: 'studies',
      }),
    });
    expect(entryRes.status).toBe(200);
    const entryDraft = (await entryRes.json()) as { suggestedFilename: string };
    expect(entryDraft.suggestedFilename).toMatch(/^\d{4}-\d{2}-\d{2}-[a-z0-9-]+\.md$/);

    const reviewRes = await app.request('/api/drafts/weekly-review', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ weekId: '2026-W51' }),
    });
    expect(reviewRes.status).toBe(200);
    const reviewDraft = (await reviewRes.json()) as { suggestedFilename: string };
    expect(reviewDraft.suggestedFilename).toBe('2026-W51.md');

    // Assert ZERO new files were written to disk
    expect(fs.readdirSync(path.join(tmpRoot, 'studies'))).toEqual(['2026-12-14-existing.md']);
    expect(fs.readdirSync(path.join(tmpRoot, 'reviews'))).toEqual([]);
  });

  it('blocks /api/entries/commit when confirmedByUser is missing or false, and writes only when true', async () => {
    const app = createApp({ repoPath: tmpRoot });

    const blockedRes = await app.request('/api/entries/commit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        section: 'studies',
        filename: '2026-12-15-unconfirmed.md',
        markdownContent: '# Unconfirmed',
        confirmedByUser: false,
      }),
    });
    expect(blockedRes.status).toBe(400);
    expect(
      fs.existsSync(path.join(tmpRoot, 'studies', '2026-12-15-unconfirmed.md'))
    ).toBe(false);

    const okRes = await app.request('/api/entries/commit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        section: 'studies',
        filename: '2026-12-15-confirmed.md',
        markdownContent: '# Study Note — Confirmed\n\nGravado a tinta.',
        confirmedByUser: true,
      }),
    });
    expect(okRes.status).toBe(201);
    expect(
      fs.existsSync(path.join(tmpRoot, 'studies', '2026-12-15-confirmed.md'))
    ).toBe(true);
  });

  it('blocks cross-origin and text/plain CSRF attempts on POST /api/entries/commit', async () => {
    const app = createApp({ repoPath: tmpRoot });

    const crossOriginRes = await app.request('/api/entries/commit', {
      method: 'POST',
      headers: {
        Origin: 'https://evil.example.com',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        section: 'studies',
        filename: '2026-12-15-csrf.md',
        markdownContent: '# CSRF',
        confirmedByUser: true,
      }),
    });
    expect(crossOriginRes.status).toBe(403);

    const textPlainRes = await app.request('/api/entries/commit', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({
        section: 'studies',
        filename: '2026-12-15-csrf.md',
        markdownContent: '# CSRF',
        confirmedByUser: true,
      }),
    });
    expect(textPlainRes.status).toBe(415);
    expect(fs.existsSync(path.join(tmpRoot, 'studies', '2026-12-15-csrf.md'))).toBe(false);
  });
});
