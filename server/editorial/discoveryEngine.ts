import type {
  ChapterFormat,
  ContributorDomainProfile,
  DiscoveryCategory,
  DiscoveryEvidenceItem,
  DiscoveryItem,
  DiscoveryStatus,
  EditorialClassificationTier,
  EditorialDiscoveryCatalog,
  EditorialScorecard,
  NarrativeRelation,
  PlacementRecommendation,
  RepositoryUnderstanding,
} from '../../src/types/editorial';
import type { RawGitHubDataset } from '../github/githubClient';
import { classifyRepositoryArchetype } from './repositoryArchetype';

const BOT_OR_TRIVIAL_REGEX =
  /^(chore|ci|build|deps|bump|dependabot|renovate|update readme|typo|merge branch|revert)/i;

function shortDate(iso: string | null | undefined): string | undefined {
  return iso ? iso.slice(0, 10) : undefined;
}

function yearOf(iso: string | null | undefined): string {
  return iso ? iso.slice(0, 4) : 'Present';
}

const HTML_ENTITIES: Record<string, string> = {
  '&middot;': '·',
  '&#183;': '·',
  '&nbsp;': ' ',
  '&#160;': ' ',
  '&amp;': '&',
  '&#38;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#34;': '"',
  '&#39;': "'",
  '&#x27;': "'",
  '&apos;': "'",
  '&mdash;': '—',
  '&#8212;': '—',
  '&ndash;': '–',
  '&#8211;': '–',
  '&hellip;': '…',
  '&copy;': '©',
};

function decodeHtmlEntities(input: string): string {
  return input.replace(/&(?:[a-z]+|#\d+|#x[0-9a-f]+);/gi, (entity) => {
    const key = entity.toLowerCase();
    return HTML_ENTITIES[key] ?? ' ';
  });
}

