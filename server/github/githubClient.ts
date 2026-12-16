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

export interface RawGitHubDataset {
  repo: RawGitHubRepo;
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
    const msg =
      remaining === '0'
        ? 'GitHub public API rate limit reached. Add GITHUB_TOKEN to .env or use a curated illustrative demo.'
        : 'GitHub API access temporarily limited.';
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

  const [languagesMap, pulls, rawIssues, commits, releases, contributors] =
    await Promise.all([
      fetchOptional<Record<string, number>>(
        `${base}/languages`,
        {},
        limitations,
        'Language breakdown'
      ),
      fetchOptional<RawGitHubPull[]>(
        `${base}/pulls?state=all&sort=updated&direction=desc&per_page=20`,
        [],
        limitations,
        'Pull requests'
      ),
      fetchOptional<RawGitHubIssue[]>(
        `${base}/issues?state=all&sort=comments&direction=desc&per_page=20`,
        [],
        limitations,
        'Issues & discussions'
      ),
      fetchOptional<RawGitHubCommit[]>(
        `${base}/commits?per_page=20`,
        [],
        limitations,
        'Recent commits'
      ),
      fetchOptional<RawGitHubRelease[]>(
        `${base}/releases?per_page=10`,
        [],
        limitations,
        'Releases'
      ),
      fetchOptional<RawGitHubContributor[]>(
        `${base}/contributors?per_page=10`,
        [],
        limitations,
        'Public contributors'
      ),
    ]);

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
    'GitHub Discussions require GraphQL authentication and are not fetched in unauthenticated public mode.'
  );

  return {
    repo: repoData,
    languages,
    pulls,
    issues,
    commits,
    releases,
    contributors,
    limitations,
  };
}
