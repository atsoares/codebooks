import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const SAFE_SLUG_REGEX = /^[A-Za-z0-9._-]+$/;
const SAFE_SHA_REGEX = /^[0-9a-f]{7,40}$/i;

const BOT_AUTHOR_REGEX =
  /(\[bot\]$|dependabot|renovate|github-actions|sentry-bot|bors|mergify|semantic-release|release-please)/i;

const TRACKED_CODE_EXTENSIONS = new Set([
  'ts',
  'tsx',
  'js',
  'jsx',
  'mjs',
  'cjs',
  'py',
  'rs',
  'go',
  'rb',
  'java',
  'kt',
  'c',
  'cc',
  'cpp',
  'h',
  'hpp',
  'cs',
  'php',
  'swift',
  'scala',
  'ex',
  'exs',
  'vue',
  'svelte',
  'css',
  'scss',
  'html',
  'erb',
  'sql',
]);

export interface GitLanguageSnapshot {
  sha: string;
  date: string; // YYYY-MM-DD
  quarter: string; // e.g. 2021-Q3
  totalFiles: number;
  extensionCounts: Record<string, number>;
  topDirectories: Array<{ dir: string; files: number }>;
}

export interface GitLanguageShift {
  fromExt: string;
  toExt: string;
  startQuarter: string;
  endQuarter: string;
  startFromCount: number;
  startToCount: number;
  endFromCount: number;
  endToCount: number;
  startToSharePct: number;
  endToSharePct: number;
  summary: string;
}

export interface GitAuthorSubsystemProfile {
  author: string;
  totalCommits: number;
  topSubsystems: Array<{ subsystem: string; touches: number }>;
}

export interface GitStructuralEvent {
  sha: string;
  shortSha: string;
  date: string;
  author: string;
  subject: string;
  url: string;
  filesChanged: number;
  addedCount: number;
  deletedCount: number;
  renamedCount: number;
  topSubsystems: string[];
  samplePaths: string[];
}

export interface GitArchiveAnalysis {
  repoFullName: string;
  headSha: string;
  totalCommits: number;
  firstCommitDate: string;
  latestCommitDate: string;
  sampledCommitsForDiffs: number;
  ephemeral: boolean;
  /** Number of new commits in `previousHeadSha..HEAD` when refreshing an existing Living Book (Etapa 2C). */
  newCommitsSincePrevious?: number;
  languageSnapshots: GitLanguageSnapshot[];
  languageShifts: GitLanguageShift[];
  authorSubsystems: GitAuthorSubsystemProfile[];
  magnitudeCheckpoints: GitStructuralEvent[];
  structuralRenames: GitStructuralEvent[];
  structuralDeletions: GitStructuralEvent[];
}

export interface GitCommandRunner {
  (args: string[], options?: { cwd?: string; timeoutMs?: number; maxBuffer?: number }): Promise<{
    stdout: string;
    stderr: string;
  }>;
}

export interface GitArchiveOptions {
  authToken?: string;
  isPrivate?: boolean;
  /** Optional previous HEAD SHA to compute exact incremental commit delta (`previousHeadSha..HEAD`). */
  previousHeadSha?: string;
  cacheRoot?: string;
  maxDiffCommits?: number;
  snapshotCount?: number;
  timeoutMs?: number;
  runGit?: GitCommandRunner;
}

export function validateGitSha(sha: string | undefined): sha is string {
  return Boolean(sha && SAFE_SHA_REGEX.test(sha.trim()));
}

export function validateRepoSegment(segment: string): boolean {
  return (
    segment.length > 0 &&
    segment.length <= 100 &&
    SAFE_SLUG_REGEX.test(segment) &&
    segment !== '.' &&
    segment !== '..' &&
    !segment.startsWith('-')
  );
}

export function toQuarter(isoDate: string): string {
  const year = isoDate.slice(0, 4);
  const month = Number(isoDate.slice(5, 7));
  if (!Number.isFinite(month) || month < 1 || month > 12) return `${year}-Q1`;
  const q = Math.floor((month - 1) / 3) + 1;
  return `${year}-Q${q}`;
}

