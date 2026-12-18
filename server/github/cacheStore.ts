import fs from 'node:fs';
import path from 'node:path';
import type { StoryBook } from '../../src/types/storybook';
import type { BookRepository } from '../core/repositories';

const DEFAULT_CACHE_DIR = path.resolve(process.cwd(), '.cache', 'github-books');
const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

interface CachedBookEnvelope {
  cachedAt: string;
  book: StoryBook;
}

function safeCacheKey(owner: string, repo: string): string {
  const clean = `${owner}__${repo}`.toLowerCase().replace(/[^a-z0-9._-]/g, '_');
  if (clean.includes('..')) {
    throw new Error('Invalid cache key.');
  }
  return `${clean}.json`;
}

export class BookCacheStore implements BookRepository {
  private readonly cacheDir: string;
  private readonly ttlMs: number;

  constructor(cacheDir = DEFAULT_CACHE_DIR, ttlMs = DEFAULT_TTL_MS) {
    this.cacheDir = path.resolve(cacheDir);
    this.ttlMs = ttlMs;
  }

  private ensureDir(): void {
    if (!fs.existsSync(this.cacheDir)) {
      fs.mkdirSync(this.cacheDir, { recursive: true });
    }
  }

  private filePath(owner: string, repo: string): string {
    return path.join(this.cacheDir, safeCacheKey(owner, repo));
  }

  get(owner: string, repo: string): StoryBook | null {
    const target = this.filePath(owner, repo);
    if (!fs.existsSync(target)) return null;
    try {
      const raw = fs.readFileSync(target, 'utf8');
      const parsed = JSON.parse(raw) as CachedBookEnvelope;
      const age = Date.now() - new Date(parsed.cachedAt).getTime();
      if (Number.isNaN(age) || age > this.ttlMs) {
        return null;
      }
      return {
        ...parsed.book,
        provenance: 'cached_github',
      };
    } catch {
      return null;
    }
  }

  save(owner: string, repo: string, book: StoryBook): void {
    this.set(owner, repo, book);
  }

  set(owner: string, repo: string, book: StoryBook): void {
    this.ensureDir();
    const target = this.filePath(owner, repo);
    const envelope: CachedBookEnvelope = {
      cachedAt: new Date().toISOString(),
      book,
    };
    fs.writeFileSync(target, JSON.stringify(envelope, null, 2), 'utf8');
  }

  listAll(): StoryBook[] {
    if (!fs.existsSync(this.cacheDir)) return [];
    const books: StoryBook[] = [];
    for (const file of fs.readdirSync(this.cacheDir)) {
      if (!file.endsWith('.json')) continue;
      try {
        const raw = fs.readFileSync(path.join(this.cacheDir, file), 'utf8');
        const parsed = JSON.parse(raw) as CachedBookEnvelope;
        if (parsed?.book?.id) {
          books.push({
            ...parsed.book,
            provenance: 'cached_github',
          });
        }
      } catch {
        // Ignore corrupted cache entries
      }
    }
    return books;
  }
}
