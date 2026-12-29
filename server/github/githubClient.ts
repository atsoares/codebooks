import { z } from 'zod';
import type { AuthorEditionConfig } from '../../src/types/storybook';
import {
  analyzeGitBloblessArchive,
  type GitArchiveAnalysis,
  type GitCommandRunner,
} from './gitArchiveAdapter';
import {
  buildStackInspection,
  parseBuildGradle,
  parsePomXml,
  type RepositoryStackInspection,
} from './stackInspector';

const SAFE_HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

const AuthorEditionSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  subtitle: z.string().trim().min(1).max(220).optional(),
  foreword: z.string().trim().min(1).max(500).optional(),
  verifiedBy: z.string().trim().min(1).max(60).optional(),
  coverColor: z.string().regex(SAFE_HEX_COLOR).optional(),
  coverAccent: z.string().regex(SAFE_HEX_COLOR).optional(),
  finish: z.enum(['linen', 'leather', 'matte']).optional(),
  fontStyle: z.enum(['editorial-serif', 'technical-mono']).optional(),
  allowPdfExport: z.boolean().optional(),
});

export function parseAuthorEditionJson(rawText: string | null): AuthorEditionConfig | null {
  if (!rawText) return null;
  try {
    const parsed = JSON.parse(rawText);
    const result = AuthorEditionSchema.safeParse(parsed);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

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
  fork?: boolean;
  private?: boolean;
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
  closed_at?: string | null;
  html_url: string;
  body: string | null;
  comments: number;
  user: { login: string; html_url: string } | null;
  pull_request?: unknown;
  labels?: Array<{ name: string }>;
}

export interface RepoDiscussionExcerpt {
  parentType: 'pull_request' | 'issue';
  parentNumber: number;
  parentTitle: string;
  parentUrl: string;
  commentUrl: string;
  author: string;
  date: string;
  body: string;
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

export interface RepoManifestSummary {
  fileName: string;
  url: string;
  ecosystem: 'node' | 'rust' | 'python' | 'go' | 'cpp' | 'ruby' | 'java' | 'other';
  packageName?: string;
  workspaces: string[];
  dependencies: string[];
  scripts: string[];
}

export interface RepoDocExcerpt {
  path: string;
  url: string;
  excerpt: string;
}

export interface RawGitHubDataset {
  repo: RawGitHubRepo;
  readmeExcerpt: string | null;
  topLevelEntries: RawGitHubContentEntry[];
  docsEntries?: RawGitHubContentEntry[];
  /** Entries inside formal proposal/governance directories (rfcs/, keps/, adrs/, proposals/). */
  proposalEntries?: RawGitHubContentEntry[];
  manifestSummary?: RepoManifestSummary | null;
  architectureDoc?: RepoDocExcerpt | null;
  /** Additional architecture/design/ADR docs discovered dynamically across docs/ or repository tree. */
  architectureDocs?: RepoDocExcerpt[];
  changelogDoc?: RepoDocExcerpt | null;
  /** Top non-bot review/discussion comments from anchor PRs/issues (P1.1). */
  anchorDiscussions?: RepoDiscussionExcerpt[];
  /** Closing non-bot human comments from closed unmerged PRs (Etapa 2B — T07). */
  closedUnmergedComments?: RepoDiscussionExcerpt[];
  latestEvidenceDate?: string;
  languages: string[];
  pulls: RawGitHubPull[];
  issues: RawGitHubIssue[];
  commits: RawGitHubCommit[];
  /** Stratified early + mid-life commits spanning the repository's lifespan (Phase B). */
  historicalCommits?: RawGitHubCommit[];
  /** Targeted domain/concept rename commits (Phase B / P0.1). */
  renameCommits?: RawGitHubCommit[];
  /** Targeted deliberate feature-removal commits (Phase B / P0.1). */
  deletionCommits?: RawGitHubCommit[];
  /** Targeted multi-year migration/rewrite PRs (P2 — T08). */
  migrationEvidence?: RawGitHubIssue[];
  /** Targeted incident/postmortem/outage/regression issues & PRs (P2 — T09). */
  incidentEvidence?: RawGitHubIssue[];
  /** Full-history deterministic analysis from blobless git clone (Etapa 2A). */
  gitArchive?: GitArchiveAnalysis | null;
  /** Map of key repository file paths (README, manifest, architecture, changelog) -> git blob SHA. */
  keyFileBlobShas?: Record<string, string>;
  /** Optional official author customization parsed from `.storybook.json` in repo root. */
  authorEdition?: AuthorEditionConfig | null;
  /** Raw README text (when available) for deep archetype/endpoint inspection. */
  readme?: string | null;
  /** Universal stack, source-layer, Docker & deterministic engineering review inspection. */
  stackInspection?: RepositoryStackInspection | null;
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

export interface GitHubFetchOptions {
  /**
   * Injectable GitHub bearer token (local PAT, OAuth token, or ephemeral GitHub App token).
   * When explicitly provided (including empty string), overrides environment fallback so
   * multi-tenant Cloud callers never leak global credentials.
   */
  authToken?: string;
  /** Optional per-request timeout in ms (default: 12000). */
  timeoutMs?: number;
  /** Optional custom fetch implementation (useful for tests or non-Node runtimes). */
  fetchImpl?: typeof fetch;
  /**
   * Enable blobless git archive analysis (defaults to true for live calls when fetchImpl is not mocked).
   */
  enableGitArchive?: boolean;
  /** Optional custom git command runner for deterministic unit tests. */
  gitArchiveRunner?: GitCommandRunner;
  /** Optional previous HEAD SHA to measure incremental commits (`previousHeadSha..HEAD`). */
  previousHeadSha?: string;
}

function buildHeaders(authToken?: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'github-project-storybook-core/1.0',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  const token = authToken?.trim();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function fetchJson<T>(url: string, options?: GitHubFetchOptions): Promise<T> {
  const timeoutMs = options?.timeoutMs ?? 12_000;
  const fetchFn = options?.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let res: Response;
  try {
    res = await fetchFn(url, {
      headers: buildHeaders(options?.authToken),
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
  label: string,
  options?: GitHubFetchOptions
): Promise<T> {
  try {
    return await fetchJson<T>(url, options);
  } catch (err) {
    const reason =
      err instanceof GitHubApiError && err.code === 'RATE_LIMITED'
        ? 'rate-limited by GitHub API'
        : 'unavailable from GitHub API';
    limitations.push(`${label} could not be retrieved (${reason}).`);
    return fallback;
  }
}

function decodeBase64Content(
  raw: { content?: string; encoding?: string } | null,
  maxChars = 6000
): string | null {
  if (!raw?.content || raw.encoding !== 'base64') return null;
  try {
    return Buffer.from(raw.content, 'base64').toString('utf8').slice(0, maxChars);
  } catch {
    return null;
  }
}

/**
 * Deterministically parses a repository root manifest (package.json, Cargo.toml, go.mod,
 * pyproject.toml, CMakeLists.txt) into architectural metadata without external LLM calls.
 */
export function parseManifestContent(
  fileName: string,
  rawContent: string,
  url: string
): RepoManifestSummary | null {
  const lower = fileName.toLowerCase();

  if (lower === 'package.json') {
    try {
      const pkg = JSON.parse(rawContent) as {
        name?: string;
        workspaces?: string[] | { packages?: string[] };
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
        scripts?: Record<string, string>;
      };
      const workspaces = Array.isArray(pkg.workspaces)
        ? pkg.workspaces.slice(0, 8)
        : Array.isArray(pkg.workspaces?.packages)
          ? pkg.workspaces.packages.slice(0, 8)
          : [];
      const deps = [
        ...Object.keys(pkg.dependencies ?? {}),
        ...Object.keys(pkg.devDependencies ?? {}),
      ].slice(0, 12);
      const scripts = Object.keys(pkg.scripts ?? {}).slice(0, 8);
      return {
        fileName,
        url,
        ecosystem: 'node',
        packageName: typeof pkg.name === 'string' ? pkg.name : undefined,
        workspaces,
        dependencies: deps,
        scripts,
      };
    } catch {
      return null;
    }
  }

  if (lower === 'cargo.toml') {
    const pkgName = rawContent.match(/^\s*name\s*=\s*"([^"]+)"/m)?.[1];
    const membersMatch = rawContent.match(/members\s*=\s*\[([\s\S]*?)\]/m);
    const workspaces = membersMatch
      ? Array.from(membersMatch[1].matchAll(/"([^"]+)"/g))
          .map((m) => m[1])
          .slice(0, 8)
      : [];
    // Support both [dependencies] and Rust monorepo [workspace.dependencies]
    const depsSection =
      rawContent.match(/\[(?:workspace\.)?dependencies\]([\s\S]*?)(?:\r?\n\[|$)/)?.[1] ?? '';
    const dependencies = Array.from(depsSection.matchAll(/^\s*([a-zA-Z0-9_-]+)\s*=/gm))
      .map((m) => m[1])
      .slice(0, 12);
    return {
      fileName,
      url,
      ecosystem: 'rust',
      packageName: pkgName,
      workspaces,
      dependencies,
      scripts: [],
    };
  }

  if (lower === 'go.mod') {
    const modName = rawContent.match(/^\s*module\s+(\S+)/m)?.[1];
    const dependencies = Array.from(rawContent.matchAll(/^\s+([a-zA-Z0-9._/-]+\.[a-zA-Z0-9._/-]+)\s+v/gm))
      .map((m) => m[1])
      .slice(0, 12);
    return {
      fileName,
      url,
      ecosystem: 'go',
      packageName: modName,
      workspaces: [],
      dependencies,
      scripts: [],
    };
  }

  if (lower === 'pyproject.toml') {
    const pkgName = rawContent.match(/^\s*name\s*=\s*"([^"]+)"/m)?.[1];
    const depsBlock = rawContent.match(/dependencies\s*=\s*\[([\s\S]*?)\]/m)?.[1] ?? '';
    const dependencies = Array.from(depsBlock.matchAll(/"([a-zA-Z0-9._-]+)/g))
      .map((m) => m[1])
      .slice(0, 12);
    return {
      fileName,
      url,
      ecosystem: 'python',
      packageName: pkgName,
      workspaces: [],
      dependencies,
      scripts: [],
    };
  }

  if (lower === 'gemfile') {
    const dependencies = Array.from(
      rawContent.matchAll(/^\s*gem\s+["']([a-zA-Z0-9._-]+)["']/gm)
    )
      .map((m) => m[1])
      .filter((name, idx, arr) => arr.indexOf(name) === idx)
      .slice(0, 14);
    return {
      fileName,
      url,
      ecosystem: 'ruby',
      workspaces: [],
      dependencies,
      scripts: [],
    };
  }

  if (lower === 'pom.xml') {
    const pom = parsePomXml(rawContent);
    return {
      fileName,
      url,
      ecosystem: 'java',
      packageName: pom.artifactId,
      workspaces: [],
      dependencies: pom.dependencies,
      scripts: ['mvn test', 'mvn package'],
    };
  }

  if (lower === 'build.gradle' || lower === 'build.gradle.kts') {
    const gradle = parseBuildGradle(rawContent);
    return {
      fileName,
      url,
      ecosystem: 'java',
      workspaces: [],
      dependencies: gradle.dependencies,
      scripts: ['gradle test', 'gradle build'],
    };
  }

  if (lower === 'cmakelists.txt') {
    const projName = rawContent.match(/project\s*\(\s*([a-zA-Z0-9._-]+)/i)?.[1];
    const subdirs = Array.from(rawContent.matchAll(/add_subdirectory\s*\(\s*([^)\s]+)/gi))
      .map((m) => m[1])
      .slice(0, 8);
    return {
      fileName,
      url,
      ecosystem: 'cpp',
      packageName: projName,
      workspaces: subdirs,
      dependencies: [],
      scripts: [],
    };
  }

  return null;
}

function computeLatestEvidenceDate(
  repo: RawGitHubRepo,
  commits: RawGitHubCommit[],
  releases: RawGitHubRelease[],
  pulls: RawGitHubPull[],
  issues: RawGitHubIssue[]
): string {
  const dates: string[] = [];
  if (repo.pushed_at) dates.push(repo.pushed_at.slice(0, 10));
  for (const c of commits) {
    if (c.commit.author?.date) dates.push(c.commit.author.date.slice(0, 10));
  }
  for (const r of releases) {
    const d = r.published_at ?? r.created_at;
    if (d) dates.push(d.slice(0, 10));
  }
  for (const p of pulls) {
    const d = p.merged_at ?? p.updated_at ?? p.created_at;
    if (d) dates.push(d.slice(0, 10));
  }
  for (const i of issues) {
    const d = i.updated_at ?? i.created_at;
    if (d) dates.push(d.slice(0, 10));
  }
  dates.sort();
  return dates[dates.length - 1] ?? new Date().toISOString().slice(0, 10);
}

/**
 * Fetches live public repository metadata, PRs, issues, commits, releases,
 * languages, contributors, root manifest, and architectural docs from the GitHub REST API.
 */
export async function fetchLiveGitHubDataset(
  owner: string,
  repo: string,
  options?: GitHubFetchOptions
): Promise<RawGitHubDataset> {
  const base = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  const limitations: string[] = [];

  const resolvedToken =
    options && 'authToken' in options ? options.authToken : process.env.GITHUB_TOKEN;
  const fetchOpts: GitHubFetchOptions = {
    authToken: resolvedToken,
    timeoutMs: options?.timeoutMs,
    fetchImpl: options?.fetchImpl,
  };

  // Primary repo metadata is required
  const repoData = await fetchJson<RawGitHubRepo>(base, fetchOpts);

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
      'README documentation',
      fetchOpts
    ),
    fetchOptional<RawGitHubContentEntry[]>(
      `${base}/contents`,
      [],
      limitations,
      'Root directory structure',
      fetchOpts
    ),
    fetchOptional<Record<string, number>>(
      `${base}/languages`,
      {},
      limitations,
      'Language breakdown',
      fetchOpts
    ),
    fetchOptional<RawGitHubPull[]>(
      `${base}/pulls?state=all&sort=popularity&direction=desc&per_page=25`,
      [],
      limitations,
      'High-signal pull requests',
      fetchOpts
    ),
    fetchOptional<{ items?: RawGitHubIssue[] } | null>(
      `https://api.github.com/search/issues?q=repo:${encodeURIComponent(owner)}/${encodeURIComponent(repo)}+is:issue&sort=comments&order=desc&per_page=25`,
      null,
      limitations,
      'High-discussion issues',
      fetchOpts
    ),
    fetchOptional<RawGitHubCommit[]>(
      `${base}/commits?per_page=25`,
      [],
      limitations,
      'Commit history sample',
      fetchOpts
    ),
    fetchOptional<RawGitHubRelease[]>(
      `${base}/releases?per_page=15`,
      [],
      limitations,
      'Published releases',
      fetchOpts
    ),
    fetchOptional<RawGitHubContributor[]>(
      `${base}/contributors?per_page=12`,
      [],
      limitations,
      'Public contributors',
      fetchOpts
    ),
  ]);

  const readmeExcerpt = decodeBase64Content(readmeRaw, 6000);

  const topLevelEntries = Array.isArray(rootContents)
    ? rootContents.map((e) => ({ name: e.name, path: e.path, type: e.type }))
    : [];

  // Increment 1: Selectively inspect root manifest, architectural/contributing docs, changelog, and docs/
  // ONLY when present in topLevelEntries (zero wasted 404 requests).
  const findEntry = (names: string[], type: 'file' | 'dir' = 'file') =>
    topLevelEntries.find(
      (e) => e.type === type && names.includes(e.name.toLowerCase())
    );

  const manifestEntry = findEntry([
    'package.json',
    'pom.xml',
    'build.gradle',
    'build.gradle.kts',
    'gemfile',
    'cargo.toml',
    'go.mod',
    'pyproject.toml',
    'cmakelists.txt',
  ]);
  const dockerfileEntry = findEntry(['dockerfile']);
  const composeEntry = findEntry([
    'docker-compose.yml',
    'docker-compose.yaml',
    'compose.yml',
    'compose.yaml',
  ]);
  const archEntry = findEntry(['architecture.md', 'contributing.md', 'design.md']);
  const changelogEntry = findEntry(['changelog.md', 'history.md', 'releases.md']);
  const authorEditionEntry = findEntry(['.storybook.json', 'storybook.json']);
  const docsDirEntry = findEntry(['docs', 'doc', 'documentation'], 'dir');
  const proposalDirEntry = findEntry(['rfcs', 'keps', 'adrs', 'proposals', 'text'], 'dir');

  const defaultBranch = repoData.default_branch || 'main';
  const blobUrl = (filePath: string) => `${repoData.html_url}/blob/${defaultBranch}/${filePath}`;

  // Phase B: Longitudinal stratified sampling across early & mid repository eras
  // (avoids temporal bias where only the latest 25 commits / latest month of PRs are seen).
  const createdMs = Date.parse(repoData.created_at);
  const latestMs = Date.parse(repoData.pushed_at || repoData.updated_at);
  const lifespanMs =
    Number.isFinite(createdMs) && Number.isFinite(latestMs) && latestMs > createdMs
      ? latestMs - createdMs
      : 0;
  const isMultiMonth = lifespanMs > 90 * 24 * 60 * 60 * 1000;

  const earlyAnchorIso = isMultiMonth
    ? new Date(createdMs + Math.round(lifespanMs * 0.25)).toISOString()
    : null;
  const midAnchorIso = isMultiMonth
    ? new Date(createdMs + Math.round(lifespanMs * 0.6)).toISOString()
    : null;
  const midDateStr = midAnchorIso ? midAnchorIso.slice(0, 10) : null;

  // Etapa 2A + 2C: Launch blobless git archive analysis in parallel with secondary REST fetches.
  // Private repos always clone to an ephemeral os.tmpdir() directory cleaned up in finally.
  const shouldRunGitArchive =
    options?.enableGitArchive ?? (!options?.fetchImpl || options.fetchImpl === fetch);
  const gitArchivePromise: Promise<GitArchiveAnalysis | null> = shouldRunGitArchive
    ? analyzeGitBloblessArchive(owner, repo, {
        authToken: fetchOpts.authToken || undefined,
        isPrivate: Boolean(repoData.private),
        previousHeadSha: options?.previousHeadSha,
        runGit: options?.gitArchiveRunner,
      })
    : Promise.resolve(null);

  const [
    manifestRaw,
    archRaw,
    changelogRaw,
    authorEditionRaw,
    docsContents,
    proposalContents,
    earlyCommits,
    midCommits,
    historicalPullSearch,
    renameCommitSearch,
  ] = await Promise.all([
    manifestEntry
      ? fetchOptional<{ content?: string; encoding?: string } | null>(
          `${base}/contents/${encodeURIComponent(manifestEntry.path)}`,
          null,
          limitations,
          `Manifest (${manifestEntry.name})`,
          fetchOpts
        )
      : Promise.resolve(null),
    archEntry
      ? fetchOptional<{ content?: string; encoding?: string } | null>(
          `${base}/contents/${encodeURIComponent(archEntry.path)}`,
          null,
          limitations,
          `Architecture/Contributing doc (${archEntry.name})`,
          fetchOpts
        )
      : Promise.resolve(null),
    changelogEntry
      ? fetchOptional<{ content?: string; encoding?: string } | null>(
          `${base}/contents/${encodeURIComponent(changelogEntry.path)}`,
          null,
          limitations,
          `Changelog (${changelogEntry.name})`,
          fetchOpts
        )
      : Promise.resolve(null),
    authorEditionEntry
      ? fetchOptional<{ content?: string; encoding?: string; sha?: string } | null>(
          `${base}/contents/${encodeURIComponent(authorEditionEntry.path)}`,
          null,
          limitations,
          `Author Edition (${authorEditionEntry.name})`,
          fetchOpts
        )
      : Promise.resolve(null),
    docsDirEntry
      ? fetchOptional<RawGitHubContentEntry[]>(
          `${base}/contents/${encodeURIComponent(docsDirEntry.path)}`,
          [],
          limitations,
          `Documentation directory (${docsDirEntry.name}/)`,
          fetchOpts
        )
      : Promise.resolve([]),
    proposalDirEntry
      ? fetchOptional<RawGitHubContentEntry[]>(
          `${base}/contents/${encodeURIComponent(proposalDirEntry.path)}`,
          [],
          limitations,
          `Proposals/RFCs directory (${proposalDirEntry.name}/)`,
          fetchOpts
        )
      : Promise.resolve([]),
    earlyAnchorIso
      ? fetchOptional<RawGitHubCommit[]>(
          `${base}/commits?until=${encodeURIComponent(earlyAnchorIso)}&per_page=20`,
          [],
          limitations,
          'Early-era commit sample',
          fetchOpts
        )
      : Promise.resolve([]),
    midAnchorIso
      ? fetchOptional<RawGitHubCommit[]>(
          `${base}/commits?until=${encodeURIComponent(midAnchorIso)}&per_page=20`,
          [],
          limitations,
          'Mid-era commit sample',
          fetchOpts
        )
      : Promise.resolve([]),
    midDateStr
      ? fetchOptional<{ items?: RawGitHubIssue[] } | null>(
          `https://api.github.com/search/issues?q=repo:${encodeURIComponent(owner)}/${encodeURIComponent(repo)}+is:pr+is:merged+created:<${midDateStr}&sort=comments&order=desc&per_page=15`,
          null,
          limitations,
          'Historical merged pull requests',
          fetchOpts
        )
      : Promise.resolve(null),
    isMultiMonth
      ? fetchOptional<{ items?: RawGitHubCommit[] } | null>(
          `https://api.github.com/search/commits?q=repo:${encodeURIComponent(owner)}/${encodeURIComponent(repo)}+rename&sort=committer-date&order=asc&per_page=15`,
          null,
          limitations,
          'Domain rename commit search',
          fetchOpts
        )
      : Promise.resolve(null),
  ]);

  const pauseForSearchRateLimit = async () => {
    if (!options?.fetchImpl) {
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  };

  // Run targeted searches sequentially with brief spacing to stay within GitHub Search secondary rate limits
  if (isMultiMonth) await pauseForSearchRateLimit();
  const deletionCommitSearch = isMultiMonth
    ? await fetchOptional<{ items?: RawGitHubCommit[] } | null>(
        `https://api.github.com/search/commits?q=repo:${encodeURIComponent(owner)}/${encodeURIComponent(repo)}+remove&sort=committer-date&order=desc&per_page=15`,
        null,
        limitations,
        'Feature removal commit search',
        fetchOpts
      )
    : null;

  // P2 (T08 & T09): Sequential title-scoped searches for multi-year migrations and incidents/postmortems
  if (isMultiMonth) await pauseForSearchRateLimit();
  const migrationSearch = isMultiMonth
    ? await fetchOptional<{ items?: RawGitHubIssue[] } | null>(
        `https://api.github.com/search/issues?q=repo:${encodeURIComponent(owner)}/${encodeURIComponent(repo)}+is:pr+is:merged+(migrate+OR+migration+OR+rewrite+OR+convert)+in:title&sort=comments&order=desc&per_page=15`,
        null,
        limitations,
        'Multi-year migration PR search',
        fetchOpts
      )
    : null;

  if (isMultiMonth) await pauseForSearchRateLimit();
  const incidentSearch = isMultiMonth
    ? await fetchOptional<{ items?: RawGitHubIssue[] } | null>(
        `https://api.github.com/search/issues?q=repo:${encodeURIComponent(owner)}/${encodeURIComponent(repo)}+is:issue+(postmortem+OR+outage+OR+incident+OR+regression)+in:title&sort=comments&order=desc&per_page=15`,
        null,
        limitations,
        'Incident and postmortem search',
        fetchOpts
      )
    : null;

  const manifestText = decodeBase64Content(manifestRaw, 24_000);
  const manifestSummary =
    manifestEntry && manifestText
      ? parseManifestContent(manifestEntry.name, manifestText, blobUrl(manifestEntry.path))
      : null;

  const archText = decodeBase64Content(archRaw, 4000);
  const architectureDoc: RepoDocExcerpt | null =
    archEntry && archText
      ? { path: archEntry.path, url: blobUrl(archEntry.path), excerpt: archText }
      : null;

  const changelogText = decodeBase64Content(changelogRaw, 3500);
  const changelogDoc: RepoDocExcerpt | null =
    changelogEntry && changelogText
      ? { path: changelogEntry.path, url: blobUrl(changelogEntry.path), excerpt: changelogText }
      : null;

  const authorEditionText = decodeBase64Content(authorEditionRaw, 4000);
  const authorEdition = parseAuthorEditionJson(authorEditionText);

  const docsEntries = Array.isArray(docsContents)
    ? docsContents.slice(0, 20).map((e) => ({ name: e.name, path: e.path, type: e.type }))
    : [];
  const proposalEntries = Array.isArray(proposalContents)
    ? proposalContents.slice(0, 20).map((e) => ({ name: e.name, path: e.path, type: e.type }))
    : [];

  const languages = Object.keys(languagesMap);
  if (languages.length === 0 && repoData.language) {
    languages.push(repoData.language);
  }

  // Merge historical merged PRs (early/mid era) with recent popular PRs, deduplicated by PR number.
  // IMPORTANT: use closed_at ?? created_at (NEVER updated_at!) so old PRs preserve true historical dates.
  const seenPrNums = new Set(pulls.map((p) => p.number));
  const mergedPulls: RawGitHubPull[] = [...pulls];
  for (const item of historicalPullSearch?.items ?? []) {
    if (seenPrNums.has(item.number)) continue;
    seenPrNums.add(item.number);
    mergedPulls.push({
      number: item.number,
      title: item.title,
      state: item.state,
      merged_at: item.closed_at ?? item.created_at,
      created_at: item.created_at,
      updated_at: item.updated_at,
      html_url: item.html_url,
      body: item.body,
      user: item.user,
      comments: item.comments,
      labels: item.labels,
    });
  }

  // Combine stratified early + mid + recent commits (deduplicated by SHA, excluding Dependabot)
  const seenShas = new Set<string>();
  const historicalCommits: RawGitHubCommit[] = [];
  for (const c of [...earlyCommits, ...midCommits, ...commits]) {
    if (!c.sha || seenShas.has(c.sha)) continue;
    const authorLogin = c.author?.login?.toLowerCase() ?? '';
    if (authorLogin.includes('dependabot') || authorLogin.includes('renovate')) continue;
    seenShas.add(c.sha);
    historicalCommits.push(c);
  }
  historicalCommits.sort((a, b) =>
    (a.commit.author?.date ?? '').localeCompare(b.commit.author?.date ?? '')
  );

  // Search API (is:issue) returns ONLY real issues so high-comment PRs never drown out issues
  const issues: RawGitHubIssue[] = Array.isArray(rawIssues?.items)
    ? rawIssues.items.filter((item) => !item.pull_request)
    : [];
  const latestEvidenceDate = computeLatestEvidenceDate(
    repoData,
    commits,
    releases,
    mergedPulls,
    issues
  );

  const gitArchive = await gitArchivePromise;

  if (releases.length === 0) {
    limitations.push('No formal GitHub Releases were published for this repository.');
  }
  if (gitArchive) {
    limitations.push(
      `GitHub Discussions require GraphQL access; full commit history (${gitArchive.totalCommits.toLocaleString()} commits, ${gitArchive.firstCommitDate} → ${gitArchive.latestCommitDate}) was analyzed via blobless git archive without downloading file blobs.`
    );
  } else {
    limitations.push(
      'GitHub Discussions and full commit-graph history require authenticated GraphQL or git clone access; current investigation reflects stratified public REST API archives.'
    );
  }

  const renameCommits: RawGitHubCommit[] = Array.isArray(renameCommitSearch?.items)
    ? renameCommitSearch.items
    : [];
  const deletionCommits: RawGitHubCommit[] = Array.isArray(deletionCommitSearch?.items)
    ? deletionCommitSearch.items
    : [];
  const migrationEvidence: RawGitHubIssue[] = Array.isArray(migrationSearch?.items)
    ? migrationSearch.items
    : [];
  const incidentEvidence: RawGitHubIssue[] = Array.isArray(incidentSearch?.items)
    ? incidentSearch.items
    : [];

  // P1.1: Fetch substantive non-bot discussion comments from top 2 anchor PRs/issues
  const anchorTargets: Array<{
    type: 'pull_request' | 'issue';
    number: number;
    title: string;
    url: string;
  }> = [];
  const topAnchorPr = mergedPulls.find((p) => (p.comments ?? 0) >= 3) ?? mergedPulls[0];
  if (topAnchorPr) {
    anchorTargets.push({
      type: 'pull_request',
      number: topAnchorPr.number,
      title: topAnchorPr.title,
      url: topAnchorPr.html_url,
    });
  }
  const topAnchorIssue = issues.find((i) => i.comments >= 5) ?? issues[0];
  if (topAnchorIssue && topAnchorIssue.number !== topAnchorPr?.number) {
    anchorTargets.push({
      type: 'issue',
      number: topAnchorIssue.number,
      title: topAnchorIssue.title,
      url: topAnchorIssue.html_url,
    });
  }

  // Etapa 2B (T07): Fetch closing human comments from up to 2 closed unmerged PRs
  const unmergedTargets = mergedPulls
    .filter((p) => p.state === 'closed' && !p.merged_at)
    .sort((a, b) => (b.comments ?? 0) - (a.comments ?? 0))
    .slice(0, 2);

  type RawCommentItem = {
    html_url: string;
    created_at: string;
    body: string | null;
    user: { login: string; type?: string } | null;
  };

  const [rawCommentsPerAnchor, rawCommentsPerUnmerged] = await Promise.all([
    Promise.all(
      anchorTargets.map((target) =>
        fetchOptional<RawCommentItem[]>(
          `${base}/issues/${target.number}/comments?per_page=8`,
          [],
          limitations,
          `Discussion comments (#${target.number})`,
          fetchOpts
        )
      )
    ),
    Promise.all(
      unmergedTargets.map((pr) =>
        fetchOptional<RawCommentItem[]>(
          `${base}/issues/${pr.number}/comments?per_page=10`,
          [],
          limitations,
          `Closing comments (PR #${pr.number})`,
          fetchOpts
        )
      )
    ),
  ]);

  const AUTOMATED_COMMENTER_REGEX =
    /(\[bot\]$|^(ghost|claassistant|codecov|coveralls|danger|bors|mergify|stale|vercel|netlify|sentry-io|k8s-ci-robot|facebook-github-bot|dependabot|renovate)$|-bot$)/i;
  const AUTOMATED_BODY_REGEX =
    /(data-danger-table|cla-assistant\.io|codecov\.io|coveralls\.io|^<table\b|^\[!\[)/i;

  const anchorDiscussions: RepoDiscussionExcerpt[] = [];
  rawCommentsPerAnchor.forEach((commentList, idx) => {
    const target = anchorTargets[idx];
    if (!target || !Array.isArray(commentList)) return;
    for (const c of commentList) {
      const login = c.user?.login ?? '';
      if (!login || c.user?.type === 'Bot' || AUTOMATED_COMMENTER_REGEX.test(login)) continue;
      const body = (c.body ?? '').trim();
      if (body.length < 40 || AUTOMATED_BODY_REGEX.test(body)) continue;
      anchorDiscussions.push({
        parentType: target.type,
        parentNumber: target.number,
        parentTitle: target.title,
        parentUrl: target.url,
        commentUrl: c.html_url,
        author: login,
        date: (c.created_at ?? '').slice(0, 10),
        body: body.slice(0, 500),
      });
      if (anchorDiscussions.length >= 4) break;
    }
  });

  // Pick the latest substantive human comment (closest to closure) for each unmerged PR
  const closedUnmergedComments: RepoDiscussionExcerpt[] = [];
  rawCommentsPerUnmerged.forEach((commentList, idx) => {
    const pr = unmergedTargets[idx];
    if (!pr || !Array.isArray(commentList)) return;
    const humanComments = commentList.filter((c) => {
      const login = c.user?.login ?? '';
      const body = (c.body ?? '').trim();
      return (
        Boolean(login) &&
        c.user?.type !== 'Bot' &&
        !AUTOMATED_COMMENTER_REGEX.test(login) &&
        body.length >= 30 &&
        !AUTOMATED_BODY_REGEX.test(body)
      );
    });
    const closing = humanComments[humanComments.length - 1];
    if (closing && closing.user?.login) {
      closedUnmergedComments.push({
        parentType: 'pull_request',
        parentNumber: pr.number,
        parentTitle: pr.title,
        parentUrl: pr.html_url,
        commentUrl: closing.html_url,
        author: closing.user.login,
        date: (closing.created_at ?? '').slice(0, 10),
        body: (closing.body ?? '').trim().slice(0, 500),
      });
    }
  });

  // Universal Stack & Source Inspector (pom.xml/build.gradle, Docker, recursive tree, key source files)
  let stackInspection: RepositoryStackInspection | null = null;
  let resolvedArchitectureDoc: RepoDocExcerpt | null = architectureDoc;
  const architectureDocs: RepoDocExcerpt[] = [];
  try {
    const [dockerfileRawObj, composeRawObj, recursiveTreeObj] = await Promise.all([
      dockerfileEntry
        ? fetchOptional<{ content?: string; encoding?: string } | null>(
            `${base}/contents/${encodeURIComponent(dockerfileEntry.path)}`,
            null,
            limitations,
            'Dockerfile',
            fetchOpts
          )
        : Promise.resolve(null),
      composeEntry
        ? fetchOptional<{ content?: string; encoding?: string } | null>(
            `${base}/contents/${encodeURIComponent(composeEntry.path)}`,
            null,
            limitations,
            `Compose (${composeEntry.name})`,
            fetchOpts
          )
        : Promise.resolve(null),
      fetchOptional<{ tree?: Array<{ path?: string; type?: string }> } | null>(
        `${base}/git/trees/${encodeURIComponent(defaultBranch)}?recursive=1`,
        null,
        limitations,
        'Repository tree',
        fetchOpts
      ),
    ]);

    const treePaths = Array.isArray(recursiveTreeObj?.tree)
      ? recursiveTreeObj.tree
          .filter((item) => item.type === 'blob' && typeof item.path === 'string')
          .map((item) => item.path as string)
      : topLevelEntries.map((e) => e.path);

    const dockerfileRaw = decodeBase64Content(dockerfileRawObj);
    const composeRaw = decodeBase64Content(composeRawObj);
    const manifestDecoded = decodeBase64Content(manifestRaw);
    const pomInfo =
      manifestEntry?.name.toLowerCase() === 'pom.xml' && manifestDecoded
        ? parsePomXml(manifestDecoded)
        : null;
    const gradleJavaVersion =
      (manifestEntry?.name.toLowerCase() === 'build.gradle' ||
        manifestEntry?.name.toLowerCase() === 'build.gradle.kts') &&
      manifestDecoded
        ? parseBuildGradle(manifestDecoded).javaVersion
        : undefined;

    // Universal Entrypoint-First Adaptive Source, Architecture Doc & Paired Test Ingestion (100% RAM-only).
    // Stage A: Discover real entrypoints (from package.json/wrangler/conventions) + architecture docs.
    // Stage B: Follow relative imports adaptively from entrypoints & orchestrators (no fixed hop cap).
    // Stage C: Fetch paired test files for the discovered core modules to extract verified invariants.
    const sourceSnippets: Record<string, string> = {};
    if (treePaths.length > 0) {
      const treeSet = new Set(treePaths);

      // 1) Dynamic architecture/design docs (prioritize real architecture docs over CONTRIBUTING.md)
      const archDocCandidates = treePaths
        .filter((p) => {
          const lower = p.toLowerCase();
          if (!lower.endsWith('.md')) return false;
          if (/contributing\.md$|code_of_conduct\.md$|license\.md$|changelog\.md$/i.test(lower)) return false;
          return (
            /(^|\/)(architecture|design|overview|system|engine|pipeline|spec)[^/]*\.md$/i.test(lower) ||
            /(^|\/)docs\/(architecture|design)\/[^/]+\.md$/i.test(lower)
          );
        })
        .sort((a, b) => {
          const rank = (p: string) =>
            /(^|\/)architecture\.md$/i.test(p) ? 0 : /(^|\/)docs\/architecture\//i.test(p) ? 1 : 2;
          return rank(a) - rank(b) || a.length - b.length;
        })
        .slice(0, 3);

      // Optional Cloudflare wrangler config (to discover Worker entrypoint dynamically)
      const wranglerPath = treePaths.find((p) => /^wrangler\.(toml|jsonc|json)$/i.test(p));

      const SOURCE_EXT_REGEX = /\.(ts|tsx|js|jsx|mjs|py|go|rs|java|kt|rb|cs)$/i;
      const SKIP_PATH_REGEX =
        /(^|\/)(node_modules|dist|build|coverage|\.git|\.github|vendor|target|__pycache__|migrations|fixtures|mocks|examples?|samples?)\//i;
      const TEST_FILE_REGEX = /\.(test|spec)\.[a-z]+$|Tests?\.java$|_test\.(go|py|rs)$|(^|\/)test_[^/]+\.py$/i;

      const eligibleSources = treePaths.filter(
        (p) => SOURCE_EXT_REGEX.test(p) && !SKIP_PATH_REGEX.test(p) && !TEST_FILE_REGEX.test(p)
      );
      const eligibleTests = treePaths.filter(
        (p) => SOURCE_EXT_REGEX.test(p) && !SKIP_PATH_REGEX.test(p) && TEST_FILE_REGEX.test(p)
      );

      // Helper to resolve relative JS/TS/Python imports against treeSet
      const extractRelativeImports = (fromFile: string, text: string): string[] => {
        const found: string[] = [];
        const fromParts = fromFile.split('/').slice(0, -1);
        const rx = /(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?['"](\.[^'"]+)['"]|require\(\s*['"](\.[^'"]+)['"]\s*\)/g;
        for (const m of text.matchAll(rx)) {
          const spec = m[1] ?? m[2];
          if (!spec) continue;
          const parts = [...fromParts];
          for (const seg of spec.split('/')) {
            if (seg === '.' || seg === '') continue;
            if (seg === '..') parts.pop();
            else parts.push(seg);
          }
          const basePath = parts.join('/').replace(/\.(js|mjs|cjs)$/i, '');
          const candidates = [
            basePath,
            `${basePath}.ts`,
            `${basePath}.tsx`,
            `${basePath}.js`,
            `${basePath}.jsx`,
            `${basePath}/index.ts`,
            `${basePath}/index.tsx`,
            `${basePath}/index.js`,
          ];
          const resolved = candidates.find((c) => treeSet.has(c) && !TEST_FILE_REGEX.test(c));
          if (resolved && !found.includes(resolved)) found.push(resolved);
        }
        return found;
      };

      const fetchFileText = (filePath: string, maxChars: number) =>
        fetchOptional<{ content?: string; encoding?: string } | null>(
          `${base}/contents/${filePath.split('/').map(encodeURIComponent).join('/')}`,
          null,
          limitations,
          `Source (${filePath})`,
          fetchOpts
        ).then((raw) => ({ filePath, text: decodeBase64Content(raw, maxChars) }));

      // Stage A: Discover real entrypoints from manifest/wrangler + standard conventions
      const entrypointSet = new Set<string>();
      if (manifestDecoded && manifestEntry?.name.toLowerCase() === 'package.json') {
        try {
          const pkg = JSON.parse(manifestDecoded) as {
            main?: string;
            module?: string;
            scripts?: Record<string, string>;
          };
          for (const field of [pkg.main, pkg.module]) {
            if (typeof field === 'string') {
              const norm = field.replace(/^\.\//, '');
              if (treeSet.has(norm)) entrypointSet.add(norm);
            }
          }
          for (const [scriptName, cmd] of Object.entries(pkg.scripts ?? {})) {
            // Prioritize runtime dev/start/server scripts over auxiliary scripts/ CLI tools
            if (!/^(dev|start|serve|dev:server|dev:api|preview|worker)/i.test(scriptName)) continue;
            for (const m of cmd.matchAll(/\b([a-zA-Z0-9_/-]+\.(?:ts|tsx|js|mjs))\b/g)) {
              const cand = m[1].replace(/^\.\//, '');
              if (treeSet.has(cand) && !TEST_FILE_REGEX.test(cand) && !/^scripts\//i.test(cand)) {
                entrypointSet.add(cand);
              }
            }
          }
        } catch {
          // ignore malformed package.json
        }
      }

      const [wranglerFetched, fetchedArchDocs] = await Promise.all([
        wranglerPath ? fetchFileText(wranglerPath, 6000) : Promise.resolve(null),
        Promise.all(
          archDocCandidates.map((filePath) =>
            fetchOptional<{ content?: string; encoding?: string } | null>(
              `${base}/contents/${filePath.split('/').map(encodeURIComponent).join('/')}`,
              null,
              limitations,
              `Architecture doc (${filePath})`,
              fetchOpts
            ).then((raw) => ({ filePath, text: decodeBase64Content(raw, 8000) }))
          )
        ),
      ]);

      if (wranglerFetched?.text) {
        const mainMatch = wranglerFetched.text.match(/["']?main["']?\s*[:=]\s*["']([^"']+)["']/);
        if (mainMatch) {
          const norm = mainMatch[1].replace(/^\.\//, '');
          if (treeSet.has(norm)) entrypointSet.add(norm);
        }
      }

      // Add conventional runtime entrypoints (depth <= 2)
      for (const p of eligibleSources) {
        const depth = p.split('/').length;
        const baseName = (p.split('/').pop() ?? '').toLowerCase();
        if (
          depth <= 2 &&
          /^(index|main|server|worker|app|cli|lib)\.(ts|tsx|js|py|go|rs)$/i.test(baseName)
        ) {
          entrypointSet.add(p);
        }
      }

      const initialEntrypoints = Array.from(entrypointSet).slice(0, 4);
      const entryFetches = await Promise.all(
        initialEntrypoints.map((p) => fetchFileText(p, 45_000))
      );
      for (const item of entryFetches) {
        if (item.text) sourceSnippets[item.filePath] = item.text;
      }

      // Stage B: Adaptive import-graph expansion from entrypoints & orchestrators (up to 18 total source files)
      const MAX_SOURCE_FILES = 18;
      const scoreImportedFile = (p: string): number => {
        const baseName = (p.split('/').pop() ?? '').toLowerCase();
        if (/(generator|engine|orchestrat|pipeline|planner|composer|gate|client|router|handler|controller|service|application|routes|worker|index|mcp|search|eval|auth|session|guard|writer|indexer)/i.test(baseName)) {
          return 0;
        }
        if (/(types|schema|model|store|cache|config|archive|graph)/i.test(baseName)) return 1;
        return 2;
      };

      // Wave 1: Direct imports from entrypoints
      const wave1Queue: string[] = [];
      for (const ep of initialEntrypoints) {
        const text = sourceSnippets[ep];
        if (!text) continue;
        for (const imp of extractRelativeImports(ep, text)) {
          if (!sourceSnippets[imp] && !wave1Queue.includes(imp)) wave1Queue.push(imp);
        }
      }
      wave1Queue.sort((a, b) => scoreImportedFile(a) - scoreImportedFile(b) || a.length - b.length);
      const wave1Pick = wave1Queue.slice(0, Math.min(10, MAX_SOURCE_FILES - Object.keys(sourceSnippets).length));
      const wave1Fetches = await Promise.all(wave1Pick.map((p) => fetchFileText(p, 24_000)));
      for (const item of wave1Fetches) {
        if (item.text) sourceSnippets[item.filePath] = item.text;
      }

      // Wave 2: Follow imports from Wave 1 orchestrators (e.g. bookGenerator -> discoveryEngine, planningEngine, bookComposer, qualityGate)
      const wave2Queue: string[] = [];
      for (const p of wave1Pick) {
        const text = sourceSnippets[p];
        if (!text) continue;
        for (const imp of extractRelativeImports(p, text)) {
          if (!sourceSnippets[imp] && !wave2Queue.includes(imp)) wave2Queue.push(imp);
        }
      }
      wave2Queue.sort((a, b) => scoreImportedFile(a) - scoreImportedFile(b) || a.length - b.length);
      const remainingSlots = MAX_SOURCE_FILES - Object.keys(sourceSnippets).length;
      const wave2Pick = wave2Queue.slice(0, Math.max(0, remainingSlots));

      // Fill any leftover slots (e.g. non-TS/JS repos) with top-scored eligible sources
      const extraSlots = remainingSlots - wave2Pick.length;
      const fallbackPick =
        extraSlots > 0
          ? eligibleSources
              .filter((p) => !sourceSnippets[p] && !wave2Pick.includes(p))
              .sort((a, b) => scoreImportedFile(a) - scoreImportedFile(b) || a.length - b.length)
              .slice(0, extraSlots)
          : [];

      // Stage C: Paired test files for the discovered core modules (to extract verified invariants & rules)
      const coreModuleBases = Object.keys(sourceSnippets)
        .concat(wave2Pick)
        .map((p) => (p.split('/').pop() ?? '').replace(/\.[a-z]+$/i, '').toLowerCase())
        .filter((b) => b.length >= 3);
      const pairedTests = eligibleTests
        .filter((tp) => {
          const lower = tp.toLowerCase();
          return (
            coreModuleBases.some(
              (b) =>
                lower.includes(`${b}.test.`) ||
                lower.includes(`${b}.spec.`) ||
                lower.includes(`${b}_test.`) ||
                lower.includes(`test_${b}.`) ||
                lower.includes(`${b}test.java`) ||
                lower.includes(`${b}tests.java`)
            ) ||
            /(privacy|auth|security|eval|quality|guard|search|sync|controller|service)/i.test(lower)
          );
        })
        .slice(0, 6);

      const [wave2AndFallbackFetches, testFetches] = await Promise.all([
        Promise.all([...wave2Pick, ...fallbackPick].map((p) => fetchFileText(p, 22_000))),
        Promise.all(pairedTests.map((p) => fetchFileText(p, 12_000))),
      ]);
      for (const item of [...wave2AndFallbackFetches, ...testFetches]) {
        if (item.text) sourceSnippets[item.filePath] = item.text;
      }

      for (const doc of fetchedArchDocs) {
        if (doc.text) {
          architectureDocs.push({
            path: doc.filePath,
            url: blobUrl(doc.filePath),
            excerpt: doc.text,
          });
        }
      }
    }

    // Upgrade architectureDoc if root only found CONTRIBUTING.md (or nothing) and docs/ARCHITECTURE.md exists!
    if (
      architectureDocs.length > 0 &&
      (!resolvedArchitectureDoc || /contributing\.md$/i.test(resolvedArchitectureDoc.path))
    ) {
      resolvedArchitectureDoc = architectureDocs[0];
    }

    stackInspection = buildStackInspection({
      treePaths,
      readme: readmeExcerpt,
      manifestDependencies: manifestSummary?.dependencies ?? [],
      pomInfo,
      gradleJavaVersion,
      dockerfileRaw,
      composeRaw,
      sourceSnippets,
    });
  } catch {
    stackInspection = null;
  }

  // Capture git blob SHAs of key root files directly from already-fetched GitHub Contents API responses (0 extra requests).
  const KEY_FILE_NAMES = new Set([
    'readme.md',
    'readme',
    'package.json',
    'pom.xml',
    'build.gradle',
    'build.gradle.kts',
    'dockerfile',
    'docker-compose.yml',
    'docker-compose.yaml',
    'gemfile',
    'cargo.toml',
    'go.mod',
    'pyproject.toml',
    'cmakelists.txt',
    'architecture.md',
    'contributing.md',
    'design.md',
    'changelog.md',
    'history.md',
    'releases.md',
  ]);
  const keyFileBlobShas: Record<string, string> = {};
  if (Array.isArray(rootContents)) {
    for (const entry of rootContents as Array<RawGitHubContentEntry & { sha?: string }>) {
      if (entry.type === 'file' && entry.sha && KEY_FILE_NAMES.has(entry.name.toLowerCase())) {
        keyFileBlobShas[entry.path] = entry.sha;
      }
    }
  }
  const recordRawSha = (filePath: string | undefined, raw: { sha?: string } | null | undefined) => {
    if (filePath && raw?.sha && !keyFileBlobShas[filePath]) {
      keyFileBlobShas[filePath] = raw.sha;
    }
  };
  recordRawSha(
    (readmeRaw as { path?: string; sha?: string } | null)?.path ?? 'README.md',
    readmeRaw as { sha?: string } | null
  );
  recordRawSha(manifestEntry?.path, manifestRaw as { sha?: string } | null);
  recordRawSha(archEntry?.path, archRaw as { sha?: string } | null);
  recordRawSha(changelogEntry?.path, changelogRaw as { sha?: string } | null);

  return {
    repo: repoData,
    readmeExcerpt,
    topLevelEntries,
    docsEntries,
    proposalEntries,
    manifestSummary,
    architectureDoc: resolvedArchitectureDoc,
    architectureDocs,
    changelogDoc,
    anchorDiscussions,
    closedUnmergedComments,
    latestEvidenceDate,
    languages,
    pulls: mergedPulls,
    issues,
    commits,
    historicalCommits,
    renameCommits,
    deletionCommits,
    migrationEvidence,
    incidentEvidence,
    gitArchive,
    keyFileBlobShas,
    authorEdition,
    readme: readmeExcerpt,
    stackInspection,
    releases,
    contributors,
    limitations,
  };
}