export function extractSubsystemFromPath(filePath: string): string {
  const clean = filePath.replace(/\\/g, '/').replace(/^\/+/, '');
  const parts = clean.split('/').filter(Boolean);
  if (parts.length <= 1) return '(root)';
  const first = parts[0];
  // For monorepos (src/foo, packages/bar, apps/baz, crates/qux), surface 2nd level when present
  if (
    parts.length >= 3 &&
    /^(src|packages|apps|crates|libs|modules|services|static|app)$/i.test(first)
  ) {
    return `${first}/${parts[1]}`;
  }
  return first;
}

function getFileExtension(filePath: string): string | null {
  const base = filePath.split('/').pop() ?? '';
  const dotIdx = base.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx === base.length - 1) return null;
  const ext = base.slice(dotIdx + 1).toLowerCase();
  return TRACKED_CODE_EXTENSIONS.has(ext) ? ext : null;
}

export interface ParsedTimelineCommit {
  sha: string;
  date: string;
  author: string;
  subject: string;
}

/**
 * Pure parser for Pass A (`git log --no-merges --format=%H%x1f%aI%x1f%aN%x1f%s`).
 */
export function parseCommitTimelineOutput(stdout: string): ParsedTimelineCommit[] {
  const commits: ParsedTimelineCommit[] = [];
  for (const rawLine of stdout.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    const [sha, isoDate, author, ...subjectParts] = line.split('\x1f');
    if (!sha || !isoDate) continue;
    commits.push({
      sha: sha.trim(),
      date: isoDate.trim().slice(0, 10),
      author: (author ?? 'unknown').trim(),
      subject: subjectParts.join('\x1f').trim(),
    });
  }
  return commits;
}

/**
 * Pure parser for `git ls-tree -r --name-only <sha>` output.
 */
export function parseTreeSnapshotOutput(
  sha: string,
  date: string,
  stdout: string
): GitLanguageSnapshot {
  const extCounts: Record<string, number> = {};
  const dirCounts = new Map<string, number>();
  let totalFiles = 0;

  for (const rawLine of stdout.split('\n')) {
    const filePath = rawLine.trim();
    if (!filePath) continue;
    totalFiles += 1;
    const ext = getFileExtension(filePath);
    if (ext) {
      extCounts[ext] = (extCounts[ext] ?? 0) + 1;
    }
    const sub = extractSubsystemFromPath(filePath);
    if (sub !== '(root)') {
      dirCounts.set(sub, (dirCounts.get(sub) ?? 0) + 1);
    }
  }

  const topDirectories = [...dirCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([dir, files]) => ({ dir, files }));

  return {
    sha,
    date,
    quarter: toQuarter(date),
    totalFiles,
    extensionCounts: extCounts,
    topDirectories,
  };
}

const KNOWN_MIGRATION_PAIRS: Array<{
  from: string[];
  to: string[];
  fromLabel: string;
  toLabel: string;
}> = [
  { from: ['js', 'jsx'], to: ['ts', 'tsx'], fromLabel: 'JavaScript (.js/.jsx)', toLabel: 'TypeScript (.ts/.tsx)' },
  { from: ['py'], to: ['rs'], fromLabel: 'Python (.py)', toLabel: 'Rust (.rs)' },
  { from: ['js', 'jsx'], to: ['rs'], fromLabel: 'JavaScript (.js)', toLabel: 'Rust (.rs)' },
  { from: ['go'], to: ['rs'], fromLabel: 'Go (.go)', toLabel: 'Rust (.rs)' },
  { from: ['java'], to: ['kt'], fromLabel: 'Java (.java)', toLabel: 'Kotlin (.kt)' },
  { from: ['c'], to: ['cpp', 'cc'], fromLabel: 'C (.c)', toLabel: 'C++ (.cpp)' },
  { from: ['scss'], to: ['css'], fromLabel: 'SCSS (.scss)', toLabel: 'Vanilla CSS (.css)' },
];

function sumExtensions(counts: Record<string, number>, exts: string[]): number {
  return exts.reduce((acc, ext) => acc + (counts[ext] ?? 0), 0);
}

/**
 * Detects quantitative language/extension shifts across chronological tree snapshots (T08).
 */
