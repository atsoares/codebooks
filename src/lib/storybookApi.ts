import type {
  LibraryBookSummary,
  MyFootprintData,
  StoryBook,
} from '../types/storybook';

export interface AnalyzeErrorResult {
  error: string;
  code?: string;
  owner?: string;
  repo?: string;
  hasIllustrativeFallback?: boolean;
}

export interface TrendingRepoItem {
  rank: number;
  owner: string;
  repo: string;
  fullName: string;
  title: string;
  description: string;
  descriptionPt?: string;
  studyStage?: 'foundation' | 'production' | 'frontier';
  language: string;
  stars: number;
  starsToday?: number;
  url: string;
  motif: 'constellation' | 'blueprint-grid' | 'waveform' | 'editorial-lines' | 'monolith';
}

export type CollectionKind = 'career' | 'github';
export type GitHubCollectionCategory =
  | 'engineering'
  | 'ai-data'
  | 'learning'
  | 'games-creative'
  | 'made-in-world';

export interface GitHubCollectionSummary {
  slug: string;
  kind: CollectionKind;
  category?: GitHubCollectionCategory;
  title: string;
  titlePt: string;
  kicker: string;
  description: string;
  descriptionPt: string;
  accentColor: string;
  sourceUrl: string;
  updatedTag?: string;
  itemCount?: number;
}

export interface GitHubCollectionDetail extends GitHubCollectionSummary {
  items: TrendingRepoItem[];
}

export async function fetchCollections(): Promise<GitHubCollectionSummary[]> {
  try {
    const res = await fetch('/api/collections');
    if (!res.ok) return [];
    const data = (await res.json()) as { collections?: GitHubCollectionSummary[] };
    return Array.isArray(data.collections) ? data.collections : [];
  } catch {
    return [];
  }
}

export async function fetchCollectionDetail(slug: string): Promise<GitHubCollectionDetail | null> {
  try {
    const res = await fetch(`/api/collections/${encodeURIComponent(slug)}`);
    if (!res.ok) return null;
    const data = (await res.json()) as { collection?: GitHubCollectionDetail };
    return data.collection ?? null;
  } catch {
    return null;
  }
}

export interface MostReadBookItem {
  repoSlug: string;
  owner: string;
  repo: string;
  title: string;
  language: string;
  reads: number;
}

export async function fetchTrendingRepos(): Promise<TrendingRepoItem[]> {
  try {
    const res = await fetch('/api/trending');
    if (!res.ok) return [];
    const data = (await res.json()) as { items?: TrendingRepoItem[] };
    return Array.isArray(data.items) ? data.items : [];
  } catch {
    return [];
  }
}

export async function fetchMostReadBooks(): Promise<{
  items: MostReadBookItem[];
  isLiveRanking: boolean;
}> {
  try {
    const res = await fetch('/api/books/most-read');
    if (!res.ok) return { items: [], isLiveRanking: false };
    const data = (await res.json()) as {
      items?: MostReadBookItem[];
      isLiveRanking?: boolean;
    };
    return {
      items: Array.isArray(data.items) ? data.items : [],
      isLiveRanking: Boolean(data.isLiveRanking),
    };
  } catch {
    return { items: [], isLiveRanking: false };
  }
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

export interface AuthUserProfile {
  login: string;
  name?: string | null;
  avatarUrl?: string;
  profileUrl: string;
}

export interface AuthStateResponse {
  authenticated: boolean;
  oauthConfigured: boolean;
  user: AuthUserProfile | null;
}

export async function fetchAuthMe(): Promise<AuthStateResponse> {
  const res = await fetch('/api/auth/me', { credentials: 'include' });
  if (!res.ok) {
    return { authenticated: false, oauthConfigured: false, user: null };
  }
  return (await res.json()) as AuthStateResponse;
}

export async function logoutGitHub(): Promise<void> {
  await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
}

export async function fetchMyGitHubRepos(): Promise<{
  user: AuthUserProfile;
  books: LibraryBookSummary[];
}> {
  const res = await fetch('/api/auth/repos', { credentials: 'include' });
  if (!res.ok) {
    throw new Error(`Failed to load your repositories (${res.status})`);
  }
  return (await res.json()) as { user: AuthUserProfile; books: LibraryBookSummary[] };
}

export async function fetchPublicProfileShelf(username: string): Promise<{
  profile: AuthUserProfile;
  books: LibraryBookSummary[];
}> {
  const res = await fetch(`/api/profiles/${encodeURIComponent(username.trim())}/books`);
  const data = (await res.json()) as {
    profile?: AuthUserProfile;
    books?: LibraryBookSummary[];
    error?: string;
  };
  if (!res.ok || !data.profile || !data.books) {
    throw new Error(data.error ?? `Unable to load @${username}'s public shelf.`);
  }
  return { profile: data.profile, books: data.books };
}

export async function createPrivateRedactedShare(book: StoryBook): Promise<{
  token: string;
  sharePath: string;
  expiresAt: string;
  book: StoryBook;
}> {
  const res = await fetch('/api/shares/private', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ allowSharePrivate: true, book }),
  });
  const data = (await res.json()) as {
    token?: string;
    sharePath?: string;
    expiresAt?: string;
    book?: StoryBook;
    error?: string;
  };
  if (!res.ok || !data.token || !data.sharePath || !data.book) {
    throw new Error(data.error ?? 'Unable to create redacted share link.');
  }
  return {
    token: data.token,
    sharePath: data.sharePath,
    expiresAt: data.expiresAt ?? '',
    book: data.book,
  };
}

export async function fetchRedactedSharedBook(token: string): Promise<StoryBook> {
  const res = await fetch(`/api/shares/${encodeURIComponent(token)}`);
  const data = (await res.json()) as { book?: StoryBook; error?: string };
  if (!res.ok || !data.book) {
    throw new Error(data.error ?? 'Shared book link not found or expired.');
  }
  return data.book;
}

export async function fetchMyFootprint(
  owner: string,
  repo: string
): Promise<MyFootprintData | null> {
  try {
    const res = await fetch(
      `/api/books/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/footprint`,
      { credentials: 'include' }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { footprint?: MyFootprintData };
    return data.footprint ?? null;
  } catch {
    return null;
  }
}

export async function revokePrivateRedactedShare(token: string): Promise<void> {
  const res = await fetch(`/api/shares/${encodeURIComponent(token)}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  if (!res.ok) {
    throw new Error('Unable to revoke share link.');
  }
}

export async function analyzeGitHubRepository(options: {
  url: string;
  forceRefresh?: boolean;
  useIllustrativeFallback?: boolean;
  allowPrivateConsent?: boolean;
  signal?: AbortSignal;
}): Promise<{ book?: StoryBook; failure?: AnalyzeErrorResult; ephemeral?: boolean }> {
  const { signal, ...payload } = options;
  const res = await fetch('/api/books/analyze', {
    method: 'POST',
    credentials: 'include',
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
        error: `Local API returned an unexpected response (${res.status}). Make sure you restarted "npm run dev" in this repository.`,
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
