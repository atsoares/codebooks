import type { LibraryBookSummary, StoryBook } from '../types/storybook';

export interface AnalyzeErrorResult {
  error: string;
  code?: string;
  owner?: string;
  repo?: string;
  hasIllustrativeFallback?: boolean;
}

export async function fetchLibraryBooks(): Promise<LibraryBookSummary[]> {
  const res = await fetch('/api/books');
  if (!res.ok) {
    throw new Error(`Failed to load library (${res.status})`);
  }
  const data = (await res.json()) as { books: LibraryBookSummary[] };
  return data.books;
}

export async function fetchStoryBook(
  owner: string,
  repo: string,
  signal?: AbortSignal
): Promise<StoryBook> {
  const res = await fetch(
    `/api/books/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
    signal ? { signal } : undefined
  );
  if (!res.ok) {
    throw new Error(`Book ${owner}/${repo} not found (${res.status})`);
  }
  const data = (await res.json()) as { book: StoryBook };
  return data.book;
}

export async function analyzeGitHubRepository(options: {
  url: string;
  forceRefresh?: boolean;
  useIllustrativeFallback?: boolean;
  signal?: AbortSignal;
}): Promise<{ book?: StoryBook; failure?: AnalyzeErrorResult }> {
  const { signal, ...payload } = options;
  const res = await fetch('/api/books/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    ...(signal ? { signal } : {}),
  });
  const rawText = await res.text();
  let data: ({ book?: StoryBook } & AnalyzeErrorResult) | null = null;
  try {
    data = JSON.parse(rawText) as { book?: StoryBook } & AnalyzeErrorResult;
  } catch {
    return {
      failure: {
        error: `Local API returned an unexpected response (${res.status}). Make sure you restarted "npm run dev" in this worktree.`,
        code: 'API_ERROR',
      },
    };
  }
  if (!res.ok || !data?.book) {
    return {
      failure: {
        error: data.error ?? 'Unable to analyze repository.',
        code: data.code,
        owner: data.owner,
        repo: data.repo,
        hasIllustrativeFallback: data.hasIllustrativeFallback,
      },
    };
  }
  return { book: data.book };
}