export function detectLanguageShifts(snapshots: GitLanguageSnapshot[]): GitLanguageShift[] {
  if (snapshots.length < 2) return [];
  const ordered = [...snapshots].sort((a, b) => a.date.localeCompare(b.date));
  const first = ordered[0];
  const last = ordered[ordered.length - 1];
  const shifts: GitLanguageShift[] = [];

  for (const pair of KNOWN_MIGRATION_PAIRS) {
    const startFrom = sumExtensions(first.extensionCounts, pair.from);
    const startTo = sumExtensions(first.extensionCounts, pair.to);
    const endFrom = sumExtensions(last.extensionCounts, pair.from);
    const endTo = sumExtensions(last.extensionCounts, pair.to);

    const startTotal = startFrom + startTo;
    const endTotal = endFrom + endTo;
    if (startTotal < 5 || endTotal < 10) continue;

    const startToPct = Math.round((startTo / startTotal) * 1000) / 10;
    const endToPct = Math.round((endTo / endTotal) * 1000) / 10;
    const deltaPct = endToPct - startToPct;

    // Require a meaningful directional shift (>= 15 percentage points and >= 10 new target files)
    if (deltaPct >= 15 && endTo - startTo >= 10) {
      shifts.push({
        fromExt: pair.fromLabel,
        toExt: pair.toLabel,
        startQuarter: first.quarter,
        endQuarter: last.quarter,
        startFromCount: startFrom,
        startToCount: startTo,
        endFromCount: endFrom,
        endToCount: endTo,
        startToSharePct: startToPct,
        endToSharePct: endToPct,
        summary: `${pair.fromLabel} → ${pair.toLabel}: ${first.quarter} (${startTo}/${startTotal} files, ${startToPct}%) → ${last.quarter} (${endTo}/${endTotal} files, ${endToPct}%).`,
      });
    }
  }

  return shifts.sort((a, b) => (b.endToSharePct - b.startToSharePct) - (a.endToSharePct - a.startToSharePct));
}

export interface ParsedDiffAnalysis {
  sampledCommits: number;
  authorSubsystems: GitAuthorSubsystemProfile[];
  magnitudeCheckpoints: GitStructuralEvent[];
  structuralRenames: GitStructuralEvent[];
  structuralDeletions: GitStructuralEvent[];
}

/**
 * Pure parser for Pass B (`git log --no-merges -n N --name-status --format=COMMIT%x1f%H%x1f%aI%x1f%aN%x1f%s`).
 * Extracts:
 * - Author × Subsystem specialization matrix (T05)
 * - Magnitude-ranked era checkpoints (T01)
 * - Structural renames (T02) & bulk deletions (T03)
 */
