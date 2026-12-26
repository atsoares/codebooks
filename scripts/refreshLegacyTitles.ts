import 'dotenv/config';
import { bootstrapProductionDatabase } from '../server/db/bootstrapDb';
import { BookCacheStore } from '../server/github/cacheStore';
import { buildEditorialTitle } from '../server/github/bookGenerator';
import { enhanceBookWithOneShotLlm } from '../server/editorial/llmEditorialWriter';
import { CURRENT_EDITORIAL_ENGINE_VERSION } from '../server/editorial/narrativeArcs';
import { bilingual } from '../src/lib/i18n';
import type { LibraryBookSummary, StoryBook } from '../src/types/storybook';

type RefreshMode = 'deterministic' | 'llm';

interface CliOptions {
  apply: boolean;
  all: boolean;
  mode: RefreshMode;
  apiUrl: string | null;
  limit: number | null;
  delayMs: number;
}

const LEGACY_TITLE_REGEX = /^(The Story of|A Hist[óo]ria de)\s+/i;

function isLegacyTitle(title: { default: string; translations?: Record<string, string> }): boolean {
  return (
    LEGACY_TITLE_REGEX.test(title.default.trim()) ||
    LEGACY_TITLE_REGEX.test((title.translations?.['pt-BR'] ?? '').trim())
  );
}

function parseArgs(argv: string[]): CliOptions {
  let apply = false;
  let all = false;
  let mode: RefreshMode = 'deterministic';
  let apiUrl: string | null = null;
  let limit: number | null = null;
  let delayMs = 1500;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--apply') {
      apply = true;
    } else if (arg === '--dry-run') {
      apply = false;
    } else if (arg === '--all') {
      all = true;
    } else if (arg === '--mode' && argv[i + 1]) {
      const next = argv[++i];
      if (next === 'deterministic' || next === 'llm') {
        mode = next;
      } else {
        throw new Error(`Invalid --mode "${next}". Use "deterministic" or "llm".`);
      }
    } else if (arg === '--api-url' && argv[i + 1]) {
      apiUrl = argv[++i]!.replace(/\/+$/, '');
    } else if (arg === '--limit' && argv[i + 1]) {
      const n = Number(argv[++i]);
      if (Number.isFinite(n) && n > 0) limit = Math.floor(n);
    } else if (arg === '--delay-ms' && argv[i + 1]) {
      const n = Number(argv[++i]);
      if (Number.isFinite(n) && n >= 0) delayMs = Math.floor(n);
    }
  }

  return { apply, all, mode, apiUrl, limit, delayMs };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runViaLiveApi(options: CliOptions): Promise<void> {
  const baseUrl = options.apiUrl!;
  console.log(`[refresh:titles] Mode: LIVE API (${baseUrl}) | apply=${options.apply} | all=${options.all}`);

  const listRes = await fetch(`${baseUrl}/api/books`);
  if (!listRes.ok) {
    throw new Error(`Failed to fetch ${baseUrl}/api/books (HTTP ${listRes.status})`);
  }
  const payload = (await listRes.json()) as { books?: LibraryBookSummary[] };
  const books = (payload.books ?? []).filter((b) => !b.isPrivate);

  const candidates = books.filter((b) => options.all || isLegacyTitle(b.title));
  const selected = options.limit ? candidates.slice(0, options.limit) : candidates;

  console.log(
    `[refresh:titles] Found ${books.length} public books on shelf, ${candidates.length} matching filter (${selected.length} selected).`
  );

  for (let idx = 0; idx < selected.length; idx += 1) {
    const book = selected[idx]!;
    const slug = `${book.owner}/${book.repo}`;
    if (!options.apply) {
      console.log(`  [dry-run] ${idx + 1}/${selected.length} ${slug} | current: "${book.title.default}"`);
      continue;
    }

    const url = `${baseUrl}/api/books/${encodeURIComponent(book.owner)}/${encodeURIComponent(book.repo)}`;
    const res = await fetch(url);
    if (!res.ok) {
      console.warn(`  [warn] ${slug} -> HTTP ${res.status}`);
    } else {
      const updated = (await res.json()) as { book?: StoryBook };
      const nextTitle = updated.book?.title.default ?? '(unchanged)';
      const engineMode = updated.book?.editorialEngine?.mode ?? 'unknown';
      const engineVer = updated.book?.editorialEngine?.engineVersion ?? '?';
      console.log(
        `  [updated] ${idx + 1}/${selected.length} ${slug} | "${book.title.default}" -> "${nextTitle}" (${engineMode} v${engineVer})`
      );
    }

    if (idx < selected.length - 1 && options.delayMs > 0) {
      await sleep(options.delayMs);
    }
  }
}

