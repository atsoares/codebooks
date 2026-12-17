export interface RawGitHubRepo {
  name: string;
  full_name: string;
  owner: { login: string; html_url: string; avatar_url?: string };
  html_url: string;
  description: string | null;
  created_at: string;
  updated_at: string;
  pushed_at: string;
  language: string | null;
  topics?: string[];
  stargazers_count: number;
  forks_count: number;
  open_issues_count: number;
  default_branch: string;
  archived?: boolean;
  homepage?: string | null;
}

export interface RawGitHubPull {
  number: number;
  title: string;
  state: 'open' | 'closed';
  merged_at: string | null;
  created_at: string;
  updated_at: string;
  html_url: string;
  body: string | null;
  user: { login: string; html_url: string } | null;
  comments?: number;
  labels?: Array<{ name: string }>;
}

export interface RawGitHubIssue {
  number: number;
  title: string;
  state: 'open' | 'closed';
  created_at: string;
  updated_at: string;
  html_url: string;
  body: string | null;
  comments: number;
  user: { login: string; html_url: string } | null;
  pull_request?: unknown;
  labels?: Array<{ name: string }>;
}

export interface RawGitHubCommit {
  sha: string;
  html_url: string;
  commit: {
    message: string;
    author: { name?: string; date?: string } | null;
  };
  author: { login: string; html_url: string } | null;
}

export interface RawGitHubRelease {
  id: number;
  tag_name: string;
  name: string | null;
  published_at: string | null;
  created_at: string;
  html_url: string;
  body: string | null;
}

export interface RawGitHubContributor {
  login: string;
  avatar_url?: string;
  html_url: string;
  contributions: number;
}

export interface RawGitHubContentEntry {
  name: string;
  path: string;
  type: 'file' | 'dir' | 'symlink' | 'submodule';
}

export interface RawGitHubDataset {
  repo: RawGitHubRepo;
  readmeExcerpt: string | null;
  topLevelEntries: RawGitHubContentEntry[];
  languages: string[];
  pulls: RawGitHubPull[];
  issues: RawGitHubIssue[];
  commits: RawGitHubCommit[];
  releases: RawGitHubRelease[];
  contributors: RawGitHubContributor[];
  limitations: string[];
}

export type GitHubErrorCode = 'NOT_FOUND' | 'RATE_LIMITED' | 'NETWORK_ERROR' | 'API_ERROR';

export class GitHubApiError extends Error {
  readonly code: GitHubErrorCode;
  readonly status?: number;

  constructor(message: string, code: GitHubErrorCode, status?: number) {
    super(message);
    this.name = 'GitHubApiError';
    this.code = code;
    this.status = status;
  }
}

function buildHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'github-project-storybook-local/1.0',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  const token = process.env.GITHUB_TOKEN?.trim();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function fetchJson<T>(url: string, timeoutMs = 12_000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let res: Response;
  try {
    res = await fetch(url, {
      headers: buildHeaders(),
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    throw new GitHubApiError(
      err instanceof Error && err.name === 'AbortError'
        ? 'GitHub API request timed out.'
        : 'Unable to reach GitHub API (network unavailable or offline).',
      'NETWORK_ERROR'
    );
  }
  clearTimeout(timer);

  if (res.status === 404) {
    throw new GitHubApiError('Repository not found or is private on GitHub.', 'NOT_FOUND', 404);
  }
  if (res.status === 403 || res.status === 429) {
    const remaining = res.headers.get('x-ratelimit-remaining');
    const resetEpoch = Number(res.headers.get('x-ratelimit-reset') ?? 0);
    const waitMins =
      resetEpoch > 0
        ? Math.max(1, Math.ceil((resetEpoch * 1000 - Date.now()) / 60_000))
        : null;
    const resetSuffix = waitMins ? ` (resets in ~${waitMins} min)` : '';
    const msg =
      remaining === '0'
        ? `GitHub public API rate limit reached${resetSuffix}. Add a read-only GITHUB_TOKEN to .env for 5,000 req/hr, or open a curated illustrative demo.`
        : `GitHub API access temporarily limited${resetSuffix}.`;
    throw new GitHubApiError(msg, 'RATE_LIMITED', res.status);
  }
  if (!res.ok) {
    throw new GitHubApiError(`GitHub API responded with status ${res.status}.`, 'API_ERROR', res.status);
  }

  return (await res.json()) as T;
}

async function fetchOptional<T>(
  url: string,
  fallback: T,
  limitations: string[],
  label: string
): Promise<T> {
  try {
    return await fetchJson<T>(url);
  } catch (err) {
    const reason =
      err instanceof GitHubApiError && err.code === 'RATE_LIMITED'
        ? 'rate-limited by GitHub API'
        : 'unavailable from GitHub API';
    limitations.push(`${label} could not be retrieved (${reason}).`);
    return fallback;
  }
}

/**
 * Fetches live public repository metadata, PRs, issues, commits, releases,
 * languages, and contributors from the GitHub REST API (no auth required for public repos).
 */
export async function fetchLiveGitHubDataset(
  owner: string,
  repo: string
): Promise<RawGitHubDataset> {
  const base = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  const limitations: string[] = [];

  // Primary repo metadata is required
  const repoData = await fetchJson<RawGitHubRepo>(base);

  const [
    readmeRaw,
    rootContents,
    languagesMap,
    pulls,
    rawIssues,
    commits,
    releases,
    contributors,
  ] = await Promise.all([
    fetchOptional<{ content?: string; encoding?: string } | null>(
      `${base}/readme`,
      null,
      limitations,
      'README documentation'
    ),
    fetchOptional<RawGitHubContentEntry[]>(
      `${base}/contents`,
      [],
      limitations,
      'Root directory structure'
    ),
    fetchOptional<Record<string, number>>(
      `${base}/languages`,
      {},
      limitations,
      'Language breakdown'
    ),
    fetchOptional<RawGitHubPull[]>(
      `${base}/pulls?state=all&sort=popularity&direction=desc&per_page=25`,
      [],
      limitations,
      'High-signal pull requests'
    ),
    fetchOptional<RawGitHubIssue[]>(
      `${base}/issues?state=all&sort=comments&direction=desc&per_page=25`,
      [],
      limitations,
      'High-discussion issues'
    ),
    fetchOptional<RawGitHubCommit[]>(
      `${base}/commits?per_page=25`,
      [],
      limitations,
      'Commit history sample'
    ),
    fetchOptional<RawGitHubRelease[]>(
      `${base}/releases?per_page=15`,
      [],
      limitations,
      'Published releases'
    ),
    fetchOptional<RawGitHubContributor[]>(
      `${base}/contributors?per_page=12`,
      [],
      limitations,
      'Public contributors'
    ),
  ]);

  let readmeExcerpt: string | null = null;
  if (readmeRaw?.content && readmeRaw.encoding === 'base64') {
    try {
      readmeExcerpt = Buffer.from(readmeRaw.content, 'base64').toString('utf8').slice(0, 6000);
    } catch {
      readmeExcerpt = null;
    }
  }

  const topLevelEntries = Array.isArray(rootContents)
    ? rootContents.map((e) => ({ name: e.name, path: e.path, type: e.type }))
    : [];

  const languages = Object.keys(languagesMap);
  if (languages.length === 0 && repoData.language) {
    languages.push(repoData.language);
  }

  // GitHub's /issues endpoint includes PRs; separate real issues cleanly
  const issues = rawIssues.filter((item) => !item.pull_request);

  if (releases.length === 0) {
    limitations.push('No formal GitHub Releases were published for this repository.');
  }
  limitations.push(
    'GitHub Discussions and full commit-graph history require authenticated GraphQL or git clone access; current investigation reflects public REST API archives.'
  );

  return {
    repo: repoData,
    readmeExcerpt,
    topLevelEntries,
    languages,
    pulls,
    issues,
    commits,
    releases,
    contributors,
    limitations,
  };
}
