import { describe, expect, it } from 'vitest';
import { createApp } from './index';

describe('Local API server (T1.1)', () => {
  it('responds to /api/health without leaking secret values', async () => {
    const app = createApp();
    const res = await app.request('/api/health');
    expect(res.status).toBe(200);

    const body = (await res.json()) as Record<string, unknown>;
    expect(body.status).toBe('ok');
    expect(body.host).toBe('127.0.0.1');
    expect(typeof body.repoPathConfigured).toBe('boolean');
    expect(typeof body.llmConfigured).toBe('boolean');
    expect(JSON.stringify(body)).not.toContain('GEMINI_API_KEY');
  });
});