export function parseNameStatusLogOutput(
  stdout: string,
  repoHtmlUrl: string
): ParsedDiffAnalysis {
  const events: GitStructuralEvent[] = [];
  const authorMap = new Map<string, { commits: number; subsystems: Map<string, number> }>();

  let current: {
    sha: string;
    date: string;
    author: string;
    subject: string;
    added: number;
    deleted: number;
    renamed: number;
    subsystems: Map<string, number>;
    samplePaths: string[];
  } | null = null;

  const flushCurrent = () => {
    if (!current) return;
    const filesChanged = [...current.subsystems.values()].reduce((a, b) => a + b, 0);
    if (filesChanged === 0) {
      current = null;
      return;
    }

    const topSubsystems = [...current.subsystems.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([sub]) => sub);

    if (!BOT_AUTHOR_REGEX.test(current.author)) {
      const authorKey = current.author.trim();
      let entry = authorMap.get(authorKey);
      if (!entry) {
        entry = { commits: 0, subsystems: new Map<string, number>() };
        authorMap.set(authorKey, entry);
      }
      entry.commits += 1;
      for (const [sub, count] of current.subsystems.entries()) {
        if (sub === '(root)') continue;
        entry.subsystems.set(sub, (entry.subsystems.get(sub) ?? 0) + count);
      }
    }

    events.push({
      sha: current.sha,
      shortSha: current.sha.slice(0, 7),
      date: current.date,
      author: current.author,
      subject: current.subject,
      url: `${repoHtmlUrl}/commit/${current.sha}`,
      filesChanged,
      addedCount: current.added,
      deletedCount: current.deleted,
      renamedCount: current.renamed,
      topSubsystems,
      samplePaths: current.samplePaths.slice(0, 5),
    });
    current = null;
  };

  for (const rawLine of stdout.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith('COMMIT\x1f')) {
      flushCurrent();
      const [, sha, isoDate, author, ...subjectParts] = line.split('\x1f');
      if (!sha || !isoDate) continue;
      current = {
        sha: sha.trim(),
        date: isoDate.trim().slice(0, 10),
        author: (author ?? 'unknown').trim(),
        subject: subjectParts.join('\x1f').trim(),
        added: 0,
        deleted: 0,
        renamed: 0,
        subsystems: new Map<string, number>(),
        samplePaths: [],
      };
      continue;
    }

    if (!current) continue;
    const parts = line.split('\t');
    if (parts.length < 2) continue;
    const status = parts[0];
    const primaryPath = status.startsWith('R') && parts[2] ? parts[2] : parts[1];
    if (!primaryPath) continue;

    if (status.startsWith('A')) current.added += 1;
    else if (status.startsWith('D')) current.deleted += 1;
    else if (status.startsWith('R')) current.renamed += 1;

    const sub = extractSubsystemFromPath(primaryPath);
    current.subsystems.set(sub, (current.subsystems.get(sub) ?? 0) + 1);
    if (current.samplePaths.length < 5) {
      current.samplePaths.push(
        status.startsWith('R') && parts[2] ? `${parts[1]} → ${parts[2]}` : primaryPath
      );
    }
  }
  flushCurrent();

  // Author × Subsystem specialization matrix (T05)
  const authorSubsystems: GitAuthorSubsystemProfile[] = [...authorMap.entries()]
    .filter(([, data]) => data.commits >= 2 && data.subsystems.size > 0)
    .map(([author, data]) => ({
      author,
      totalCommits: data.commits,
      topSubsystems: [...data.subsystems.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([subsystem, touches]) => ({ subsystem, touches })),
    }))
    .sort((a, b) => b.totalCommits - a.totalCommits)
    .slice(0, 15);

  const nonBotEvents = events.filter((e) => !BOT_AUTHOR_REGEX.test(e.author));

  // Magnitude checkpoints: highest structural impact commits (excluding pure lockfile/formatting bumps)
  const NOISE_SUBJECT_REGEX = /\b(lockfile|package-lock|yarn\.lock|pnpm-lock|cargo\.lock|prettier|eslint --fix|format|bump|dependabot|renovate|merge branch|merge pull request)\b/i;
  const magnitudeCheckpoints = nonBotEvents
    .filter((e) => e.filesChanged >= 5 && !NOISE_SUBJECT_REGEX.test(e.subject))
    .sort((a, b) => b.filesChanged - a.filesChanged)
    .slice(0, 12)
    .sort((a, b) => a.date.localeCompare(b.date));

  // Structural renames: commits with >= 3 renamed files or rename-dominant diffs
  const structuralRenames = nonBotEvents
    .filter((e) => e.renamedCount >= 3 && !NOISE_SUBJECT_REGEX.test(e.subject))
    .sort((a, b) => b.renamedCount - a.renamedCount)
    .slice(0, 10)
    .sort((a, b) => a.date.localeCompare(b.date));

  // Structural deletions: commits that deleted >= 3 files and deleted more than they added
  const structuralDeletions = nonBotEvents
    .filter(
      (e) =>
        e.deletedCount >= 3 &&
        e.deletedCount > e.addedCount &&
        !NOISE_SUBJECT_REGEX.test(e.subject)
    )
    .sort((a, b) => b.deletedCount - a.deletedCount)
    .slice(0, 10)
    .sort((a, b) => a.date.localeCompare(b.date));

  return {
    sampledCommits: events.length,
    authorSubsystems,
    magnitudeCheckpoints,
    structuralRenames,
    structuralDeletions,
  };
}

