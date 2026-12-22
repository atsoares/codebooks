/**
 * Side-by-side comparison script (`npm run compare:llm -- owner/repo [lang]`).
 * Generates TWO Markdown books from the exact same live GitHub evidence:
 *   1. book-deterministic.md  (100% deterministic engine — $0 cost)
 *   2. book-llm-oreilly.md    (deterministic engine + 1 guarded One-Shot LLM editorial call)
 *
 * Output is saved locally under `evals/llm-compare/<owner>-<repo>/` so you can diff and read both.
 */
import 'dotenv/config';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fetchLiveGitHubDataset } from '../server/github/githubClient';
import { generateStoryBookFromLiveGitHub } from '../server/github/bookGenerator';
import { enhanceBookWithOneShotLlm } from '../server/editorial/llmEditorialWriter';
import { exportStoryBookToMarkdown } from '../src/lib/exportBookMarkdown';
import type { ReadingLanguage } from '../src/lib/i18n';

async function main() {
  const slug = process.argv[2] ?? 'kalil0321/reverse-api-engineer';
  const langArg = process.argv[3] === 'en' ? 'en' : 'pt-BR';
  const lang: ReadingLanguage = langArg;
  const [owner, repo] = slug.replace(/^https?:\/\/github\.com\//i, '').split('/');

  if (!owner || !repo) {
    console.error('Usage: npm run compare:llm -- <owner/repo> [pt-BR|en]');
    process.exit(1);
  }

  const ghToken = process.env.GITHUB_TOKEN?.trim() || undefined;
  console.log(`\n[compare:llm] Fetching live GitHub evidence for ${owner}/${repo}...`);
  const dataset = await fetchLiveGitHubDataset(owner, repo, { authToken: ghToken });
  const deterministicBook = generateStoryBookFromLiveGitHub(dataset);

  const outDir = join(process.cwd(), 'evals', 'llm-compare', `${owner.toLowerCase()}-${repo.toLowerCase()}`);
  mkdirSync(outDir, { recursive: true });

  const detMd = exportStoryBookToMarkdown(deterministicBook, 'developer', lang);
  const detPath = join(outDir, `book-deterministic.${lang}.md`);
  writeFileSync(detPath, detMd, 'utf8');
  console.log(`[compare:llm] Deterministic book saved -> ${detPath}`);

  if (!process.env.LLM_API_KEY?.trim()) {
    console.log(
      '\n[compare:llm] LLM_API_KEY not found in .env — skipping One-Shot LLM edition.'
    );
    console.log('Add to your local .env (Google AI Studio free tier):');
    console.log('  LLM_API_KEY=<your-google-ai-studio-key>');
    console.log('  LLM_MODEL=gemini-2.5-flash');
    console.log('  LLM_DAILY_BOOK_LIMIT=50\n');
    return;
  }

  console.log('[compare:llm] Running 1 guarded One-Shot O\'Reilly Deep-Dive call (reading real README + sampled code, 0 loops)...');
  const result = await enhanceBookWithOneShotLlm(deterministicBook, {
    dataset,
    targetLanguage: lang,
  });
  if (!result.enhanced) {
    console.warn(
      `[compare:llm] LLM enhancement skipped/fallback (${result.reason})${result.diagnostic ? ` — ${result.diagnostic}` : ''}.`
    );
    return;
  }

  const llmMd = exportStoryBookToMarkdown(result.book, 'developer', lang);
  const llmPath = join(outDir, `book-llm-oreilly.${lang}.md`);
  writeFileSync(llmPath, llmMd, 'utf8');

  console.log(`[compare:llm] O'Reilly LLM book saved  -> ${llmPath}`);
  if (result.usage) {
    console.log(
      `[compare:llm] Usage: model=${result.usage.model} | prompt=${result.usage.promptTokens} tok | completion=${result.usage.completionTokens} tok | latency=${result.usage.latencyMs}ms | est. cost=$${result.usage.estimatedCostUsd}`
    );
  }
  console.log('');
}

void main();