export function cleanExcerpt(text: string | null | undefined, max = 260): string {
  if (!text) return '';
  const cleaned = decodeHtmlEntities(
    text
      .replace(/\r\n/g, '\n')
      .replace(/<!--[\s\S]*?-->/g, ' ') // strip HTML comments
      .replace(/```[\s\S]*?```/g, ' ') // strip fenced code blocks
      .replace(/^\s*\[[^\]]+\]:\s*\S+.*$/gm, '') // strip reference-style link definitions
      // Strip linked images/badges FIRST before standalone images so [![](img)](url) never leaves [](url)
      .replace(/\[\s*!\[[^\]]*\]\([^)]*\)\s*\]\([^)]*\)/g, '')
      .replace(/\[\s*!\[[^\]]*\]\([^)]*\)\s*\]\[[^\]]*\]/g, '')
      .replace(/\[\s*!\[[^\]]*\]\[[^\]]*\]\s*\]\([^)]*\)/g, '')
      .replace(/\[\s*!\[[^\]]*\]\[[^\]]*\]\s*\]\[[^\]]*\]/g, '')
      // Strip standalone images
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/!\[[^\]]*\]\[[^\]]*\]/g, '')
      // Strip empty links
      .replace(/\[\s*\]\([^)]*\)/g, '')
      .replace(/\[\s*\]\[[^\]]*\]/g, '')
      // Convert standard Markdown links [label](url) or [label][ref] to plain label text
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/\[([^\]]+)\]\[[^\]]*\]/g, '$1')
      // Strip HTML tags
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/^\s{0,3}(?:#{1,6}|>+)\s*/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/[`~]/g, '')
    .replace(/(^|\s)[*#>]+(?=\s|$)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= max) return cleaned;

  // Prefer snapping to a complete sentence boundary (. ! ?) within [55%, 100%] of max
  const slice = cleaned.slice(0, max);
  const lastSentenceEnd = Math.max(
    slice.lastIndexOf('. '),
    slice.lastIndexOf('! '),
    slice.lastIndexOf('? ')
  );
  if (lastSentenceEnd >= Math.floor(max * 0.55)) {
    return slice.slice(0, lastSentenceEnd + 1).trim();
  }

  // Otherwise snap cleanly to the last full word boundary (never chop mid-word)
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace >= Math.floor(max * 0.6) ? slice.slice(0, lastSpace) : slice.slice(0, max - 1);
  return `${cut.replace(/[,;:\-–—]+$/, '').trim()}…`;
}

export function extractReadmePurpose(
  readme: string | null,
  fallbackDescription: string | null
): string {
  if (readme) {
    const blocks = readme
      .replace(/\r\n/g, '\n')
      .replace(/<!--[\s\S]*?-->/g, '\n')
      .replace(/```[\s\S]*?```/g, '\n')
      .split(/\n\s*\n/);

    for (const rawBlock of blocks) {
      const trimmed = rawBlock.trim();
      if (!trimmed) continue;
      // Skip single-line headings / badge header rows
      if (/^#{1,6}\s/.test(trimmed) && !trimmed.includes('\n')) continue;
      const cleaned = cleanExcerpt(trimmed, 340);
      if (cleaned.length <= 55) continue;
      if (/^https?:\/\//i.test(cleaned)) continue;
      // Skip navigation/badge separator lines (e.g. "React · Docs · License · ...")
      const separatorCount = (cleaned.match(/[·|•]/g) ?? []).length;
      if (separatorCount >= 3) continue;
      return cleaned;
    }
  }
  return (
    cleanExcerpt(fallbackDescription, 340) ||
    'No formal project mission statement was found in the repository README or description.'
  );
}

function classifyScore(total: number, evidenceStrength: number): EditorialClassificationTier {
  // Hard editorial rule (§6): high score must NEVER compensate for weak evidence
  if (evidenceStrength <= 1 || total <= 12) return 'Reject';
  if (evidenceStrength === 2) return total >= 19 ? 'Promising' : 'Weak';
  if (total >= 30 && evidenceStrength >= 4) return 'Exceptional';
  if (total >= 25) return 'Strong';
  if (total >= 19) return 'Promising';
  if (total >= 13) return 'Weak';
  return 'Reject';
}

function deriveLifecycleStatus(
  scores: EditorialScorecard,
  rejectionReason?: string
): DiscoveryStatus {
  if (rejectionReason || scores.classification === 'Reject') return 'rejected';
  if (scores.evidenceStrength <= 1) return 'candidate';
  if (scores.evidenceStrength === 2 || scores.classification === 'Weak') return 'investigating';
  if (scores.classification === 'Promising') return 'evidence_verified';
  if (scores.classification === 'Strong') return 'editorial_approved';
  return 'chapter_ready';
}

function derivePlacement(
  _scores: EditorialScorecard,
  status: DiscoveryStatus
): PlacementRecommendation {
  if (status === 'chapter_ready') return 'standalone-chapter';
  if (status === 'editorial_approved') return 'standalone-chapter';
  if (status === 'evidence_verified') return 'chapter-section';
  return 'needs-more-research';
}

function buildScorecard(raw: Omit<EditorialScorecard, 'total' | 'classification'>): EditorialScorecard {
  const clamp = (n: number) => Math.max(0, Math.min(5, Math.round(n)));
  const s = {
    historicalSignificance: clamp(raw.historicalSignificance),
    technicalOrProductDepth: clamp(raw.technicalOrProductDepth),
    evidenceStrength: clamp(raw.evidenceStrength),
    narrativePotential: clamp(raw.narrativePotential),
    readerValue: clamp(raw.readerValue),
    originality: clamp(raw.originality),
    researchPotential: clamp(raw.researchPotential),
  };
  const total =
    s.historicalSignificance +
    s.technicalOrProductDepth +
    s.evidenceStrength +
    s.narrativePotential +
    s.readerValue +
    s.originality +
    s.researchPotential;
  return {
    ...s,
    total,
    classification: classifyScore(total, s.evidenceStrength),
  };
}

interface TechnicalThemePattern {
  id: string;
  label: string;
  category: DiscoveryCategory;
  format: ChapterFormat;
  regex: RegExp;
  devAngle: string;
  productAngle: string;
  whyTemplate: string;
}

const INVESTIGATIVE_PATTERNS: TechnicalThemePattern[] = [
  {
    id: 'extensibility-boundaries',
    label: 'Extensibility, Plugins & Isolation Boundaries',
    category: 'architectural_evolution',
    format: 'architectural-investigation',
    regex: /\b(extension|plugin|addon|api|protocol|lsp|ipc|host|sandbox|module|workbench)\b/i,
    devAngle: 'How core responsibilities are separated from external integrations, API contracts, and extension boundaries.',
    productAngle: 'How extensibility expands user workflows while introducing compatibility and stability trade-offs.',
    whyTemplate: 'Extensibility constraints frequently shape process boundaries, public APIs, and long-term backward compatibility.',
  },
  {
    id: 'concurrency-memory-perf',
    label: 'Performance, Memory & Concurrency Engineering',
    category: 'engineering_challenges',
    format: 'engineering-case-study',
    regex: /\b(performance|latency|memory|leak|crash|deadlock|race|thread|async|concurrent|scheduler|fiber|persistence|aof|rdb|cluster|replication)\b/i,
    devAngle: 'Low-level bottlenecks, memory/concurrency invariants, scheduling trade-offs, and reliability under load.',
    productAngle: 'How responsiveness, reliability, and resource efficiency directly affect real-world adoption at scale.',
    whyTemplate: 'Recurring performance and memory issues often expose the deepest structural constraints of a system.',
  },
  {
    id: 'rendering-compiler-runtime',
    label: 'Core Runtime, Compiler & Rendering Semantics',
    category: 'architectural_evolution',
    format: 'technical-deep-dive',
    regex: /\b(render|hydration|ssr|rsc|server component|compiler|hook|reconcil|suspense|transition|dom|effect|state)\b/i,
    devAngle: 'Internal execution model, compiler/runtime boundaries, and invariants governing state and rendering.',
    productAngle: 'How runtime semantics shape developer ergonomics, application UX, and ecosystem migration paths.',
    whyTemplate: 'Changes to core runtime semantics ripple through every downstream application and library.',
  },
  {
    id: 'rfc-governance-api-design',
    label: 'API Design Debates & Specification Governance',
    category: 'technical_decisions',
    format: 'decision-analysis',
    regex: /\b(rfc|proposal|deprecat|breaking|spec|design|syntax|semantics|standard|migration)\b/i,
    devAngle: 'How breaking changes, deprecations, and API semantics are debated and evaluated before implementation.',
    productAngle: 'How transparent design processes balance innovation against ecosystem stability and migration cost.',
    whyTemplate: 'Public API debates preserve the reasoning behind compromises that code alone rarely explains.',
  },
  {
    id: 'security-compatibility-dx',
    label: 'Compatibility, Security & Platform Constraints',
    category: 'engineering_challenges',
    format: 'problem-solution',
    regex: /\b(security|cve|auth|windows|macos|linux|wayland|accessibility|a11y|compat|regression|protocol|tls|acl)\b/i,
    devAngle: 'Cross-platform constraints, security hardening, and regression boundaries across operating environments.',
    productAngle: 'How platform support, accessibility, and security expectations shape product trust and reach.',
    whyTemplate: 'Platform and security constraints force pragmatic engineering trade-offs that define mature software.',
  },
];

const CONTRIBUTOR_DOMAIN_BUCKETS: Array<{ label: string; regex: RegExp }> = [
  { label: 'API & Integrations', regex: /\b(api|webhook|sdk|rest|graphql|endpoint|client|http|rpc|mcp|cli)\b/i },
  { label: 'Auth & Security', regex: /\b(auth|oauth|sso|rbac|acl|security|token|session|permission|tls|cve)\b/i },
  { label: 'UI & Frontend', regex: /\b(ui|ux|css|style|layout|view|component|modal|button|editor|theme|a11y|dom|render)\b/i },
  { label: 'Runtime & Core', regex: /\b(runtime|compiler|engine|core|scheduler|worker|async|thread|memory|perf|cache|vm)\b/i },
  { label: 'Data & Persistence', regex: /\b(db|sql|postgres|sqlite|clickhouse|redis|migration|schema|model|query|storage|index)\b/i },
  { label: 'Specs & Governance', regex: /\b(rfc|kep|adr|proposal|spec|docs|readme|changelog|policy|governance)\b/i },
  { label: 'Testing & Tooling', regex: /\b(test|ci|build|lint|release|deploy|docker|workflow|benchmark|tooling)\b/i },
];

/**
 * Builds a deterministic Contributor Domain Specialization Map (T05: author x subsystem)
 * from observed PRs and historical commits. Only assigns domains backed by >= 2 items
 * and never equates volume with contribution quality.
 */
function buildContributorDomainMap(dataset: RawGitHubDataset): ContributorDomainProfile[] {
  const countsByAuthor = new Map<string, { total: number; domains: Map<string, number> }>();

  const recordText = (login: string | undefined, text: string) => {
    if (!login || /\[bot\]$/i.test(login) || /^dependabot|renovate|github-actions/i.test(login)) {
      return;
    }
    const key = login.toLowerCase();
    let entry = countsByAuthor.get(key);
    if (!entry) {
      entry = { total: 0, domains: new Map<string, number>() };
      countsByAuthor.set(key, entry);
    }
    entry.total += 1;
    for (const bucket of CONTRIBUTOR_DOMAIN_BUCKETS) {
      if (bucket.regex.test(text)) {
        entry.domains.set(bucket.label, (entry.domains.get(bucket.label) ?? 0) + 1);
      }
    }
  };

  for (const pr of dataset.pulls) {
    const labelStr = (pr.labels ?? []).map((l) => l.name).join(' ');
    recordText(pr.user?.login, `${pr.title} ${labelStr}`);
  }
  const seenShas = new Set<string>();
  for (const c of [...(dataset.historicalCommits ?? []), ...dataset.commits]) {
    if (seenShas.has(c.sha)) continue;
    seenShas.add(c.sha);
    const subject = c.commit.message.split('\n')[0] ?? '';
    recordText(c.author?.login, subject);
  }

  if (dataset.gitArchive?.authorSubsystems) {
    for (const profile of dataset.gitArchive.authorSubsystems) {
      const key = profile.author.toLowerCase();
      let entry = countsByAuthor.get(key);
      if (!entry) {
        entry = { total: 0, domains: new Map<string, number>() };
        countsByAuthor.set(key, entry);
      }
      entry.total += profile.totalCommits;
      for (const sub of profile.topSubsystems) {
        // Record real subsystem path directly as an observed domain signal when touched >= 2 times
        if (sub.touches >= 2) {
          entry.domains.set(sub.subsystem, (entry.domains.get(sub.subsystem) ?? 0) + sub.touches);
        }
      }
    }
  }

  const profiles: ContributorDomainProfile[] = [];
  for (const [loginKey, data] of countsByAuthor.entries()) {
    const rankedDomains = [...data.domains.entries()]
      .filter(([, count]) => count >= 2)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([label]) => label);

    if (rankedDomains.length > 0) {
      profiles.push({
        login: loginKey,
        domains: rankedDomains,
        evidenceCount: data.total,
      });
    }
  }

  return profiles.sort((a, b) => b.evidenceCount - a.evidenceCount).slice(0, 12);
}

function buildRepositoryUnderstanding(dataset: RawGitHubDataset): RepositoryUnderstanding {
  const {
    repo,
    readmeExcerpt,
    topLevelEntries,
    docsEntries = [],
    proposalEntries = [],
    anchorDiscussions = [],
    manifestSummary,
    architectureDoc,
    changelogDoc,
    latestEvidenceDate,
    languages,
    pulls,
    issues,
    commits,
    releases,
  } = dataset;

  const topDirs = topLevelEntries
    .filter((e) => e.type === 'dir' && !e.name.startsWith('.'))
    .map((e) => e.name)
    .slice(0, 14);

  const documentedPurpose = extractReadmePurpose(readmeExcerpt, repo.description);
  const period = `${yearOf(repo.created_at)}–${yearOf(repo.pushed_at || repo.updated_at)}`;

  const technicalNature = [
    repo.language ? `Primary language: ${repo.language}` : 'Documentation / specification repository',
    languages.length > 1 ? `Additional languages: ${languages.slice(1, 5).join(', ')}` : null,
    manifestSummary
      ? `Manifest: ${manifestSummary.fileName}${manifestSummary.workspaces.length > 0 ? ` (${manifestSummary.workspaces.length} workspaces)` : ''}${manifestSummary.dependencies.length > 0 ? `, ${manifestSummary.dependencies.length}+ dependencies` : ''}`
      : null,
    topDirs.length > 0 ? `Top-level modules: ${topDirs.slice(0, 8).join(', ')}` : null,
  ]
    .filter(Boolean)
    .join('. ');

  const gitArchive = dataset.gitArchive;
  const historicalCoverage = gitArchive
    ? `Hybrid REST + Blobless Git archive spanning ${gitArchive.firstCommitDate.slice(0, 4)}–${gitArchive.latestCommitDate.slice(0, 4)} (${gitArchive.totalCommits.toLocaleString()} total commits indexed, ${gitArchive.languageSnapshots.length} chronological tree snapshots, ${pulls.length} high-signal PRs, ${issues.length} high-discussion issues, ${releases.length} releases).`
    : `Public REST archive spanning ${period} (${pulls.length} high-signal PRs, ${issues.length} high-discussion issues, ${releases.length} releases, ${commits.length} recent commits sampled).`;

  const sourcesInvestigated: string[] = [];
  if (readmeExcerpt) sourcesInvestigated.push('README.md');
  if (topDirs.length > 0) sourcesInvestigated.push(`Root layout (${topDirs.length} directories)`);
  if (manifestSummary) sourcesInvestigated.push(manifestSummary.fileName);
  if (architectureDoc) sourcesInvestigated.push(architectureDoc.path);
  if (changelogDoc) sourcesInvestigated.push(changelogDoc.path);
  if (docsEntries.length > 0) sourcesInvestigated.push(`docs/ (${docsEntries.length} entries)`);
  if (proposalEntries.length > 0) {
    sourcesInvestigated.push(`Formal proposals (${proposalEntries.length} entries)`);
  }
  if (pulls.length > 0) sourcesInvestigated.push(`${pulls.length} pull requests`);
  if (issues.length > 0) sourcesInvestigated.push(`${issues.length} issues`);
  if (anchorDiscussions.length > 0) {
    sourcesInvestigated.push(`${anchorDiscussions.length} anchor discussion comments`);
  }
  if ((dataset.migrationEvidence?.length ?? 0) > 0) {
    sourcesInvestigated.push(`${dataset.migrationEvidence!.length} migration/rewrite PRs`);
  }
  if ((dataset.incidentEvidence?.length ?? 0) > 0) {
    sourcesInvestigated.push(`${dataset.incidentEvidence!.length} incident/regression threads`);
  }
  if (gitArchive) {
    sourcesInvestigated.push(
      `Blobless git archive (${gitArchive.totalCommits.toLocaleString()} commits, ${gitArchive.languageSnapshots.length} tree snapshots)`
    );
  }
  if (releases.length > 0) sourcesInvestigated.push(`${releases.length} releases`);
  if (commits.length > 0) sourcesInvestigated.push(`${commits.length} commits`);

  const sourcesUnavailable: string[] = [];
  if (!architectureDoc) sourcesUnavailable.push('Root ARCHITECTURE.md / CONTRIBUTING.md');
  if (!changelogDoc) sourcesUnavailable.push('Root CHANGELOG.md');
  if (releases.length === 0) sourcesUnavailable.push('GitHub Releases');
  sourcesUnavailable.push(
    gitArchive
      ? 'GitHub Discussions (requires authenticated GraphQL)'
      : 'GitHub Discussions & full git commit graph (requires GraphQL/clone)'
  );

  const contributorDomains = buildContributorDomainMap(dataset);

  return {
    fullName: repo.full_name,
    whatItDoes: repo.description?.trim() || documentedPurpose,
    documentedPurpose,
    technicalNature,
    topLevelModules: topDirs,
    historicalCoverage,
    contributorDomains: contributorDomains.length > 0 ? contributorDomains : undefined,
    researchCoverage: {
      sourcesInvestigated,
      sourcesUnavailable,
      latestEvidenceDate:
        latestEvidenceDate ??
        shortDate(repo.pushed_at || repo.updated_at) ??
        new Date().toISOString().slice(0, 10),
    },
    researchLimitations: [...dataset.limitations],
  };
}

/**
 * Editorial Discovery & Evaluation Engine (Level 2 Intelligence).
 * Investigates a repository archive, detects cross-source patterns, scores each discovery
 * on 7 dimensions (0-35), applies strict rejection & evidence gates, and assigns lifecycle status.
 */
export function runEditorialDiscovery(dataset: RawGitHubDataset): EditorialDiscoveryCatalog {
  const { repo, readmeExcerpt, topLevelEntries, pulls, issues, commits, releases, contributors } =
    dataset;

  const understanding = buildRepositoryUnderstanding(dataset);
  const discoveries: DiscoveryItem[] = [];
  let seq = 1;
  const nextId = () => `DISC-${String(seq++).padStart(3, '0')}`;

  const substantivePulls = pulls.filter((p) => !BOT_OR_TRIVIAL_REGEX.test(p.title.trim()));
  const substantiveIssues = issues.filter((i) => !BOT_OR_TRIVIAL_REGEX.test(i.title.trim()));

  // 1. Cross-source Hidden Pattern & Subsystem Investigation
  // Match strictly on titles + labels + top-level dirs (NEVER loose body-text substrings,
  // which caused false positives like matching "memory" inside an OAuth UI PR description).
  const labelsText = (labels?: Array<{ name: string }>) =>
    (labels ?? []).map((l) => l.name).join(' ');

  for (const pattern of INVESTIGATIVE_PATTERNS) {
    const matchedIssues = substantiveIssues.filter(
      (i) => pattern.regex.test(i.title) || pattern.regex.test(labelsText(i.labels))
    );
    const matchedPulls = substantivePulls.filter(
      (p) => pattern.regex.test(p.title) || pattern.regex.test(labelsText(p.labels))
    );
    const matchedCommits = commits.filter((c) => pattern.regex.test(c.commit.message));
    const matchedDirs = topLevelEntries.filter(
      (e) => e.type === 'dir' && pattern.regex.test(e.name)
    );

    const sourceTypesCount =
      (matchedIssues.length > 0 ? 1 : 0) +
      (matchedPulls.length > 0 ? 1 : 0) +
      (matchedCommits.length > 0 ? 1 : 0) +
      (matchedDirs.length > 0 ? 1 : 0);

    const totalMatches =
      matchedIssues.length + matchedPulls.length + matchedCommits.length + matchedDirs.length;

    if (totalMatches < 2) continue;

    const evidence: DiscoveryEvidenceItem[] = [];
    for (const iss of matchedIssues.slice(0, 3)) {
      evidence.push({
        id: `ev-iss-${iss.number}`,
        sourceType: 'issue',
        identifier: `Issue #${iss.number}`,
        url: iss.html_url,
        date: shortDate(iss.created_at),
        author: iss.user?.login,
        summary: `${iss.title} (${iss.comments} comments, ${iss.state})`,
        role: 'direct',
        proves: `Documented public issue #${iss.number} received ${iss.comments} comments around this theme.`,
        doesNotProve: 'Does not by itself prove internal team priorities or unrecorded design debates.',
      });
    }
    for (const pr of matchedPulls.slice(0, 3)) {
      evidence.push({
        id: `ev-pr-${pr.number}`,
        sourceType: 'pull_request',
        identifier: `PR #${pr.number}`,
        url: pr.html_url,
        date: shortDate(pr.merged_at ?? pr.created_at),
        author: pr.user?.login,
        summary: `${pr.title} (${pr.merged_at ? 'merged' : pr.state})`,
        role: 'direct',
        proves: `Concrete code/proposal change in PR #${pr.number} touching this technical domain.`,
        doesNotProve: 'Does not establish full downstream adoption impact without release/usage evidence.',
      });
    }
    for (const dir of matchedDirs.slice(0, 2)) {
      evidence.push({
        id: `ev-dir-${dir.name}`,
        sourceType: 'directory',
        identifier: `${dir.path}/`,
        url: `${repo.html_url}/tree/${repo.default_branch}/${dir.path}`,
        summary: `Dedicated top-level directory "${dir.path}/" in repository layout.`,
        role: 'supporting',
        proves: `Repository organizes code or specs into a dedicated "${dir.path}/" subsystem.`,
        doesNotProve: 'Does not prove when the directory was introduced without git blame/log.',
      });
    }

    const directCount = evidence.filter((e) => e.role === 'direct').length;
    const topCommentCount = matchedIssues[0]?.comments ?? 0;
    const evidenceStrength =
      directCount === 0
        ? 1
        : directCount === 1
          ? 2
          : Math.min(
              5,
              (directCount >= 3 ? 3 : 2) +
                (sourceTypesCount >= 2 ? 1 : 0) +
                (topCommentCount >= 20 ? 1 : 0)
            );

    const scores = buildScorecard({
      historicalSignificance: topCommentCount >= 30 || matchedPulls.length >= 3 ? 5 : 4,
      technicalOrProductDepth: sourceTypesCount >= 2 ? 5 : 4,
      evidenceStrength,
      narrativePotential: evidence.length >= 3 ? 5 : 4,
      readerValue: 4 + (sourceTypesCount >= 3 ? 1 : 0),
      originality: matchedDirs.length > 0 || topCommentCount >= 25 ? 4 : 3,
      researchPotential: 4,
    });

    const status = deriveLifecycleStatus(scores);
    const id = nextId();

    const matchedParts = [
      matchedIssues.length > 0
        ? `${matchedIssues.length} high-discussion ${matchedIssues.length === 1 ? 'issue' : 'issues'}`
        : null,
      matchedPulls.length > 0
        ? `${matchedPulls.length} ${matchedPulls.length === 1 ? 'pull request' : 'pull requests'}`
        : null,
      matchedCommits.length > 0 && matchedIssues.length === 0 && matchedPulls.length === 0
        ? `${matchedCommits.length} commits`
        : null,
      matchedDirs.length > 0
        ? `dedicated module structure (${matchedDirs.map((d) => `${d.name}/`).join(', ')})`
        : null,
    ].filter(Boolean);

    discoveries.push({
      id,
      title: `${pattern.label} in ${repo.name}`,
      category: pattern.category,
      status,
      editorialHypothesis: `Across ${matchedParts.join(', ') || `${evidence.length} verified artifacts`}, ${repo.full_name} reveals how ${pattern.label.toLowerCase()} shaped recurring engineering decisions and system boundaries.`,
      discoverySummary: `Connected ${evidence.length} repository artifacts around ${pattern.label.toLowerCase()}, led by ${evidence[0]?.identifier ?? 'public changes'}.`,
      whyItMatters: pattern.whyTemplate,
      evidence,
      evidenceLimitations: [
        dataset.gitArchive
          ? `Full commit history (${dataset.gitArchive.totalCommits.toLocaleString()} commits) was indexed via blobless git; full PR review comments and GitHub Discussions remain outside this summary.`
          : 'Public REST sample captures highest-engagement issues and PRs rather than the entire multi-year commit graph.',
        'Causal links between separate issues and pull requests require reading full thread discussions before claiming direct causation.',
      ],
      scores,
      perspectiveRelevance: {
        developer: { relevant: true, angle: pattern.devAngle, score: 5 },
        product: { relevant: true, angle: pattern.productAngle, score: 4 },
      },
      researchGaps: [
        'Inspect linked PR review comments to confirm which alternative designs were rejected.',
        'Trace earliest commit introducing the subsystem to verify exact origin date.',
      ],
      recommendedResearch: [
        `Read full discussion threads on ${evidence.slice(0, 2).map((e) => e.identifier).join(' and ')}.`,
      ],
      chapterPotential: {
        format: pattern.format,
        placement: derivePlacement(scores, status),
        outline: [
          'The structural problem that surfaced across issues and PRs',
          'How the codebase separated responsibilities to contain complexity',
          'Key trade-offs documented in pull requests and discussions',
          'Long-term consequences visible in the current architecture',
        ],
        readerTakeaway: `How ${repo.name} navigated ${pattern.label.toLowerCase()} through concrete, traceable engineering compromises.`,
      },
      relatedDiscoveryIds: [],
    });
  }

  // 2. Major Release Arcs & Product Turning Points (only if >= 2 substantive, non-bot releases exist)
  const BOT_RELEASE_BODY_REGEX =
    /dependabot\[bot\]|renovate\[bot\]|bump the .* group|lock openssl|automated dependency/i;
  const SHA_DEPLOY_TAG_REGEX = /@[0-9a-f]{7,}$/i;

  const substantiveReleases = releases.filter((r) => {
    const body = (r.body ?? '').trim();
    if (BOT_RELEASE_BODY_REGEX.test(body)) return false;
    // Continuous-deploy SHA tags (e.g. fizzy@b48257f) without substantial human release notes are deploys, not product eras
    if (SHA_DEPLOY_TAG_REGEX.test(r.tag_name) && body.length < 220) return false;
    return true;
  });

  if (substantiveReleases.length >= 2) {
    const oldest = substantiveReleases[substantiveReleases.length - 1];
    const newest = substantiveReleases[0];
    const relEvidence: DiscoveryEvidenceItem[] = substantiveReleases.slice(0, 5).map((r) => ({
      id: `ev-rel-${r.id}`,
      sourceType: 'release',
      identifier: r.tag_name,
      url: r.html_url,
      date: shortDate(r.published_at ?? r.created_at),
      summary: `${r.name?.trim() || r.tag_name}: ${cleanExcerpt(r.body, 140) || 'Published release milestone.'}`,
      role: 'direct',
      proves: `Release ${r.tag_name} was published on ${shortDate(r.published_at ?? r.created_at) ?? 'unknown date'}.`,
      doesNotProve: 'Release notes alone do not capture internal debates prior to release.',
    }));

    const hasDetailedNotes = substantiveReleases.some((r) => (r.body?.length ?? 0) > 120);
    const scores = buildScorecard({
      historicalSignificance: substantiveReleases.length >= 5 ? 5 : 4,
      technicalOrProductDepth: hasDetailedNotes ? 4 : 3,
      evidenceStrength: substantiveReleases.length >= 4 && hasDetailedNotes ? 5 : 4,
      narrativePotential: 4,
      readerValue: 4,
      originality: hasDetailedNotes ? 4 : 3,
      researchPotential: 4,
    });
    const status = deriveLifecycleStatus(scores);

    discoveries.push({
      id: nextId(),
      title: `Release Milestones & Product Turning Points (${oldest.tag_name} → ${newest.tag_name})`,
      category: 'product_evolution',
      status,
      editorialHypothesis: `Comparing ${substantiveReleases.length} substantive releases from ${oldest.tag_name} to ${newest.tag_name} traces how ${repo.name} paced new capabilities, stabilization cycles, and ecosystem compatibility.`,
      discoverySummary: `Documented release checkpoints spanning ${shortDate(oldest.published_at ?? oldest.created_at) ?? '?'} to ${shortDate(newest.published_at ?? newest.created_at) ?? '?'}.`,
      whyItMatters: 'Release checkpoints anchor abstract code changes to the exact moments users and downstream teams experienced them.',
      evidence: relEvidence,
      evidenceLimitations: [
        `Sample covers ${substantiveReleases.length} substantive GitHub Releases (automated bot/deploy-only tags were excluded).`,
      ],
      scores,
      perspectiveRelevance: {
        developer: {
          relevant: true,
          angle: 'Versioning discipline, breaking changes, and stabilization cycles across releases.',
          score: 4,
        },
        product: {
          relevant: true,
          angle: 'How user-facing capabilities rolled out across major milestones.',
          score: 5,
        },
      },
      researchGaps: [
        'Cross-link major release tags with the pull requests that introduced headline capabilities.',
      ],
      recommendedResearch: [
        `Inspect full changelog entries between ${oldest.tag_name} and ${newest.tag_name}.`,
      ],
      chapterPotential: {
        format: 'timeline',
        placement: derivePlacement(scores, status),
        outline: [
          `Baseline state at ${oldest.tag_name}`,
          'Major capability shifts across intermediate releases',
          `Current maturity reflected in ${newest.tag_name}`,
        ],
        readerTakeaway: `How ${repo.name}'s release cadence translated engineering work into concrete product eras.`,
      },
      relatedDiscoveryIds: [],
    });
  }

  // 2b. Longitudinal Evolution Across Eras (P0.2 — high-signal milestones per era, not trivial micro-fixes)
  const TRIVIAL_MICROFIX_REGEX =
    /^(fix|use|adjust|tweak|align|hide|show|clean|format|lint)\b|scroll|padding|margin|typo|whitespace|helper|css\s+class|grid area/i;
  const SUBSTANTIVE_MILESTONE_REGEX =
    /\b(add|introduce|implement|support|rename|remove|migrate|redesign|replace|extract|split|oauth|api|webhook|board|card|bubble|engine|compiler|cluster|storage)\b/i;

  interface LongitudinalCandidate {
    id: string;
    sourceType: 'commit' | 'pull_request';
    identifier: string;
    url: string;
    date: string;
    author?: string;
    summary: string;
    signalScore: number;
  }

  const longitudinalCandidates: LongitudinalCandidate[] = [];
  const seenLongUrls = new Set<string>();

  for (const pr of substantivePulls) {
    const d = shortDate(pr.merged_at ?? pr.created_at);
    if (!d || !pr.merged_at || seenLongUrls.has(pr.html_url)) continue;
    seenLongUrls.add(pr.html_url);
    const baseScore =
      10 +
      Math.min(10, Math.floor((pr.comments ?? 0) / 5)) +
      (SUBSTANTIVE_MILESTONE_REGEX.test(pr.title) ? 4 : 0) -
      (TRIVIAL_MICROFIX_REGEX.test(pr.title) ? 6 : 0);
    longitudinalCandidates.push({
      id: `ev-long-pr-${pr.number}`,
      sourceType: 'pull_request',
      identifier: `PR #${pr.number}`,
      url: pr.html_url,
      date: d,
      author: pr.user?.login,
      summary: pr.title,
      signalScore: baseScore,
    });
  }

  for (const c of dataset.historicalCommits ?? commits) {
    const d = shortDate(c.commit.author?.date);
    const subject = c.commit.message.split('\n')[0]?.trim() ?? '';
    if (
      !d ||
      subject.length < 14 ||
      seenLongUrls.has(c.html_url) ||
      BOT_OR_TRIVIAL_REGEX.test(subject) ||
      /^merge pull request|^merge branch/i.test(subject)
    ) {
      continue;
    }
    seenLongUrls.add(c.html_url);
    const hasPrRef = /\(#\d+\)/.test(subject);
    const score =
      (hasPrRef ? 6 : 3) +
      (SUBSTANTIVE_MILESTONE_REGEX.test(subject) ? 4 : 0) -
      (TRIVIAL_MICROFIX_REGEX.test(subject) ? 6 : 0);
    longitudinalCandidates.push({
      id: `ev-long-${c.sha.slice(0, 7)}`,
      sourceType: 'commit',
      identifier: `commit ${c.sha.slice(0, 7)}`,
      url: c.html_url,
      date: d,
      author: c.author?.login ?? c.commit.author?.name,
      summary: subject,
      signalScore: score,
    });
  }

  for (const mc of dataset.gitArchive?.magnitudeCheckpoints ?? []) {
    if (!mc.date || seenLongUrls.has(mc.url)) continue;
    seenLongUrls.add(mc.url);
    const magnitudeBonus = Math.min(14, Math.floor(Math.log2(mc.filesChanged + 1) * 3));
    const subsystemNote =
      mc.topSubsystems.length > 0 ? ` [${mc.filesChanged} files across ${mc.topSubsystems.join(', ')}]` : ` [${mc.filesChanged} files]`;
    longitudinalCandidates.push({
      id: `ev-long-git-${mc.shortSha}`,
      sourceType: 'commit',
      identifier: `commit ${mc.shortSha}`,
      url: mc.url,
      date: mc.date,
      author: mc.author,
      summary: `${mc.subject}${subsystemNote}`,
      signalScore: 8 + magnitudeBonus,
    });
  }

  const distinctMonths = new Set(longitudinalCandidates.map((c) => c.date.slice(0, 7)));
  if (longitudinalCandidates.length >= 3 && distinctMonths.size >= 2) {
    const sortedByDate = [...longitudinalCandidates].sort((a, b) => a.date.localeCompare(b.date));
    const minMs = Date.parse(sortedByDate[0].date);
    const maxMs = Date.parse(sortedByDate[sortedByDate.length - 1].date);
    const spanMs = Math.max(1, maxMs - minMs);

    // Divide observed lifespan into 4 chronological buckets and pick the highest-signal milestone per bucket
    const bucketCount = Math.min(4, distinctMonths.size);
    const picked: LongitudinalCandidate[] = [];
    const pickedUrls = new Set<string>();

    for (let b = 0; b < bucketCount; b++) {
      const lo = minMs + (spanMs * b) / bucketCount;
      const hi = minMs + (spanMs * (b + 1)) / bucketCount + (b === bucketCount - 1 ? 1 : 0);
      const inBucket = sortedByDate.filter((item) => {
        const ms = Date.parse(item.date);
        return ms >= lo && ms <= hi && !pickedUrls.has(item.url);
      });
      if (inBucket.length === 0) continue;
      inBucket.sort((a, bItem) => bItem.signalScore - a.signalScore);
      picked.push(inBucket[0]);
      pickedUrls.add(inBucket[0].url);
    }

    picked.sort((a, b) => a.date.localeCompare(b.date));

    if (picked.length >= 2) {
      const firstDate = picked[0].date;
      const lastDate = picked[picked.length - 1].date;
      const longEv: DiscoveryEvidenceItem[] = picked.map((c) => ({
        id: c.id,
        sourceType: c.sourceType,
        identifier: c.identifier,
        url: c.url,
        date: c.date,
        author: c.author,
        summary: c.summary,
        role: 'direct',
        proves: `Verified ${c.identifier} on ${c.date} recorded "${cleanExcerpt(c.summary, 90)}".`,
        doesNotProve:
          'A single commit or PR title does not capture full visual or architectural diff without inspecting changed files.',
      }));

      const longScores = buildScorecard({
        historicalSignificance: distinctMonths.size >= 3 ? 5 : 4,
        technicalOrProductDepth: 4,
        evidenceStrength: picked.length >= 4 ? 5 : 4,
        narrativePotential: 5,
        readerValue: 5,
        originality: 4,
        researchPotential: 5,
      });
      const longStatus = deriveLifecycleStatus(longScores);

      discoveries.push({
        id: nextId(),
        title: `How ${repo.name} Evolved (${firstDate.slice(0, 4)}–${lastDate.slice(0, 4)})`,
        category: 'feature_histories',
        status: longStatus,
        editorialHypothesis: `High-signal milestones sampled from ${firstDate} to ${lastDate} (${distinctMonths.size} distinct months) trace how ${repo.name} evolved from early foundations to its current architecture.`,
        discoverySummary: `Connected ${picked.length} highest-signal chronological milestones across early, mid, and recent eras (${firstDate} → ${lastDate}).`,
        whyItMatters:
          'Reading only the most recent pull requests hides how a product actually took shape; era-stratified milestones reveal how core abstractions and workflows matured over time.',
        evidence: longEv,
        evidenceLimitations: [
          'Stratified REST sampling selects representative high-signal checkpoints per era rather than every intermediate commit in the full git graph.',
        ],
        scores: longScores,
        perspectiveRelevance: {
          developer: {
            relevant: true,
            angle: `How ${repo.name}'s codebase and abstractions matured across ${distinctMonths.size} sampled eras (${firstDate} → ${lastDate}).`,
            score: 5,
          },
          product: {
            relevant: true,
            angle: `How user-facing workflows and capabilities evolved from early foundations (${firstDate}) to the current product (${lastDate}).`,
            score: 5,
          },
        },
        researchGaps: [
          'Inspect full commit diffs between earliest and latest checkpoints to map file-level structural shifts.',
        ],
        recommendedResearch: [
          `Compare early milestone ${picked[0].identifier} (${firstDate}) against recent milestone ${picked[picked.length - 1].identifier} (${lastDate}).`,
        ],
        chapterPotential: {
          format: 'timeline',
          placement: derivePlacement(longScores, longStatus),
          outline: [
            `Early foundation milestone (${firstDate})`,
            'Mid-life architectural and feature evolution',
            `Recent capabilities and hardening (${lastDate})`,
          ],
          readerTakeaway: `A chronological arc of how ${repo.name} evolved from ${firstDate} through ${lastDate}, grounded in era-stratified milestones.`,
        },
        relatedDiscoveryIds: [],
      });
    }
  }

  // 2c. Domain & Concept Renames Detector (P0.1 — T02 / T22: e.g. bubbles -> cards, buckets -> boards)
  const EXPLICIT_RENAME_REGEX =
    /\b(rename|rebrand|replace)\s+([a-z][a-z0-9_-]{2,22})\s+(?:to|=>|->|into|with)\s+([a-z][a-z0-9_-]{2,22})\b/i;
  const TRIVIAL_RENAME_NOISE =
    /\b(typo|lint|test|spec|helper|variable|param|arg|import|file|css|class|icon|partial|fixture|migration|column|method|function)\b/i;
  // Filter out internal code-symbol renames (lowerCamelCase like sendMsgFromObject or snake_case like foo_bar)
  // while preserving product/domain terms (Splat, Bubble, bubbles, cards, django-sentry).
  const isInternalCodeSymbol = (token: string): boolean =>
    /^[a-z]+[A-Z]/.test(token) || token.includes('_');

  const gitStructuralRenames = (dataset.gitArchive?.structuralRenames ?? []).map((r) => ({
    sha: r.sha,
    shortSha: r.shortSha,
    url: r.url,
    date: r.date,
    author: r.author,
    subject: `${r.subject} (${r.renamedCount} files renamed${r.topSubsystems.length > 0 ? ` in ${r.topSubsystems[0]}` : ''})`,
  }));

  const renamePool = [
    ...gitStructuralRenames,
    ...[...(dataset.renameCommits ?? []), ...(dataset.historicalCommits ?? [])]
      .map((c) => ({
        sha: c.sha,
        shortSha: c.sha.slice(0, 7),
        url: c.html_url,
        date: shortDate(c.commit.author?.date),
        author: c.author?.login ?? c.commit.author?.name,
        subject: c.commit.message.split('\n')[0]?.trim() ?? '',
      }))
      .filter((c) => {
        if (!c.date) return false;
        if (TRIVIAL_RENAME_NOISE.test(c.subject)) return false;
        const match = c.subject.match(EXPLICIT_RENAME_REGEX);
        if (!match) return false;
        const fromToken = match[2] ?? '';
        const toToken = match[3] ?? '';
        if (isInternalCodeSymbol(fromToken) || isInternalCodeSymbol(toToken)) return false;
        return true;
      }),
  ]
    .filter((c, idx, arr) => Boolean(c.date) && arr.findIndex((x) => x.sha === c.sha) === idx)
    .sort((a, b) => a.date!.localeCompare(b.date!));

  if (renamePool.length >= 2) {
    const renameEv: DiscoveryEvidenceItem[] = renamePool.slice(0, 4).map((c) => ({
      id: `ev-rename-${c.shortSha}`,
      sourceType: 'commit',
      identifier: `commit ${c.shortSha}`,
      url: c.url,
      date: c.date,
      author: c.author,
      summary: c.subject,
      role: 'direct',
      proves: `Commit ${c.shortSha} (${c.date}) explicitly renamed a product or domain concept: "${cleanExcerpt(c.subject, 90)}".`,
      doesNotProve:
        'Commit message alone does not reveal the full product debate behind the terminology shift unless linked to a PR or discussion.',
    }));

    const renameScores = buildScorecard({
      historicalSignificance: 5,
      technicalOrProductDepth: 4,
      evidenceStrength: renameEv.length >= 3 ? 5 : 4,
      narrativePotential: 5,
      readerValue: 5,
      originality: 5,
      researchPotential: 5,
    });
    const renameStatus = deriveLifecycleStatus(renameScores);

    discoveries.push({
      id: nextId(),
      title: `Domain & Concept Renames: How ${repo.name}'s Vocabulary Evolved`,
      category: 'product_evolution',
      status: renameStatus,
      editorialHypothesis: `Across ${renamePool.length} explicit domain rename commits (starting ${renamePool[0].date}), ${repo.name} refined its core vocabulary as product metaphors matured.`,
      discoverySummary: `Detected ${renamePool.length} verified domain/concept rename commits led by "${cleanExcerpt(renamePool[0].subject, 80)}".`,
      whyItMatters:
        'Naming shifts in a codebase mark moments when the team discovered a clearer mental model for the product and its domain objects.',
      evidence: renameEv,
      evidenceLimitations: [
        'Git commit subjects prove that terminology changed on specific dates, not the internal product discussions that motivated each rename.',
      ],
      scores: renameScores,
      perspectiveRelevance: {
        developer: {
          relevant: true,
          angle: 'How domain model refactoring and terminology alignment rippled through models, routes, and UI abstractions.',
          score: 5,
        },
        product: {
          relevant: true,
          angle: 'How product metaphors evolved as early experimental concepts solidified into user-facing terminology.',
          score: 5,
        },
      },
      researchGaps: [
        'Inspect changed files in each rename commit to see which models, tables, and views were refactored.',
      ],
      recommendedResearch: [
        `Inspect rename commits ${renameEv.slice(0, 2).map((e) => e.identifier).join(' and ')} to trace the conceptual pivot.`,
      ],
      chapterPotential: {
        format: 'comparative-evolution',
        placement: derivePlacement(renameScores, renameStatus),
        outline: [
          'Early experimental product terminology',
          'Key concept renames captured in git history',
          'How the stabilized vocabulary shapes the current codebase',
        ],
        readerTakeaway: `How ${repo.name}'s core concepts and naming evolved through verifiable git rename milestones.`,
      },
      relatedDiscoveryIds: [],
    });
  }

  // 2d. Deliberate Feature Removals Detector ("Deletion as a Feature", P0.1 — T03 / T21)
  const FEATURE_REMOVAL_REGEX = /^(remove|drop|delete|retire|sunset)\s+[a-z0-9]/i;
  const TRIVIAL_DELETION_NOISE =
    /\b(unused|dead code|console|debug|comment|whitespace|typo|duplicate|import|gem|dependency|warning|log|old test|spec|todo|margin|padding|border|style|blank line|trailing|unnecessary|extra|redundant|temporary|temp)\b/i;

  const gitStructuralDeletions = (dataset.gitArchive?.structuralDeletions ?? []).map((d) => ({
    sha: d.sha,
    shortSha: d.shortSha,
    url: d.url,
    date: d.date,
    author: d.author,
    subject: `${d.subject} (${d.deletedCount} files deleted${d.topSubsystems.length > 0 ? ` in ${d.topSubsystems[0]}` : ''})`,
  }));

  const deletionPool = [
    ...gitStructuralDeletions,
    ...[...(dataset.deletionCommits ?? []), ...(dataset.historicalCommits ?? [])]
      .map((c) => ({
        sha: c.sha,
        shortSha: c.sha.slice(0, 7),
        url: c.html_url,
        date: shortDate(c.commit.author?.date),
        author: c.author?.login ?? c.commit.author?.name,
        subject: c.commit.message.split('\n')[0]?.trim() ?? '',
      }))
      .filter(
        (c) =>
          Boolean(c.date) &&
          c.subject.length >= 14 &&
          c.subject.length <= 100 &&
          FEATURE_REMOVAL_REGEX.test(c.subject) &&
          !TRIVIAL_DELETION_NOISE.test(c.subject)
      ),
  ]
    .filter((c, idx, arr) => Boolean(c.date) && arr.findIndex((x) => x.sha === c.sha) === idx)
    .sort((a, b) => a.date!.localeCompare(b.date!));

  if (deletionPool.length >= 2) {
    const delEv: DiscoveryEvidenceItem[] = deletionPool.slice(0, 4).map((c) => ({
      id: `ev-del-${c.shortSha}`,
      sourceType: 'commit',
      identifier: `commit ${c.shortSha}`,
      url: c.url,
      date: c.date,
      author: c.author,
      summary: c.subject,
      role: 'direct',
      proves: `Commit ${c.shortSha} (${c.date}) explicitly removed a capability or component: "${cleanExcerpt(c.subject, 90)}".`,
      doesNotProve:
        'Removal commits prove the code was deleted, not whether the decision was driven by complexity, low usage, or a replacement strategy.',
    }));

    const delScores = buildScorecard({
      historicalSignificance: 5,
      technicalOrProductDepth: 4,
      evidenceStrength: delEv.length >= 3 ? 5 : 4,
      narrativePotential: 5,
      readerValue: 5,
      originality: 5,
      researchPotential: 5,
    });
    const delStatus = deriveLifecycleStatus(delScores);

    discoveries.push({
      id: nextId(),
      title: `Deletion as a Feature: Capabilities Deliberately Removed`,
      category: 'product_evolution',
      status: delStatus,
      editorialHypothesis: `${deletionPool.length} verified removal commits show that ${repo.name} actively pruned features and experiments rather than letting complexity accumulate.`,
      discoverySummary: `Identified ${deletionPool.length} deliberate removal commits including "${cleanExcerpt(deletionPool[0].subject, 80)}".`,
      whyItMatters:
        'Reading only HEAD hides everything a team tried and deliberately deleted; removal history reveals scope discipline and abandoned experiments.',
      evidence: delEv,
      evidenceLimitations: [
        'Without linked PR discussions or author essays, the exact product motivation behind each deletion remains Unknown.',
      ],
      scores: delScores,
      perspectiveRelevance: {
        developer: {
          relevant: true,
          angle: 'How removing unused or complex subsystems kept the codebase maintainable and focused.',
          score: 5,
        },
        product: {
          relevant: true,
          angle: 'How scope pruning and abandoning experiments clarified the core product experience.',
          score: 5,
        },
      },
      researchGaps: [
        'Trace the PR or commit diff for each removal to measure how many files and models were retired.',
      ],
      recommendedResearch: [
        `Inspect removal commits ${delEv.slice(0, 2).map((e) => e.identifier).join(' and ')} to verify what was retired.`,
      ],
      chapterPotential: {
        format: 'decision-analysis',
        placement: derivePlacement(delScores, delStatus),
        outline: [
          'Capabilities and experiments later removed from the codebase',
          'Evidence of deliberate scope pruning across git history',
          'What remains unknown about why each feature was retired',
        ],
        readerTakeaway: `What ${repo.name} chose to delete — revealing scope discipline that is invisible when reading only HEAD.`,
      },
      relatedDiscoveryIds: [],
    });
  }

  // 2e. Multi-Year Migrations & Rewrites Detector (P2 — T08: e.g. JS->TS, Python 2->3, Rust rewrite, ClickHouse)
  const MIGRATION_TITLE_REGEX =
    /\b(migrat(e|ing|ion)|rewrite|rewriting|convert(ing)?\s+.*\s+to\s+(typescript|ts|rust|go|python|react|rails|sql|postgres|clickhouse|esm|v\d)|port(ing)?\s+\S+\s+to|transition(ing)?\s+to|move\s+from\s+\S+\s+to|upgrade\s+to\s+v?\d|typescript|ts\s+migration)\b/i;
  const MIGRATION_NOISE_REGEX =
    /\b(schema\s+migration|db\s+migration|add\s+migration|generate\s+migration|migration\s+file|no\s+\S*\s*rewrite|bump|dependabot|lockfile|typo|lint|flake|changelog)\b/i;

  type MigrationCandidate = {
    id: string;
    sourceType: 'pull_request' | 'commit';
    identifier: string;
    url: string;
    date: string;
    author?: string;
    title: string;
    comments: number;
  };

  const migrationById = new Map<string, MigrationCandidate>();
  const addMigrationCandidate = (cand: MigrationCandidate) => {
    if (!cand.date || !MIGRATION_TITLE_REGEX.test(cand.title) || MIGRATION_NOISE_REGEX.test(cand.title)) {
      return;
    }
    if (!migrationById.has(cand.id)) {
      migrationById.set(cand.id, cand);
    }
  };

  for (const item of dataset.migrationEvidence ?? []) {
    addMigrationCandidate({
      id: `pr-${item.number}`,
      sourceType: 'pull_request',
      identifier: `PR #${item.number}`,
      url: item.html_url,
      date: shortDate(item.closed_at ?? item.created_at) ?? '',
      author: item.user?.login,
      title: item.title,
      comments: item.comments ?? 0,
    });
  }
  for (const pr of substantivePulls) {
    if (!pr.merged_at) continue;
    addMigrationCandidate({
      id: `pr-${pr.number}`,
      sourceType: 'pull_request',
      identifier: `PR #${pr.number}`,
      url: pr.html_url,
      date: shortDate(pr.merged_at ?? pr.created_at) ?? '',
      author: pr.user?.login,
      title: pr.title,
      comments: pr.comments ?? 0,
    });
  }
  for (const c of dataset.historicalCommits ?? []) {
    const subject = c.commit.message.split('\n')[0]?.trim() ?? '';
    addMigrationCandidate({
      id: `commit-${c.sha.slice(0, 7)}`,
      sourceType: 'commit',
      identifier: `commit ${c.sha.slice(0, 7)}`,
      url: c.html_url,
      date: shortDate(c.commit.author?.date) ?? '',
      author: c.author?.login ?? c.commit.author?.name,
      title: subject,
      comments: 0,
    });
  }

  const migrationCandidates = [...migrationById.values()].sort((a, b) =>
    a.date.localeCompare(b.date)
  );
  const migSpanDays =
    migrationCandidates.length >= 2
      ? Math.round(
          (Date.parse(migrationCandidates[migrationCandidates.length - 1].date) -
            Date.parse(migrationCandidates[0].date)) /
            86_400_000
        )
      : 0;
  const highDiscussionMigrations = migrationCandidates.filter((m) => m.comments >= 5).length;
  const gitLanguageShifts = dataset.gitArchive?.languageShifts ?? [];
  const hasQuantitativeShift = gitLanguageShifts.length > 0;

  if (
    hasQuantitativeShift ||
    (migrationCandidates.length >= 3 &&
      (migSpanDays >= 180 || highDiscussionMigrations >= 2))
  ) {
    // Select stratified milestones: earliest + highest-comment mid + latest
    const firstMig = migrationCandidates[0];
    const lastMig = migrationCandidates[migrationCandidates.length - 1];
    const middlePool = migrationCandidates
      .slice(1, -1)
      .sort((a, b) => b.comments - a.comments || a.date.localeCompare(b.date));
    const selectedMigs =
      migrationCandidates.length >= 2
        ? [firstMig, ...middlePool.slice(0, 2), lastMig].sort((a, b) =>
            a.date.localeCompare(b.date)
          )
        : migrationCandidates;

    const shiftEv: DiscoveryEvidenceItem[] = gitLanguageShifts.slice(0, 2).map((shift, idx) => ({
      id: `ev-mig-shift-${idx}`,
      sourceType: 'commit',
      identifier: `Git tree curve (${shift.startQuarter} → ${shift.endQuarter})`,
      url: repo.html_url,
      date: dataset.gitArchive?.latestCommitDate,
      summary: shift.summary,
      role: 'direct',
      proves: `Verified git ls-tree file-extension counts across ${dataset.gitArchive?.languageSnapshots.length ?? 2} chronological snapshots: ${shift.summary}`,
      doesNotProve:
        'File-extension ratios measure code migration progress quantitatively, not the internal engineering debates that initiated it.',
    }));

    const migEv: DiscoveryEvidenceItem[] = [
      ...shiftEv,
      ...selectedMigs.slice(0, Math.max(2, 4 - shiftEv.length)).map((m) => ({
        id: `ev-mig-${m.id}`,
        sourceType: m.sourceType,
        identifier: m.identifier,
        url: m.url,
        date: m.date,
        author: m.author,
        summary: `${cleanExcerpt(m.title, 110)}${m.comments > 0 ? ` (${m.comments} comments)` : ''}`,
        role: 'direct' as const,
        proves: `${m.identifier} (${m.date}) records a concrete migration or rewrite milestone in ${repo.name}.`,
        doesNotProve:
          'Individual migration PRs do not by themselves establish percentage completion or internal rollout friction.',
      })),
    ];

    const migSpanLabel = firstMig && lastMig
      ? `${firstMig.date.slice(0, 4)}–${lastMig.date.slice(0, 4)}`
      : `${gitLanguageShifts[0].startQuarter.slice(0, 4)}–${gitLanguageShifts[0].endQuarter.slice(0, 4)}`;
    const migScores = buildScorecard({
      historicalSignificance: migSpanDays >= 365 || hasQuantitativeShift ? 5 : 4,
      technicalOrProductDepth: 5,
      evidenceStrength: migEv.length >= 3 || hasQuantitativeShift ? 5 : 4,
      narrativePotential: 5,
      readerValue: 5,
      originality: 5,
      researchPotential: 5,
    });
    const migStatus = deriveLifecycleStatus(migScores);

    const leadShiftNote = gitLanguageShifts[0] ? ` Quantitative curve: ${gitLanguageShifts[0].summary}` : '';

    discoveries.push({
      id: nextId(),
      title: `Long-Running Migrations & Architectural Rewrites (${migSpanLabel})`,
      category: 'architectural_evolution',
      status: migStatus,
      editorialHypothesis: `Across ${migrationCandidates.length} observed migration milestones${hasQuantitativeShift ? ' and verified git tree snapshots' : ''} spanning ${migSpanLabel}, ${repo.name} executed incremental transitions rather than a single big-bang rewrite.${leadShiftNote}`,
      discoverySummary:
        firstMig && lastMig
          ? `Traced ${migrationCandidates.length} migration milestones from "${cleanExcerpt(firstMig.title, 70)}" (${firstMig.date}) to "${cleanExcerpt(lastMig.title, 70)}" (${lastMig.date}).${leadShiftNote}`
          : `Measured verified language/architecture shift across git tree snapshots: ${gitLanguageShifts[0].summary}`,
      whyItMatters:
        'Multi-year migrations reveal how engineering teams pay down architectural debt, adopt new languages or backends, and keep shipping while replacing core foundations.',
      evidence: migEv,
      evidenceLimitations: [
        hasQuantitativeShift
          ? 'Git ls-tree snapshots measure exact file-extension ratios over time; internal rollout friction and rejected migration tooling remain Unknown unless documented in linked threads.'
          : 'Observed PRs and commits prove migration milestones along the timeline, not percentage completion or internal rollout friction unless documented in linked threads.',
      ],
      scores: migScores,
      perspectiveRelevance: {
        developer: {
          relevant: true,
          angle: 'Incremental migration boundaries, dual-running compatibility layers, and rewrite trade-offs over time.',
          score: 5,
        },
        product: {
          relevant: true,
          angle: 'How long-running platform transitions unlock reliability and velocity without halting product delivery.',
          score: 4,
        },
      },
      researchGaps: [
        'Link migration checkpoints with RFCs or closing PR discussions to capture why specific intermediate strategies were chosen.',
      ],
      recommendedResearch: [
        migEv.length >= 2
          ? `Compare ${migEv[0].identifier} against ${migEv[migEv.length - 1].identifier} to trace how the migration strategy evolved.`
          : `Inspect ${migEv[0].identifier} to verify the migration curve.`,
      ],
      chapterPotential: {
        format: 'timeline',
        placement: derivePlacement(migScores, migStatus),
        outline: [
          firstMig
            ? `Earliest observed migration milestone (${firstMig.date})`
            : `Baseline snapshot (${gitLanguageShifts[0].startQuarter})`,
          hasQuantitativeShift
            ? `Quantitative transition curve (${gitLanguageShifts[0].fromExt} → ${gitLanguageShifts[0].toExt})`
            : 'Mid-transition pull requests and compatibility trade-offs',
          lastMig
            ? `Later migration phase (${lastMig.date}) and remaining unknowns`
            : `Latest snapshot (${gitLanguageShifts[0].endQuarter}) and remaining unknowns`,
        ],
        readerTakeaway: `How ${repo.name} navigated multi-phase migrations and rewrites across ${migSpanLabel} using verifiable git evidence.`,
      },
      relatedDiscoveryIds: [],
    });
  }

  // 2f. Incidents, Outages, Postmortems & Critical Regressions Detector (P2 — T09)
  const INCIDENT_TITLE_REGEX =
    /\b(postmortem|post-mortem|outage|incident|sev[0-3]|root\s+cause|data\s+loss|corruption|catastrophic|regression|memory\s+exhaustion|deadlock|revert\s+["']?.{8,})\b/i;
  const STRONG_INCIDENT_REGEX =
    /\b(postmortem|post-mortem|outage|sev[0-3]|root\s+cause|data\s+loss|corruption|catastrophic|deadlock|critical\s+regression)\b/i;
  const INCIDENT_NOISE_REGEX =
    /\b(incident\.io|new\s+integration|incident\s+response|incident\s+management|flake|flaky|ci\s+test|typo|lint|format|bump|dependabot|snapshot|readme|changelog|mock|storybook)\b/i;

  type IncidentCandidate = {
    id: string;
    sourceType: 'issue' | 'pull_request' | 'commit';
    identifier: string;
    url: string;
    date: string;
    author?: string;
    title: string;
    comments: number;
    isStrongSignal: boolean;
  };

  const incidentById = new Map<string, IncidentCandidate>();
  const addIncidentCandidate = (cand: IncidentCandidate) => {
    if (!cand.date || !INCIDENT_TITLE_REGEX.test(cand.title) || INCIDENT_NOISE_REGEX.test(cand.title)) {
      return;
    }
    if (!incidentById.has(cand.id)) {
      incidentById.set(cand.id, cand);
    }
  };

  for (const item of dataset.incidentEvidence ?? []) {
    const isPr = Boolean(item.pull_request);
    addIncidentCandidate({
      id: `${isPr ? 'pr' : 'iss'}-${item.number}`,
      sourceType: isPr ? 'pull_request' : 'issue',
      identifier: `${isPr ? 'PR' : 'Issue'} #${item.number}`,
      url: item.html_url,
      date: shortDate(item.created_at) ?? '',
      author: item.user?.login,
      title: item.title,
      comments: item.comments ?? 0,
      isStrongSignal: STRONG_INCIDENT_REGEX.test(item.title),
    });
  }
  for (const iss of substantiveIssues) {
    addIncidentCandidate({
      id: `iss-${iss.number}`,
      sourceType: 'issue',
      identifier: `Issue #${iss.number}`,
      url: iss.html_url,
      date: shortDate(iss.created_at) ?? '',
      author: iss.user?.login,
      title: iss.title,
      comments: iss.comments ?? 0,
      isStrongSignal: STRONG_INCIDENT_REGEX.test(iss.title),
    });
  }
  for (const pr of substantivePulls) {
    addIncidentCandidate({
      id: `pr-${pr.number}`,
      sourceType: 'pull_request',
      identifier: `PR #${pr.number}`,
      url: pr.html_url,
      date: shortDate(pr.merged_at ?? pr.created_at) ?? '',
      author: pr.user?.login,
      title: pr.title,
      comments: pr.comments ?? 0,
      isStrongSignal: STRONG_INCIDENT_REGEX.test(pr.title),
    });
  }

  const incidentCandidates = [...incidentById.values()].sort(
    (a, b) =>
      Number(b.isStrongSignal) - Number(a.isStrongSignal) ||
      b.comments - a.comments ||
      b.date.localeCompare(a.date)
  );
  const hasStrongIncidentAnchor = incidentCandidates.some(
    (c) => c.isStrongSignal || c.comments >= 5
  );

  if (incidentCandidates.length >= 2 && hasStrongIncidentAnchor) {
    const incEv: DiscoveryEvidenceItem[] = incidentCandidates.slice(0, 4).map((c) => ({
      id: `ev-inc-${c.id}`,
      sourceType: c.sourceType,
      identifier: c.identifier,
      url: c.url,
      date: c.date,
      author: c.author,
      summary: `${cleanExcerpt(c.title, 110)}${c.comments > 0 ? ` (${c.comments} comments)` : ''}`,
      role: 'direct',
      proves: `${c.identifier} (${c.date}) documents a public incident, regression, or revert in ${repo.name}.`,
      doesNotProve:
        'Public GitHub threads do not establish private production telemetry, customer impact, or internal SLA breaches unless explicitly reported.',
    }));

    const incScores = buildScorecard({
      historicalSignificance: 4,
      technicalOrProductDepth: 5,
      evidenceStrength: incEv.length >= 3 ? 5 : 4,
      narrativePotential: 5,
      readerValue: 5,
      originality: 5,
      researchPotential: 5,
    });
    const incStatus = deriveLifecycleStatus(incScores);

    discoveries.push({
      id: nextId(),
      title: `Incidents, Regressions & Production Hardening in ${repo.name}`,
      category: 'engineering_challenges',
      status: incStatus,
      editorialHypothesis: `${incidentCandidates.length} documented incidents, regressions, and high-signal reverts reveal where ${repo.name} encountered real failure modes and hardened its architecture in response.`,
      discoverySummary: `Identified ${incidentCandidates.length} incident/regression threads led by ${incidentCandidates[0].identifier}: "${cleanExcerpt(incidentCandidates[0].title, 80)}".`,
      whyItMatters:
        'Production failures, regressions, and reverts expose hidden invariants and often trigger the most durable reliability improvements in a codebase.',
      evidence: incEv,
      evidenceLimitations: [
        'Public issues and revert PRs document symptoms and code fixes visible in GitHub; private production telemetry, customer impact, and internal incident timelines remain Unknown unless published in a postmortem.',
      ],
      scores: incScores,
      perspectiveRelevance: {
        developer: {
          relevant: true,
          angle: 'Failure modes, root-cause investigations, revert boundaries, and defensive invariants added after regressions.',
          score: 5,
        },
        product: {
          relevant: true,
          angle: 'How reliability incidents and regressions shaped user trust, rollout safeguards, and operational maturity.',
          score: 4,
        },
      },
      researchGaps: [
        'Cross-reference incident issues with follow-up hardening PRs to distinguish immediate rollbacks from permanent structural fixes.',
      ],
      recommendedResearch: [
        `Inspect ${incEv.slice(0, 2).map((e) => e.identifier).join(' and ')} to verify the root cause and follow-up safeguards.`,
      ],
      chapterPotential: {
        format: 'engineering-case-study',
        placement: derivePlacement(incScores, incStatus),
        outline: [
          'Documented incidents, regressions, and high-signal reverts',
          'Engineering failure modes exposed by real-world operation',
          'What remains unknown outside public GitHub threads',
        ],
        readerTakeaway: `How ${repo.name} diagnosed failures, reverted risky changes, and hardened reliability under real-world pressure.`,
      },
      relatedDiscoveryIds: [],
    });
  }

  // 3. Paths Explored & Unshipped Proposals (closed unmerged PRs + T07 closing rationale comments)
  const closedUnmerged = substantivePulls.filter((p) => p.state === 'closed' && !p.merged_at);
  const closingCommentByPr = new Map(
    (dataset.closedUnmergedComments ?? []).map((c) => [c.parentNumber, c])
  );
  if (closedUnmerged.length >= 2) {
    const hasClosingRationale = closingCommentByPr.size > 0;
    const unshippedEv: DiscoveryEvidenceItem[] = closedUnmerged.slice(0, 4).map((pr) => {
      const closing = closingCommentByPr.get(pr.number);
      return {
        id: `ev-unshipped-${pr.number}`,
        sourceType: 'pull_request',
        identifier: `PR #${pr.number} (closed unmerged)`,
        url: closing ? closing.commentUrl : pr.html_url,
        date: closing ? shortDate(closing.date) : shortDate(pr.updated_at),
        author: closing ? closing.author : pr.user?.login,
        summary: closing
          ? `${pr.title} — Closing note (@${closing.author}): "${cleanExcerpt(closing.body, 140)}"`
          : pr.title,
        role: 'direct',
        proves: closing
          ? `PR #${pr.number} was closed without merging; @${closing.author} left a verbatim closing comment on ${shortDate(closing.date)}.`
          : `PR #${pr.number} was proposed and closed without merging.`,
        doesNotProve: closing
          ? 'A single closing comment captures the stated reason at closure, not private side discussions.'
          : 'Does not prove whether the idea was rejected, superseded by another PR, or abandoned by the author.',
      };
    });

    const scores = buildScorecard({
      historicalSignificance: 4,
      technicalOrProductDepth: hasClosingRationale ? 5 : 4,
      evidenceStrength: hasClosingRationale ? 5 : closedUnmerged.length >= 3 ? 4 : 3,
      narrativePotential: hasClosingRationale ? 5 : 4,
      readerValue: 5,
      originality: 5,
      researchPotential: 5,
    });
    const status = deriveLifecycleStatus(scores);

    discoveries.push({
      id: nextId(),
      title: `Rejected Proposals & Scope Boundaries in ${repo.name}`,
      category: 'technical_decisions',
      status,
      editorialHypothesis: hasClosingRationale
        ? `${closedUnmerged.length} substantive pull requests in ${repo.full_name} were closed without merging, with verbatim closing comments documenting why alternative approaches were declined or superseded.`
        : `${closedUnmerged.length} substantive pull requests in ${repo.full_name} were closed without merging — offering rare evidence of alternative designs that were explored, split, or set aside.`,
      discoverySummary: hasClosingRationale
        ? `Identified ${closedUnmerged.length} closed unmerged pull requests and captured ${closingCommentByPr.size} verbatim closing comment(s) explaining why proposals did not ship.`
        : `Identified ${closedUnmerged.length} closed unmerged pull requests including ${closedUnmerged.slice(0, 2).map((p) => `#${p.number}`).join(' and ')}.`,
      whyItMatters: 'Understanding what a project chose NOT to merge often teaches more about its architectural taste than reading merged code.',
      evidence: unshippedEv,
      evidenceLimitations: [
        hasClosingRationale
          ? 'Closing comments reflect the documented reason on GitHub; PRs without closing comments still leave exact rejection vs. superseding intent Unknown.'
          : 'PR closure status alone does not distinguish rejected proposals from superseded implementations; review comments must be inspected.',
      ],
      scores,
      perspectiveRelevance: {
        developer: {
          relevant: true,
          angle: 'Architectural boundaries and rejected implementation trade-offs.',
          score: 5,
        },
        product: {
          relevant: true,
          angle: 'Scope discipline — which proposed features or directions were declined.',
          score: 4,
        },
      },
      researchGaps: [
        'Verify whether any closed PR was superseded by a later merged PR.',
      ],
      recommendedResearch: [
        `Inspect closing comments on ${closedUnmerged.slice(0, 2).map((p) => `PR #${p.number}`).join(' and ')}.`,
      ],
      chapterPotential: {
        format: 'comparative-evolution',
        placement: derivePlacement(scores, status),
        outline: [
          'Why unmerged work is essential institutional memory',
          'Notable proposals that were closed without merging',
          'What remains unknown without full review-thread forensics',
        ],
        readerTakeaway: 'Every mature codebase is defined as much by what it declined to adopt as by what it shipped.',
      },
      relatedDiscoveryIds: [],
    });
  }

  // 4. Documented Origins & Architectural Identity (always grounded in README + repo structure)
  const originEvidence: DiscoveryEvidenceItem[] = [];
  if (readmeExcerpt) {
    originEvidence.push({
      id: 'ev-origin-readme',
      sourceType: 'readme',
      identifier: `${repo.full_name}#readme`,
      url: `${repo.html_url}#readme`,
      date: shortDate(repo.created_at),
      summary: understanding.documentedPurpose,
      role: 'direct',
      proves: `Documented purpose and framing presented by the project maintainers in README.`,
      doesNotProve: 'README reflects current framing and may differ from original day-one intent.',
    });
  }
  if (understanding.topLevelModules.length > 0) {
    originEvidence.push({
      id: 'ev-origin-modules',
      sourceType: 'directory',
      identifier: `Root modules (${understanding.topLevelModules.slice(0, 5).join(', ')})`,
      url: repo.html_url,
      summary: `Top-level codebase organization across ${understanding.topLevelModules.length} directories.`,
      role: 'supporting',
      proves: 'Current top-level structural separation of the repository.',
      doesNotProve: 'Does not prove how early versions were structured.',
    });
  }

  const originScores = buildScorecard({
    historicalSignificance: 4,
    technicalOrProductDepth: readmeExcerpt ? 4 : 2,
    evidenceStrength: originEvidence.length >= 2 ? 4 : originEvidence.length === 1 ? 3 : 1,
    narrativePotential: 4,
    readerValue: 4,
    originality: 3,
    researchPotential: 4,
  });
  const originStatus = deriveLifecycleStatus(originScores);

  discoveries.push({
    id: nextId(),
    title: `${repo.name}: Core Mission & ${repo.language ?? 'Module'} Architecture`,
    category: 'origins',
    status: originStatus,
    editorialHypothesis: `Created in ${yearOf(repo.created_at)}, ${repo.full_name} frames a concrete engineering problem in its README and reflects that scope across its top-level module structure.`,
    discoverySummary: understanding.documentedPurpose,
    whyItMatters: 'Anchoring a project in its documented problem space prevents reading later architectural complexity out of context.',
    evidence: originEvidence,
    evidenceLimitations: [
      'README reflects the repository as currently documented; earliest commits would be needed to verify original day-one framing.',
    ],
    scores: originScores,
    perspectiveRelevance: {
      developer: {
        relevant: true,
        angle: `How top-level modules (${understanding.topLevelModules.slice(0, 5).join(', ') || 'root'}) map to technical responsibilities.`,
        score: 4,
      },
      product: {
        relevant: true,
        angle: 'The documented user/developer problem the project exists to solve.',
        score: 5,
      },
    },
    researchGaps: ['Locate initial commit / v0.1 announcement to compare original vs. current scope.'],
    recommendedResearch: [`Inspect earliest git history of ${repo.full_name} for initial design notes.`],
    chapterPotential: {
      format: 'historical-narrative',
      placement: derivePlacement(originScores, originStatus),
      outline: [
        'Documented purpose and problem space',
        'How the repository structure organizes its core responsibilities',
        'What remains undocumented about day-one origins',
      ],
      readerTakeaway: `A grounded understanding of what ${repo.name} exists to solve and how its codebase is partitioned.`,
    },
    relatedDiscoveryIds: [],
  });

  // 4b. System Architecture, Manifest & Documentation Topology (Increment 1 + P1.3 proposals)
  const manifest = dataset.manifestSummary;
  const archDoc = dataset.architectureDoc;
  const docsEntries = dataset.docsEntries ?? [];
  const proposalEntries = dataset.proposalEntries ?? [];
  const hasRichArchSources =
    Boolean(archDoc) ||
    (Boolean(manifest) &&
      (manifest!.dependencies.length > 0 || manifest!.workspaces.length > 0)) ||
    docsEntries.length >= 2 ||
    proposalEntries.length >= 2;

  if (hasRichArchSources) {
    const archEv: DiscoveryEvidenceItem[] = [];
    if (manifest) {
      const parts = [
        manifest.workspaces.length > 0
          ? `workspaces: ${manifest.workspaces.slice(0, 5).join(', ')}`
          : null,
        manifest.dependencies.length > 0
          ? `key dependencies: ${manifest.dependencies.slice(0, 6).join(', ')}`
          : null,
        manifest.scripts.length > 0
          ? `build/test scripts: ${manifest.scripts.slice(0, 5).join(', ')}`
          : null,
      ].filter(Boolean);
      archEv.push({
        id: 'ev-manifest-root',
        sourceType: 'manifest',
        identifier: manifest.fileName,
        url: manifest.url,
        date: understanding.researchCoverage?.latestEvidenceDate,
        summary: parts.join(' · ') || `Root ${manifest.ecosystem} manifest.`,
        role: 'direct',
        proves: `${manifest.fileName} explicitly defines the repository's package boundaries, dependencies, and build toolchain.`,
        doesNotProve: 'Does not explain runtime control flow inside individual source files.',
      });
    }
    if (archDoc) {
      archEv.push({
        id: 'ev-arch-doc',
        sourceType: 'doc',
        identifier: archDoc.path,
        url: archDoc.url,
        date: understanding.researchCoverage?.latestEvidenceDate,
        summary: cleanExcerpt(archDoc.excerpt, 200),
        role: 'direct',
        proves: `${archDoc.path} documents contributor/architectural conventions directly in the repository.`,
        doesNotProve: 'Documentation may lag behind recent code refactors until verified against source files.',
      });
    }
    if (docsEntries.length > 0) {
      archEv.push({
        id: 'ev-docs-dir',
        sourceType: 'directory',
        identifier: `docs/ (${docsEntries.length} items)`,
        url: `${repo.html_url}/tree/${repo.default_branch}/docs`,
        summary: `Documented topics include: ${docsEntries.slice(0, 6).map((d) => d.name).join(', ')}.`,
        role: 'supporting',
        proves: 'Repository maintains dedicated technical documentation alongside source modules.',
        doesNotProve: 'Directory listing alone does not verify documentation completeness.',
      });
    }
    if (proposalEntries.length >= 2) {
      const proposalDirName = proposalEntries[0]?.path.split('/')[0] ?? 'proposals';
      archEv.push({
        id: 'ev-proposals-dir',
        sourceType: 'doc',
        identifier: `${proposalDirName}/ (${proposalEntries.length} specs)`,
        url: `${repo.html_url}/tree/${repo.default_branch}/${proposalDirName}`,
        date: understanding.researchCoverage?.latestEvidenceDate,
        summary: `Formal design proposals / ADRs / RFCs include: ${proposalEntries.slice(0, 5).map((p) => p.name).join(', ')}.`,
        role: 'direct',
        proves: `Repository uses a structured "${proposalDirName}/" process to record architectural proposals and design specs.`,
        doesNotProve: 'Listing proposal files alone does not establish which specs were implemented versus superseded.',
      });
    }

    const archDirectCount = archEv.filter((e) => e.role === 'direct').length;
    const archScores = buildScorecard({
      historicalSignificance: 3,
      technicalOrProductDepth: archDirectCount >= 2 ? 5 : 4,
      evidenceStrength: archDirectCount >= 2 ? 4 : 3,
      narrativePotential: 4,
      readerValue: 5,
      originality: 4,
      researchPotential: 5,
    });
    const archStatus = deriveLifecycleStatus(archScores);

    discoveries.push({
      id: nextId(),
      title: `${manifest?.ecosystem ? `${manifest.ecosystem.toUpperCase()} ` : ''}Dependencies & Module Boundaries in ${repo.name}`,
      category: 'architectural_evolution',
      status: archStatus,
      editorialHypothesis: `Inspecting ${archEv.map((e) => e.identifier).join(', ')} shows how ${repo.name} partitions its ${manifest?.ecosystem ?? 'codebase'} modules, manages dependencies, and structures developer workflows.`,
      discoverySummary: `Grounded architectural map combining ${archEv.map((e) => e.identifier).join(' + ')}.`,
      whyItMatters:
        'Understanding module boundaries, workspace layout, and core dependencies gives readers a concrete mental model before diving into individual PRs or issues.',
      evidence: archEv,
      evidenceLimitations: [
        'Root manifest and top-level docs establish module/dependency boundaries, not function-level execution traces.',
      ],
      scores: archScores,
      perspectiveRelevance: {
        developer: {
          relevant: true,
          angle: manifest?.workspaces.length
            ? `Monorepo/workspace layout (${manifest.workspaces.slice(0, 4).join(', ')}) and dependency boundaries in ${manifest.fileName}.`
            : `Core dependency graph and build/test conventions documented in ${archEv[0]?.identifier ?? 'repository docs'}.`,
          score: 5,
        },
        product: {
          relevant: true,
          angle: 'How modular packaging and documented architecture enable contributors and ecosystem integrations.',
          score: 4,
        },
      },
      researchGaps: [
        'Inspect entry-point source files inside primary modules to trace runtime data flow.',
      ],
      recommendedResearch: [
        `Review ${archEv[0]?.identifier ?? 'root manifest'} alongside primary module directories (${understanding.topLevelModules.slice(0, 4).join(', ')}).`,
      ],
      chapterPotential: {
        format: 'architectural-investigation',
        placement: derivePlacement(archScores, archStatus),
        outline: [
          'Core module topology and workspace boundaries',
          'Key external dependencies and toolchain scripts',
          'Documented architectural conventions and unknowns',
        ],
        readerTakeaway: `How ${repo.name} is organized under the hood — its modules, dependencies, and build structure.`,
      },
      relatedDiscoveryIds: [],
    });
  }

  // 5. Collective Stewardship & Community Discussions (P1.1: enriched with real anchor discussion comments)
  const topDebatedIssues = substantiveIssues.filter((i) => i.comments >= 10).slice(0, 3);
  const anchorDiscussions = dataset.anchorDiscussions ?? [];
  if (contributors.length >= 3 && (topDebatedIssues.length >= 1 || anchorDiscussions.length >= 1)) {
    const quoteEv: DiscoveryEvidenceItem[] = anchorDiscussions.slice(0, 3).map((d, idx) => ({
      id: `ev-comm-quote-${d.parentNumber}-${idx}`,
      sourceType: d.parentType,
      identifier: `${d.parentType === 'pull_request' ? 'PR' : 'Issue'} #${d.parentNumber} comment`,
      url: d.commentUrl,
      date: shortDate(d.date),
      author: d.author,
      summary: cleanExcerpt(d.body, 180),
      role: 'direct',
      proves: `Verbatim public comment by @${d.author} on "${cleanExcerpt(d.parentTitle, 64)}" (${shortDate(d.date)}).`,
      doesNotProve: 'Single comment captures one contributor perspective rather than full team consensus.',
    }));

    const commEv: DiscoveryEvidenceItem[] = [
      ...quoteEv,
      ...topDebatedIssues.slice(0, Math.max(1, 3 - quoteEv.length)).map((iss) => ({
        id: `ev-comm-iss-${iss.number}`,
        sourceType: 'issue' as const,
        identifier: `Issue #${iss.number}`,
        url: iss.html_url,
        date: shortDate(iss.updated_at),
        author: iss.user?.login,
        summary: `${iss.title} (${iss.comments} comments)`,
        role: 'direct' as const,
        proves: `Sustained public discussion (${iss.comments} comments) on Issue #${iss.number}.`,
        doesNotProve: 'Comment volume indicates engagement, not consensus or conflict severity.',
      })),
      {
        id: `ev-comm-contrib`,
        sourceType: 'contributor',
        identifier: `${contributors.length} sampled public contributors`,
        url: `${repo.html_url}/graphs/contributors`,
        summary: `Observed public contributors including ${contributors.slice(0, 4).map((c) => `@${c.login}`).join(', ')}.`,
        role: 'supporting',
        proves: 'Collective public participation across multiple contributors.',
        doesNotProve: 'Commit count never measures individual impact or review quality.',
      },
    ];

    const commScores = buildScorecard({
      historicalSignificance: 4,
      technicalOrProductDepth: quoteEv.length > 0 ? 4 : 3,
      evidenceStrength: quoteEv.length >= 2 ? 5 : 4,
      narrativePotential: quoteEv.length > 0 ? 5 : 4,
      readerValue: 4,
      originality: 4,
      researchPotential: 4,
    });
    const commStatus = deriveLifecycleStatus(commScores);
    const leadIssueComments = topDebatedIssues[0]?.comments;

    discoveries.push({
      id: nextId(),
      title: `Engineering Debates & Maintainer Decisions in ${repo.name}`,
      category: 'community_collaboration',
      status: commStatus,
      editorialHypothesis: leadIssueComments
        ? `Public threads with ${leadIssueComments}+ comments alongside ${contributors.length}+ observed contributors illustrate how decisions in ${repo.name} are negotiated in the open.`
        : `Verbatim discussion excerpts across anchor threads and ${contributors.length}+ observed contributors illustrate how decisions in ${repo.name} are negotiated in the open.`,
      discoverySummary:
        quoteEv.length > 0
          ? `Captured ${quoteEv.length} verbatim contributor comments from anchor threads alongside ${topDebatedIssues.length} high-discussion issues.`
          : `Highlighted ${topDebatedIssues.length} high-discussion issues alongside public contributor stewardship.`,
      whyItMatters: 'Open-source software is shaped as much by public review and disagreement as by individual commits.',
      evidence: commEv,
      evidenceLimitations: [
        quoteEv.length > 0
          ? `Sampled ${quoteEv.length} substantive non-bot comments from anchor threads; full GitHub Discussions require GraphQL.`
          : 'GitHub Discussions and code-review comment bodies are not fetched in unauthenticated REST mode.',
      ],
      scores: commScores,
      perspectiveRelevance: {
        developer: { relevant: true, angle: 'Technical review dynamics and how complex edge cases surface in public threads.', score: 4 },
        product: { relevant: true, angle: 'How user feedback and community requests influence product direction.', score: 5 },
      },
      researchGaps: ['Fetch GitHub Discussions via GraphQL when authenticated.'],
      recommendedResearch: [
        topDebatedIssues[0]
          ? `Review full thread on Issue #${topDebatedIssues[0].number}.`
          : `Review full discussion thread on ${quoteEv[0]?.identifier ?? 'anchor PR'}.`,
      ],
      chapterPotential: {
        format: 'community-history',
        placement: derivePlacement(commScores, commStatus),
        outline: [
          'High-engagement public discussions',
          'Collective stewardship beyond commit counts',
          'Open questions still being negotiated',
        ],
        readerTakeaway: `How ${repo.name} uses public threads to test ideas and negotiate trade-offs.`,
      },
      relatedDiscoveryIds: [],
    });
  }

  // =========================================================================
  // Archetype-Aware Deep-Dive Chapters for Solo Services & Constrained Systems
  // (Ensures small/solo repos like Java APIs or challenges become rich 4-chapter books)
  // =========================================================================
  const archetype = classifyRepositoryArchetype(dataset);
  const stack = dataset.stackInspection;

  // Archetype #7: Curated Study Library / PDF Collection / Awesome List
  if (archetype.id === 'curated_collection') {
    const allTreeFiles = Array.from(
      new Set([
        ...(stack?.treePaths ?? []),
        ...topLevelEntries.filter((e) => e.type === 'file').map((e) => e.name),
      ])
    );
    const assetFiles = allTreeFiles.filter((p) => /\.(pdf|epub|mobi|djvu|md)$/i.test(p) && !/^readme\.md$/i.test(p));
    const formats = Array.from(
      new Set(
        assetFiles
          .map((p) => p.split('.').pop()?.toUpperCase())
          .filter((ext): ext is string => Boolean(ext))
      )
    );
    const folders = Array.from(
      new Set(
        assetFiles
          .map((p) => (p.includes('/') ? p.split('/')[0]! : 'root'))
      )
    );
    const catalogEv: DiscoveryEvidenceItem[] = assetFiles.slice(0, 8).map((filePath, idx) => ({
      id: `ev-collection-${idx}`,
      sourceType: 'doc',
      identifier: filePath.split('/').pop() ?? filePath,
      url: `${repo.html_url}/blob/${repo.default_branch}/${encodeURI(filePath)}`,
      summary: filePath.includes('/')
        ? `${filePath.split('/')[0]} · ${filePath.split('/').pop()}`
        : filePath,
      role: 'direct',
      proves: `Curated reference item present at ${filePath}.`,
      doesNotProve: 'Full text contents inside binary documents.',
    }));

    // Field Guide / Awesome-List README parser: extracts real curated sections & links from README.md
    if (dataset.readme && dataset.readme.length > 80) {
      const lines = dataset.readme.split(/\r?\n/);
      const sections: Array<{
        heading: string;
        items: Array<{ label: string; url: string; note: string }>;
      }> = [];
      let currentHeading = '';
      let currentItems: Array<{ label: string; url: string; note: string }> = [];

      const flushSection = () => {
        if (currentHeading && currentItems.length >= 2) {
          sections.push({ heading: currentHeading, items: currentItems });
        }
        currentItems = [];
      };

      for (const rawLine of lines) {
        const headingMatch = rawLine.match(/^#{2,3}\s+(.+)$/);
        if (headingMatch) {
          flushSection();
          const cleanedHeading = headingMatch[1]!
            .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
            .replace(/[`*_~]/g, '')
            .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
            .trim();
          if (
            cleanedHeading.length >= 3 &&
            !/^(contents?|table of contents|contributing|license|acknowledgments?)$/i.test(
              cleanedHeading
            )
          ) {
            currentHeading = cleanedHeading;
          } else {
            currentHeading = '';
          }
          continue;
        }
        if (!currentHeading) continue;
        const linkMatch = rawLine.match(
          /^\s*[-*]\s+\[([^\]]{2,80})\]\((https?:\/\/[^)\s]+)\)(?:\s*[-–—:]\s*(.+))?/
        );
        if (linkMatch) {
          const label = linkMatch[1]!.trim();
          const url = linkMatch[2]!.trim();
          const note = (linkMatch[3] ?? '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').trim();
          currentItems.push({ label, url, note });
        }
      }
      flushSection();

      const topSections = sections
        .sort((a, b) => b.items.length - a.items.length)
        .slice(0, 4);

      for (const sec of topSections) {
        const secScores = buildScorecard({
          historicalSignificance: 3,
          technicalOrProductDepth: 4,
          evidenceStrength: 5,
          narrativePotential: 4,
          readerValue: 5,
          originality: 4,
          researchPotential: 3,
        });
        const secStatus = deriveLifecycleStatus(secScores);
        const topLinks = sec.items.slice(0, 6);
        const secEv: DiscoveryEvidenceItem[] = topLinks.map((item, idx) => ({
          id: `ev-awesome-${sec.heading.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${idx}`,
          sourceType: 'doc',
          identifier: item.label,
          url: item.url,
          summary: item.note ? `${item.label} — ${item.note.slice(0, 140)}` : item.label,
          role: 'direct',
          proves: `Curated entry listed under "${sec.heading}" in ${repo.name} README.md.`,
          doesNotProve: 'Long-term maintenance status of the external linked project.',
        }));
        const sampleNames = topLinks
          .slice(0, 4)
          .map((i) => i.label)
          .join(', ');
        discoveries.push({
          id: nextId(),
          title: `${sec.heading}: Curated Field Guide`,
          category: 'architectural_evolution',
          status: secStatus,
          editorialHypothesis: `Under "${sec.heading}", ${repo.name} curates ${sec.items.length} vetted resource(s) — including ${sampleNames} — helping readers navigate this pillar of the ecosystem without trial-and-error.`,
          discoverySummary: `Parsed ${sec.items.length} curated links under "${sec.heading}" directly from ${repo.name}/README.md.`,
          whyItMatters: `Curated field-guide sections compress dozens of community recommendations into one structured reference for "${sec.heading}".`,
          evidence: secEv,
          evidenceLimitations: [
            'Summaries are extracted directly from the curated README entries; external linked repositories were not cloned individually.',
          ],
          scores: secScores,
          perspectiveRelevance: {
            developer: {
              relevant: true,
              angle: `Direct map of ${sec.items.length} curated tools/resources for ${sec.heading} (${sampleNames}).`,
              score: 5,
            },
            product: {
              relevant: true,
              angle: `Ecosystem overview of what practitioners rely on for ${sec.heading}.`,
              score: 4,
            },
          },
          researchGaps: [],
          recommendedResearch: [],
          chapterPotential: {
            format: 'technical-deep-dive',
            placement: derivePlacement(secScores, secStatus),
            outline: topLinks.slice(0, 4).map((i) => (i.note ? `${i.label}: ${i.note.slice(0, 90)}` : i.label)),
            readerTakeaway: `Standout resources for ${sec.heading} inside ${repo.name}: ${sampleNames}.`,
          },
          relatedDiscoveryIds: [],
        });
      }
    }

    if (catalogEv.length > 0) {
      const catScores = buildScorecard({
        historicalSignificance: 3,
        technicalOrProductDepth: 4,
        evidenceStrength: 5,
        narrativePotential: 4,
        readerValue: 5,
        originality: 4,
        researchPotential: 3,
      });
      const catStatus = deriveLifecycleStatus(catScores);
      discoveries.push({
        id: nextId(),
        title: `Curated Library & Reading Catalog in ${repo.name}`,
        category: 'architectural_evolution',
        status: catStatus,
        editorialHypothesis: `${repo.name} curates ${assetFiles.length} reference item(s) (${formats.join(', ') || 'Markdown'}) organized across ${folders.slice(0, 5).join(', ') || 'its root catalog'}.`,
        discoverySummary: `Indexed ${assetFiles.length} curated reading resource(s) across ${folders.length} shelf group(s).`,
        whyItMatters:
          'Curated study repositories organize high-signal reading material so learners can follow a structured path instead of searching from scratch.',
        evidence: catalogEv,
        evidenceLimitations: [
          'Catalog metadata reflects file names and directory structure in the repository; contents inside binary PDFs/eBooks are not parsed server-side.',
        ],
        scores: catScores,
        perspectiveRelevance: {
          developer: {
            relevant: true,
            angle: `Direct index of ${assetFiles.length} curated technical reference(s) (${formats.join(', ') || 'docs'}).`,
            score: 5,
          },
          product: {
            relevant: true,
            angle: `How ${repo.name} structures a personal learning library for rapid discovery.`,
            score: 4,
          },
        },
        researchGaps: ['Add short personal reading notes or difficulty tags per book in README.md.'],
        recommendedResearch: ['Group references by foundational vs. advanced study tracks.'],
        chapterPotential: {
          format: 'technical-deep-dive',
          placement: derivePlacement(catScores, catStatus),
          outline: [
            'Curated Catalog & Thematic Organization',
            'Study Roadmap & How to Navigate This Collection',
            `Formats included: ${formats.join(', ') || 'Markdown'} (${assetFiles.length} items)`,
          ],
          readerTakeaway: `How to navigate the ${assetFiles.length} curated study resource(s) inside ${repo.name}.`,
        },
        relatedDiscoveryIds: [],
      });
    }
  }

  // Archetype #10: Agent Skills & Plugin Registry
  if (archetype.id === 'skills_or_plugin_registry') {
    const allPaths = Array.from(
      new Set([
        ...(stack?.treePaths ?? []),
        ...topLevelEntries.map((e) => e.name),
      ])
    );
    const skillFiles = allPaths.filter((p) => /(^|\/)(SKILL\.md|plugin\.json)$/i.test(p));
    const skillDirs = Array.from(
      new Set(
        allPaths
          .filter((p) => /(^|\/)(skills|plugins|prompts)\/[^/]+/i.test(p))
          .map((p) => p.split('/').slice(0, 2).join('/'))
      )
    );
    const ev: DiscoveryEvidenceItem[] = (skillFiles.length > 0 ? skillFiles : skillDirs)
      .slice(0, 8)
      .map((path, idx) => ({
        id: `ev-skill-${idx}`,
        sourceType: 'doc',
        identifier: path,
        url: `${repo.html_url}/blob/${repo.default_branch}/${encodeURI(path)}`,
        summary: `Reusable skill/plugin module at ${path}`,
        role: 'direct',
        proves: `Verified registry entry at ${path}.`,
        doesNotProve: 'Runtime prompt evaluation quality across all agent models.',
      }));

    if (ev.length > 0) {
      const scores = buildScorecard({
        historicalSignificance: 4,
        technicalOrProductDepth: 4,
        evidenceStrength: 5,
        narrativePotential: 4,
        readerValue: 5,
        originality: 4,
        researchPotential: 4,
      });
      const status = deriveLifecycleStatus(scores);
      discoveries.push({
        id: nextId(),
        title: `Skills & Plugin Registry Architecture in ${repo.name}`,
        category: 'architectural_evolution',
        status,
        editorialHypothesis: `${repo.name} organizes ${Math.max(skillFiles.length, skillDirs.length)} reusable skill/plugin module(s) with structured discovery conventions for AI coding agents.`,
        discoverySummary: `Indexed ${skillFiles.length} manifest(s) and ${skillDirs.length} modular skill/plugin directories.`,
        whyItMatters:
          'Well-structured skill registries turn ad-hoc prompts into versioned, composable engineering capabilities shared across teams and agents.',
        evidence: ev,
        evidenceLimitations: [
          'Static registry inspection verifies directory topology and manifest files without executing agent sessions.',
        ],
        scores,
        perspectiveRelevance: {
          developer: {
            relevant: true,
            angle: `Anatomy of ${Math.max(skillFiles.length, skillDirs.length)} reusable skill/plugin entries and how agents load them.`,
            score: 5,
          },
          product: {
            relevant: true,
            angle: `How ${repo.name} packages domain expertise into portable workflows.`,
            score: 4,
          },
        },
        researchGaps: ['Benchmark skill trigger accuracy across multiple agent runtimes.'],
        recommendedResearch: ['Inspect individual SKILL.md contracts and tool permissions.'],
        chapterPotential: {
          format: 'technical-deep-dive',
          placement: derivePlacement(scores, status),
          outline: [
            'Registry Taxonomy & Directory Conventions',
            'Anatomy of a Reusable Skill / Plugin Manifest',
            'Agent Compatibility & Composition Patterns',
          ],
          readerTakeaway: `How ${repo.name} structures reusable agent skills and plugin workflows.`,
        },
        relatedDiscoveryIds: [],
      });
    }
  }

  // Archetype #8 (AI Agent Harness) & #9 (Systems Engine) also get deep stack & build chapters!
  if (
    (archetype.id === 'solo_service' ||
      archetype.id === 'constrained_system' ||
      archetype.id === 'ai_agent_harness' ||
      archetype.id === 'systems_engine') &&
    stack
  ) {
    // 1) Layered Architecture, Stack & Integration Technique (Part I)
    const layerParts: string[] = [];
    if (stack.layers.controllers.length > 0) {
      layerParts.push(
        `Controllers (${stack.layers.controllers.map((p) => p.split('/').pop()).slice(0, 3).join(', ')})`
      );
    }
    if (stack.layers.services.length > 0) {
      layerParts.push(
        `Services (${stack.layers.services.map((p) => p.split('/').pop()).slice(0, 3).join(', ')})`
      );
    }
    if (stack.layers.clients.length > 0) {
      layerParts.push(
        `External Clients (${stack.layers.clients.map((p) => p.split('/').pop()).slice(0, 3).join(', ')})`
      );
    }
    if (stack.layers.models.length > 0) {
      layerParts.push(
        `Models/DTOs (${stack.layers.models.map((p) => p.split('/').pop()).slice(0, 3).join(', ')})`
      );
    }
    if (stack.testFiles.length > 0) {
      layerParts.push(
        `Tests (${stack.testFiles.map((p) => p.split('/').pop()).slice(0, 3).join(', ')})`
      );
    }

    const existingGenericArchIdx = discoveries.findIndex(
      (d) =>
        d.title.includes('Dependencies & Module Boundaries') ||
        d.title.startsWith('System Architecture, Dependencies')
    );

    if (layerParts.length > 0 || stack.frameworks.length > 0 || stack.docker.hasDockerfile) {
      if (existingGenericArchIdx >= 0) {
        discoveries.splice(existingGenericArchIdx, 1);
      }
      const archEv: DiscoveryEvidenceItem[] = [];
      if (dataset.manifestSummary) {
        archEv.push({
          id: 'ev-solo-manifest',
          sourceType: 'manifest',
          identifier: dataset.manifestSummary.fileName,
          url: dataset.manifestSummary.url,
          summary: `${stack.runtimeVersion ? `${stack.runtimeVersion} · ` : ''}${stack.frameworks.join(', ') || dataset.manifestSummary.ecosystem} · dependencies: ${dataset.manifestSummary.dependencies.slice(0, 6).join(', ') || 'standard library'}`,
          role: 'direct',
          proves: `Verified runtime stack and dependencies declared in ${dataset.manifestSummary.fileName}.`,
          doesNotProve: 'Runtime performance under production load.',
        });
      }
      if (layerParts.length > 0) {
        archEv.push({
          id: 'ev-solo-layers',
          sourceType: 'directory',
          identifier: `src/ (${stack.treePaths.length} files)`,
          url: `${repo.html_url}/tree/${repo.default_branch}`,
          summary: layerParts.join(' → '),
          role: 'direct',
          proves: 'Observed source code partitioning across application layers.',
          doesNotProve: 'Internal method-level coupling.',
        });
      }
      if (stack.docker.hasDockerfile || stack.docker.hasCompose) {
        archEv.push({
          id: 'ev-solo-docker',
          sourceType: 'manifest',
          identifier: stack.docker.hasCompose ? 'docker-compose.yml' : 'Dockerfile',
          url: `${repo.html_url}/blob/${repo.default_branch}/${stack.docker.hasCompose ? 'docker-compose.yml' : 'Dockerfile'}`,
          summary: `${stack.docker.baseImage ? `Base image ${stack.docker.baseImage}` : 'Containerized'}${stack.docker.exposedPorts.length ? ` · port ${stack.docker.exposedPorts.join(', ')}` : ''}${stack.docker.resourceLimitSummary ? ` · ${stack.docker.resourceLimitSummary}` : ''}`,
          role: 'supporting',
          proves: 'Reproducible containerized packaging and runtime topology.',
          doesNotProve: 'Production orchestration or autoscaling.',
        });
      }

      const soloArchScores = buildScorecard({
        historicalSignificance: 4,
        technicalOrProductDepth: 5,
        evidenceStrength: archEv.length >= 2 ? 5 : 4,
        narrativePotential: 4,
        readerValue: 5,
        originality: 4,
        researchPotential: 4,
      });
      const soloArchStatus = deriveLifecycleStatus(soloArchScores);

      const endpointSummary =
        stack.detectedEndpoints.length > 0
          ? ` Exposes ${stack.detectedEndpoints.slice(0, 3).join(', ')}.`
          : '';
      const clientSummary =
        stack.httpClients.length > 0
          ? ` External integration uses ${stack.httpClients.join(', ')}.`
          : '';

      discoveries.push({
        id: nextId(),
        title: `Layered Architecture, Stack & API Contract in ${repo.name}`,
        category: 'architectural_evolution',
        status: soloArchStatus,
        editorialHypothesis: `${repo.name} implements a ${stack.frameworks[0] ?? repo.language ?? 'focused'} service structured across ${layerParts.slice(0, 3).join(', ') || 'its source modules'}.${endpointSummary}${clientSummary}`,
        discoverySummary: `Mapped ${stack.treePaths.length} repository files, ${stack.frameworks.length} framework(s), and ${stack.detectedEndpoints.length} endpoint(s).`,
        whyItMatters:
          'Understanding the exact stack, HTTP client choice, and layered boundaries explains how requests flow end-to-end from API contract to external dependencies.',
        evidence: archEv,
        evidenceLimitations: [
          `Static inspection covered ${stack.inspectedFiles.length} key source file(s), root manifest, and container config; runtime profiling requires live execution.`,
        ],
        scores: soloArchScores,
        perspectiveRelevance: {
          developer: {
            relevant: true,
            angle: `Concrete module map (${layerParts.slice(0, 3).join(' · ') || 'src/'}) and integration primitives (${stack.httpClients.join(', ') || stack.frameworks.join(', ') || repo.language || 'core stack'}).`,
            score: 5,
          },
          product: {
            relevant: true,
            angle: `How ${repo.name} delivers its API contract${stack.hasOpenApiDocs ? ' with interactive Swagger/OpenAPI docs' : ''} and local Docker setup.`,
            score: 4,
          },
        },
        researchGaps: ['Inspect full test assertions and runtime configuration profiles.'],
        recommendedResearch: ['Review request/response DTOs and external API error mapping.'],
        chapterPotential: {
          format: 'technical-deep-dive',
          placement: derivePlacement(soloArchScores, soloArchStatus),
          outline: [
            `Stack & Runtime: ${[stack.runtimeVersion, ...stack.frameworks].filter(Boolean).join(' · ') || repo.language || 'Source'}`,
            `Layers: ${layerParts.slice(0, 4).join(' → ') || 'Root source layout'}`,
            `API & Packaging: ${stack.detectedEndpoints.slice(0, 2).join(', ') || 'Service entrypoint'}${stack.docker.hasCompose ? ' · Docker Compose' : ''}`,
          ],
          readerTakeaway: `How ${repo.name} structures its layers, API contract, and external integration.`,
        },
        relatedDiscoveryIds: [],
      });
    }

    // 2) Build Journey Across Commits (Part II — turns solo commit history into a chronological story)
    const hasEvolutionAlready = discoveries.some(
      (d) => d.category === 'product_evolution' || d.category === 'feature_histories'
    );
    const substantiveSoloCommits = commits
      .filter((c) => {
        const msg = (c.commit.message ?? '').split('\n')[0]?.trim() ?? '';
        return msg.length >= 6 && !/^merge /i.test(msg);
      })
      .slice()
      .reverse(); // chronological oldest -> newest

    if (!hasEvolutionAlready && substantiveSoloCommits.length >= 3) {
      const sampled =
        substantiveSoloCommits.length <= 5
          ? substantiveSoloCommits
          : [
              substantiveSoloCommits[0]!,
              substantiveSoloCommits[Math.floor(substantiveSoloCommits.length * 0.25)]!,
              substantiveSoloCommits[Math.floor(substantiveSoloCommits.length * 0.5)]!,
              substantiveSoloCommits[Math.floor(substantiveSoloCommits.length * 0.75)]!,
              substantiveSoloCommits[substantiveSoloCommits.length - 1]!,
            ];

      const commitEv: DiscoveryEvidenceItem[] = sampled.map((c, idx) => {
        const subject = (c.commit.message ?? '').split('\n')[0]?.trim() ?? 'commit';
        return {
          id: `ev-solo-commit-${idx}-${c.sha.slice(0, 7)}`,
          sourceType: 'commit',
          identifier: `commit ${c.sha.slice(0, 7)}`,
          url: c.html_url,
          date: shortDate(c.commit.author?.date),
          author: c.author?.login ?? c.commit.author?.name,
          summary: cleanExcerpt(subject, 120),
          role: 'direct',
          proves: `Verified build milestone on ${shortDate(c.commit.author?.date) ?? 'recorded date'}.`,
          doesNotProve: 'Uncommitted local experiments.',
        };
      });

      const journeyScores = buildScorecard({
        historicalSignificance: 4,
        technicalOrProductDepth: 4,
        evidenceStrength: 5,
        narrativePotential: 4,
        readerValue: 4,
        originality: 4,
        researchPotential: 3,
      });
      const journeyStatus = deriveLifecycleStatus(journeyScores);

      discoveries.push({
        id: nextId(),
        title: `Build Journey: How ${repo.name} Was Constructed`,
        category: 'product_evolution',
        status: journeyStatus,
        editorialHypothesis: `Across ${commits.length} commits, ${repo.name} progressed from initial scaffolding to API integration, testing, and container packaging.`,
        discoverySummary: `Chronological trace of ${sampled.length} verified commits out of ${commits.length} total commits.`,
        whyItMatters:
          'Even in solo or interview repositories with zero pull requests, the commit sequence reveals the engineer’s problem-solving order and iteration priorities.',
        evidence: commitEv,
        evidenceLimitations: [
          'Commit messages reflect checkpoints chosen by the author and may omit intermediate local refactors.',
        ],
        scores: journeyScores,
        perspectiveRelevance: {
          developer: {
            relevant: true,
            angle: 'Step-by-step engineering progression from project skeleton to working service and tests.',
            score: 4,
          },
          product: {
            relevant: true,
            angle: 'Delivery cadence and how core requirements were prioritized over time.',
            score: 4,
          },
        },
        researchGaps: ['Inspect full commit diffs for line-level refactoring history.'],
        recommendedResearch: ['Compare earliest commit against final HEAD to measure scope growth.'],
        chapterPotential: {
          format: 'historical-narrative',
          placement: derivePlacement(journeyScores, journeyStatus),
          outline: sampled.slice(0, 3).map((c) => {
            const subject = (c.commit.message ?? '').split('\n')[0]?.trim() ?? 'commit';
            return `${shortDate(c.commit.author?.date) ?? ''} · ${cleanExcerpt(subject, 75)}`;
          }),
          readerTakeaway: `How ${repo.name} was built step-by-step across ${commits.length} verified commits.`,
        },
        relatedDiscoveryIds: [],
      });
    }

    // 3) Engineering Review: Strengths & Improvement Opportunities (Part IV — Senior Engineer Audit)
    if (stack.findings.length >= 2) {
      const strengths = stack.findings.filter((f) => f.kind === 'strength');
      const opportunities = stack.findings.filter((f) => f.kind === 'opportunity');

      const reviewEv: DiscoveryEvidenceItem[] = stack.findings.slice(0, 5).map((f, idx) => ({
        id: `ev-solo-review-${idx}`,
        sourceType: 'doc',
        identifier: f.evidenceFile ? f.evidenceFile.split('/').pop() ?? f.evidenceFile : f.area,
        url: f.evidenceFile
          ? `${repo.html_url}/blob/${repo.default_branch}/${f.evidenceFile}`
          : repo.html_url,
        summary: `${f.kind === 'strength' ? 'Strength' : 'Opportunity'}: ${f.titleEn} — ${f.detailEn}`,
        role: 'direct',
        proves: f.detailEn,
        doesNotProve: 'Runtime production metrics or private requirements outside the repository.',
      }));

      const reviewScores = buildScorecard({
        historicalSignificance: 4,
        technicalOrProductDepth: 5,
        evidenceStrength: 5,
        narrativePotential: 5,
        readerValue: 5,
        originality: 5,
        researchPotential: 4,
      });
      const reviewStatus = deriveLifecycleStatus(reviewScores);

      const oppHeadline =
        opportunities.length > 0
          ? opportunities.slice(0, 3).map((o) => o.titleEn).join('; ')
          : 'Core engineering baselines verified across inspected files';

      discoveries.push({
        id: nextId(),
        title: `Engineering Review: Strengths & Improvement Opportunities`,
        category: 'engineering_challenges',
        status: reviewStatus,
        editorialHypothesis: `Static inspection of ${repo.name} verified ${strengths.length} solid engineering practice(s) and surfaced ${opportunities.length} concrete improvement area(s): ${oppHeadline}.`,
        discoverySummary: `Deterministic Senior-Engineer checklist across resilience, performance, validation, testing, and Docker operations.`,
        whyItMatters:
          'Reviewing resilience (timeouts, caching, parallel upstream calls), error handling, and test coverage turns a finished challenge or solo service into a concrete engineering growth roadmap.',
        evidence: reviewEv,
        evidenceLimitations: [
          'Deterministic static review inspects repository structure and sampled source files; dynamic load tests and business-specific SLAs are outside static scope.',
        ],
        scores: reviewScores,
        perspectiveRelevance: {
          developer: {
            relevant: true,
            angle:
              opportunities.length > 0
                ? `Top actionable upgrades: ${opportunities.slice(0, 2).map((o) => o.titleEn).join(' · ')}.`
                : 'Solid baseline engineering hygiene verified across architecture, tests, and packaging.',
            score: 5,
          },
          product: {
            relevant: true,
            angle: 'Reliability, latency, and operational readiness gaps that impact real users or technical evaluations.',
            score: 4,
          },
        },
        researchGaps: ['Run live integration and load tests to measure actual p95/p99 latency.'],
        recommendedResearch: opportunities.slice(0, 3).map((o) => `${o.titleEn}: ${o.detailEn}`),
        chapterPotential: {
          format: 'decision-analysis',
          placement: derivePlacement(reviewScores, reviewStatus),
          outline: stack.findings.slice(0, 4).map((f) => `${f.kind === 'strength' ? '[✓]' : '[→]'} ${f.titleEn}`),
          readerTakeaway: `Concrete strengths and high-leverage engineering improvements identified in ${repo.name}.`,
        },
        relatedDiscoveryIds: [],
      });
    }
  }

  // Sort discoveries by Editorial Score descending (strongest stories first)
  discoveries.sort((a, b) => b.scores.total - a.scores.total);

  // Build Narrative Map connecting related discoveries
  const narrativeMap: NarrativeRelation[] = [];
  const originItem = discoveries.find((d) => d.category === 'origins');
  const archItems = discoveries.filter((d) => d.category === 'architectural_evolution');
  const challengeItems = discoveries.filter((d) => d.category === 'engineering_challenges');
  const decisionItems = discoveries.filter((d) => d.category === 'technical_decisions');

  if (originItem) {
    for (const arch of archItems) {
      originItem.relatedDiscoveryIds.push(arch.id);
      arch.relatedDiscoveryIds.push(originItem.id);
      narrativeMap.push({
        fromId: originItem.id,
        toId: arch.id,
        relation: 'provides_context',
        explanation: 'Documented problem space frames why these architectural boundaries became necessary.',
      });
    }
  }
  if (challengeItems[0] && decisionItems[0]) {
    challengeItems[0].relatedDiscoveryIds.push(decisionItems[0].id);
    decisionItems[0].relatedDiscoveryIds.push(challengeItems[0].id);
    narrativeMap.push({
      fromId: challengeItems[0].id,
      toId: decisionItems[0].id,
      relation: 'part_of_arc',
      explanation: 'Recurring technical challenges and design trade-offs form a single problem-and-decision arc.',
    });
  }

  const strongOrExceptional = discoveries.filter(
    (d) => d.scores.classification === 'Strong' || d.scores.classification === 'Exceptional'
  );
  const needsMoreResearch = discoveries.filter(
    (d) => d.status === 'investigating' || d.status === 'candidate'
  );
  const rejected = discoveries.filter((d) => d.status === 'rejected');

  return {
    repoFullName: repo.full_name,
    generatedAt: new Date().toISOString(),
    understanding,
    overview: {
      totalCandidates: discoveries.length,
      strongOrExceptional: strongOrExceptional.length,
      needsMoreResearch: needsMoreResearch.length,
      rejected: rejected.length,
      mainThemes: Array.from(new Set(discoveries.map((d) => d.category))),
      mostPromisingNarratives: strongOrExceptional.slice(0, 4).map((d) => d.title),
    },
    discoveries,
    narrativeMap,
    researchPriorities: Array.from(
      new Set(
        discoveries
          .filter((d) => d.status !== 'rejected')
          .slice(0, 4)
          .flatMap((d) => d.recommendedResearch)
      )
    ),
  };
}