function selectStratifiedSnapshots(
  commitsDesc: ParsedTimelineCommit[],
  count: number
): ParsedTimelineCommit[] {
  if (commitsDesc.length === 0) return [];
  const asc = [...commitsDesc].reverse();
  if (asc.length <= count) return asc;
  const picked: ParsedTimelineCommit[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < count; i++) {
    const idx = Math.min(asc.length - 1, Math.round((i * (asc.length - 1)) / (count - 1)));
    const item = asc[idx];
    if (item && !seen.has(item.sha)) {
      seen.add(item.sha);
      picked.push(item);
    }
  }
  return picked;
}

const defaultGitRunner: GitCommandRunner = async (args, options = {}) => {
  const { stdout, stderr } = await execFileAsync('git', args, {
    cwd: options.cwd,
    timeout: options.timeoutMs ?? 45_000,
    maxBuffer: options.maxBuffer ?? 32 * 1024 * 1024,
    windowsHide: true,
    env: {
      ...process.env,
      GIT_TERMINAL_PROMPT: '0',
    },
  });
  return { stdout: String(stdout), stderr: String(stderr) };
};

function buildAuthConfigArgs(authToken?: string): string[] {
  if (!authToken || !authToken.trim()) return [];
  const basic = Buffer.from(`x-access-token:${authToken.trim()}`, 'utf8').toString('base64');
  return ['-c', `http.https://github.com/.extraheader=AUTHORIZATION: basic ${basic}`];
}

/**
 * Clones or updates a GitHub repository using `git clone --bare --filter=blob:none`
 * (zero file blobs downloaded) and extracts full-history deterministic evidence:
 * - Quantitative language/extension curves across time (T08)
 * - Real author × subsystem specialization matrix (T05)
 * - Structural rename & deletion archaeology (T02 / T03)
 * - Magnitude-ranked era checkpoints (T01)
 *
 * Privacy invariant (Zero-Storage for Private Repos):
 * - Private repositories ALWAYS use an ephemeral `os.tmpdir()` directory deleted in `finally`
 *   (zero persistent disk storage, zero token in remote URL or logs).
 * - Returns `null` gracefully if `git` is unavailable, times out, or fails.
 */