async function runViaRepository(options: CliOptions): Promise<void> {
  const dbBundle = await bootstrapProductionDatabase();
  const repo = dbBundle ? dbBundle.bookRepository : new BookCacheStore();
  const targetLabel = dbBundle ? 'PostgreSQL (public_books_cache)' : 'Local cache (.cache/github-books)';

  console.log(
    `[refresh:titles] Target: ${targetLabel} | engine=${options.mode} | apply=${options.apply} | all=${options.all}`
  );

  try {
    const allBooks = await Promise.resolve(repo.listAll());
    // Hard privacy boundary: NEVER touch private or redacted books
    const publicBooks = allBooks.filter((b) => !b.isPrivate && !b.isRedactedShare);

    const candidates = publicBooks.filter((book) => {
      if (book.authorEdition?.title) return false;
      if (isLegacyTitle(book.title)) return true;
      if (options.all) {
        return (book.editorialEngine?.engineVersion ?? 1) < CURRENT_EDITORIAL_ENGINE_VERSION;
      }
      return false;
    });

    const selected = options.limit ? candidates.slice(0, options.limit) : candidates;
    console.log(
      `[refresh:titles] Found ${publicBooks.length} public books, ${candidates.length} needing rename/upgrade (${selected.length} selected).`
    );

    let updatedCount = 0;
    for (let idx = 0; idx < selected.length; idx += 1) {
      const book = selected[idx]!;
      const slug = `${book.owner}/${book.repo}`;
      const archetypeId = book.editorialPlan?.archetype?.id;
      const deterministic = buildEditorialTitle(
        book.owner,
        book.repo,
        book.subtitle?.default ?? null,
        archetypeId
      );

      if (!options.apply) {
        const preview =
          options.mode === 'llm'
            ? `(LLM one-shot; deterministic fallback: "${deterministic.title}" / "${deterministic.titlePt}")`
            : `"${deterministic.title}" (pt-BR: "${deterministic.titlePt}")`;
        console.log(
          `  [dry-run] ${idx + 1}/${selected.length} ${slug} | "${book.title.default}" -> ${preview}`
        );
        continue;
      }

      let nextBook: StoryBook = {
        ...book,
        title: bilingual(deterministic.title, deterministic.titlePt),
      };

      if (options.mode === 'llm') {
        const llmResult = await enhanceBookWithOneShotLlm(nextBook);
        if (llmResult.enhanced) {
          nextBook = llmResult.book;
        } else {
          console.warn(
            `  [fallback] ${slug}: LLM skipped (${llmResult.reason ?? 'unknown'}), applying deterministic title.`
          );
        }
      }

      await Promise.resolve(repo.save(book.owner, book.repo, nextBook));
      updatedCount += 1;
      console.log(
        `  [saved] ${idx + 1}/${selected.length} ${slug} | "${book.title.default}" -> "${nextBook.title.default}"`
      );
    }

    if (!options.apply) {
      console.log('[refresh:titles] Dry-run complete. Re-run with --apply to persist changes.');
    } else {
      console.log(`[refresh:titles] Done. Updated ${updatedCount}/${selected.length} public books.`);
    }
  } finally {
    if (dbBundle) {
      await dbBundle.close();
    }
  }
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  if (options.apiUrl) {
    await runViaLiveApi(options);
  } else {
    await runViaRepository(options);
  }
}

main().catch((err) => {
  console.error('[refresh:titles] Error:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
