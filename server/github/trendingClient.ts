/**
 * Daily GitHub Trending showcase fetcher with 30-minute in-memory TTL cache
 * and deterministic fallback list so the Home showcase NEVER breaks offline or under rate limits.
 */

export interface TrendingRepoItem {
  owner: string;
  repo: string;
  fullName: string;
  title: string;
  description: string;
  language: string;
  stars: number;
  url: string;
  motif: 'constellation' | 'blueprint-grid' | 'waveform' | 'editorial-lines' | 'monolith';
}

const FALLBACK_TRENDING_REPOS: TrendingRepoItem[] = [
  {
    owner: 'kalil0321',
    repo: 'reverse-api-engineer',
    fullName: 'kalil0321/reverse-api-engineer',
    title: 'Reverse API Engineer',
    description: 'Traffic capture, HAR synthesis, and deterministic API client generation.',
    language: 'Python',
    stars: 2400,
    url: 'https://github.com/kalil0321/reverse-api-engineer',
    motif: 'constellation',
  },
  {
    owner: 'microsoft',
    repo: 'vscode',
    fullName: 'microsoft/vscode',
    title: 'Inside the Editor',
    description: 'Workbench isolation, extension hosts, and a decade of TypeScript scale.',
    language: 'TypeScript',
    stars: 168000,
    url: 'https://github.com/microsoft/vscode',
    motif: 'blueprint-grid',
  },
  {
    owner: 'astral-sh',
    repo: 'ruff',
    fullName: 'astral-sh/ruff',
    title: 'Architecture of Ruff',
    description: 'An extremely fast Python linter and code formatter written in Rust.',
    language: 'Rust',
    stars: 37000,
    url: 'https://github.com/astral-sh/ruff',
    motif: 'monolith',
  },
  {
    owner: 'basecamp',
    repo: 'fizzy',
    fullName: 'basecamp/fizzy',
    title: 'The Story of Fizzy',
    description: 'Domain modeling, Rails craftsmanship, and pragmatic product architecture.',
    language: 'Ruby',
    stars: 4100,
    url: 'https://github.com/basecamp/fizzy',
    motif: 'waveform',
  },
];

const MOTIFS: TrendingRepoItem['motif'][] = [
  'constellation',
  'blueprint-grid',
  'monolith',
  'waveform',
  'editorial-lines',
];

function prettyRepoTitle(repo: string): string {
  return repo
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

let cachedTrending: { items: TrendingRepoItem[]; fetchedAt: number } | null = null;
const TRENDING_TTL_MS = 30 * 60 * 1000;

export async function fetchTrendingGitHubRepos(options?: {
  authToken?: string;
  fetchImpl?: typeof fetch;
}): Promise<TrendingRepoItem[]> {
  const now = Date.now();
  if (cachedTrending && now - cachedTrending.fetchedAt < TRENDING_TTL_MS) {
    return cachedTrending.items;
  }

  const fetchFn = options?.fetchImpl ?? fetch;
  try {
    // Query recently active high-momentum repositories from GitHub Search API
    const sevenDaysAgo = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const url = `https://api.github.com/search/repositories?q=created:>${sevenDaysAgo}+stars:>50&sort=stars&order=desc&per_page=4`;
    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'codebooks-trending-client',
    };
    if (options?.authToken) {
      headers.Authorization = `Bearer ${options.authToken}`;
    }

    const res = await fetchFn(url, { headers });
    if (!res.ok) {
      return FALLBACK_TRENDING_REPOS;
    }

    const json = (await res.json()) as {
      items?: Array<{
        name: string;
        full_name: string;
        owner?: { login?: string };
        description?: string | null;
        language?: string | null;
        stargazers_count?: number;
        html_url: string;
      }>;
    };

    const parsed: TrendingRepoItem[] = (json.items ?? [])
      .filter((item) => Boolean(item.owner?.login && item.name))
      .slice(0, 4)
      .map((item, idx) => ({
        owner: item.owner!.login!,
        repo: item.name,
        fullName: item.full_name,
        title: prettyRepoTitle(item.name),
        description:
          item.description?.trim() ||
          `Trending ${item.language ?? 'open-source'} repository on GitHub today.`,
        language: item.language ?? 'Code',
        stars: item.stargazers_count ?? 0,
        url: item.html_url,
        motif: MOTIFS[idx % MOTIFS.length]!,
      }));

    const items = parsed.length >= 3 ? parsed : FALLBACK_TRENDING_REPOS;
    cachedTrending = { items, fetchedAt: now };
    return items;
  } catch {
    return FALLBACK_TRENDING_REPOS;
  }
}

export function getFallbackTrendingRepos(): TrendingRepoItem[] {
  return FALLBACK_TRENDING_REPOS;
}

export function resetTrendingCacheForTests(): void {
  cachedTrending = null;
}