export async function analyzeGitBloblessArchive(
  owner: string,
  repo: string,
  options: GitArchiveOptions = {}
): Promise<GitArchiveAnalysis | null> {
  if (!validateRepoSegment(owner) || !validateRepoSegment(repo)) {
    return null;
  }

  const runGit = options.runGit ?? defaultGitRunner;
  const isPrivate = Boolean(options.isPrivate);
  const timeoutMs = options.timeoutMs ?? 45_000;
  const maxDiffCommits = options.maxDiffCommits ?? 1200;
  const snapshotCount = options.snapshotCount ?? 6;
  const repoFullName = `${owner}/${repo}`;
  const repoHtmlUrl = `https://github.com/${owner}/${repo}`;
  const cloneUrl = `https://github.com/${owner}/${repo}.git`;
  const authArgs = buildAuthConfigArgs(options.authToken);

  let repoDir = '';
  let ephemeralDirToCleanup: string | null = null;

  try {
    if (isPrivate) {
      ephemeralDirToCleanup = await fs.mkdtemp(path.join(os.tmpdir(), 'storybook-git-'));
      repoDir = path.join(ephemeralDirToCleanup, 'repo.git');
      await runGit(
        [
          ...authArgs,
          'clone',
          '--bare',
          '--filter=blob:none',
          '--no-tags',
          '--single-branch',
          cloneUrl,
          repoDir,
        ],
        { timeoutMs }
      );
    } else {
      const cacheRoot = options.cacheRoot ?? path.resolve(process.cwd(), '.cache', 'git');
      await fs.mkdir(cacheRoot, { recursive: true });
      repoDir = path.join(cacheRoot, `${owner.toLowerCase()}__${repo.toLowerCase()}.git`);
      let exists = false;
      try {
        await fs.access(path.join(repoDir, 'HEAD'));
        exists = true;
      } catch {
        exists = false;
      }

      if (exists) {
        try {
          await runGit(
            [...authArgs, '-C', repoDir, 'fetch', '--filter=blob:none', '--no-tags', 'origin', 'HEAD'],
            { timeoutMs: Math.min(timeoutMs, 25_000) }
          );
        } catch {
          // Use existing local bare cache if network refresh fails
        }
      } else {
        await runGit(
          [
            ...authArgs,
            'clone',
            '--bare',
            '--filter=blob:none',
            '--no-tags',
            '--single-branch',
            cloneUrl,
            repoDir,
          ],
          { timeoutMs }
        );
      }
    }

    // Pass A: Full commit timeline (metadata only — < 1s even on 100k+ commit monorepos)
    const timelineRes = await runGit(
      ['-C', repoDir, 'log', '--no-merges', '--format=%H%x1f%aI%x1f%aN%x1f%s'],
      { timeoutMs: 25_000, maxBuffer: 64 * 1024 * 1024 }
    );
    const timeline = parseCommitTimelineOutput(timelineRes.stdout);
    if (timeline.length === 0) {
      return null;
    }

    const headSha = timeline[0].sha;
    const latestCommitDate = timeline[0].date;
    const firstCommitDate = timeline[timeline.length - 1].date;

    // Etapa 2C: Exact commit delta since previous edition (`previousHeadSha..HEAD`)
    let newCommitsSincePrevious: number | undefined;
    if (validateGitSha(options.previousHeadSha) && options.previousHeadSha !== headSha) {
      try {
        const revCountRes = await runGit(
          ['-C', repoDir, 'rev-list', '--count', `${options.previousHeadSha.trim()}..${headSha}`],
          { timeoutMs: 10_000 }
        );
        const parsedCount = Number(revCountRes.stdout.trim());
        if (Number.isFinite(parsedCount) && parsedCount >= 0) {
          newCommitsSincePrevious = parsedCount;
        }
      } catch {
        // Previous SHA may have been force-pushed or rebased; omit exact delta safely
      }
    } else if (validateGitSha(options.previousHeadSha) && options.previousHeadSha === headSha) {
      newCommitsSincePrevious = 0;
    }

    // Tree snapshots across stratified chronological points (zero blobs fetched)
    const snapshotCommits = selectStratifiedSnapshots(timeline, snapshotCount);
    const languageSnapshots: GitLanguageSnapshot[] = [];
    for (const snap of snapshotCommits) {
      try {
        const treeRes = await runGit(
          ['-C', repoDir, 'ls-tree', '-r', '--name-only', snap.sha],
          { timeoutMs: 15_000, maxBuffer: 32 * 1024 * 1024 }
        );
        languageSnapshots.push(parseTreeSnapshotOutput(snap.sha, snap.date, treeRes.stdout));
      } catch {
        // Skip individual snapshot if tree fetch fails
      }
    }
    const languageShifts = detectLanguageShifts(languageSnapshots);

    // Pass B: Structural diff-tree log (name-status, zero blobs)
    const diffRes = await runGit(
      [
        '-C',
        repoDir,
        'log',
        '--no-merges',
        '-n',
        String(maxDiffCommits),
        '--name-status',
        '--find-renames=60%',
        '--format=COMMIT%x1f%H%x1f%aI%x1f%aN%x1f%s',
      ],
      { timeoutMs: 30_000, maxBuffer: 64 * 1024 * 1024 }
    );
    const diffAnalysis = parseNameStatusLogOutput(diffRes.stdout, repoHtmlUrl);

    return {
      repoFullName,
      headSha,
      totalCommits: timeline.length,
      firstCommitDate,
      latestCommitDate,
      sampledCommitsForDiffs: diffAnalysis.sampledCommits,
      ephemeral: isPrivate,
      newCommitsSincePrevious,
      languageSnapshots,
      languageShifts,
      authorSubsystems: diffAnalysis.authorSubsystems,
      magnitudeCheckpoints: diffAnalysis.magnitudeCheckpoints,
      structuralRenames: diffAnalysis.structuralRenames,
      structuralDeletions: diffAnalysis.structuralDeletions,
    };
  } catch {
    return null;
  } finally {
    if (ephemeralDirToCleanup) {
      await fs.rm(ephemeralDirToCleanup, { recursive: true, force: true }).catch(() => undefined);
    }
  }
}
