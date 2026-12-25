/**
 * Reusable Editorial Engine Cohort Eval & Archetype Discovery CLI (`npm run eval:cohort`).
 *
 * Supports:
 *   npm run eval:cohort -- --trending 10
 *   npm run eval:cohort -- --repos obsidianmd/obsidian-skills,pingdotgg/t3code
 *   npm run eval:cohort -- --file evals/cohorts/sample.txt --out sample-eval --lang pt-BR
 *
 * Security & Privacy:
 * - Public repositories only; never persists OAuth/API tokens or private repo data.
 * - Uses GITHUB_TOKEN from environment if available for higher GitHub REST rate limits.
 */
import 'dotenv/config';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { StoryBook } from '../src/types/storybook';
import { fetchTrendingGitHubRepos } from '../server/github/trendingClient';
import { fetchLiveGitHubDataset, type RawGitHubDataset } from '../server/github/githubClient';
import {
  classifyRepositoryArchetype,
  type RepositoryArchetypeProfile,
} from '../server/editorial/repositoryArchetype';
import { generateStoryBookFromLiveGitHub } from '../server/github/bookGenerator';
import { evaluateBookCohort, type BookEditorialEvalReport } from '../server/editorial/editorialEval';

const VALID_REPO_SLUG = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

export interface CandidateLensMatch {
  id: string;
  label: string;
  evidence: string[];
}

export interface EvaluatedRepoRecord {
  fullName: string;
  group?: string;
  stars: number;
  language: string;
  archetype: RepositoryArchetypeProfile;
  candidateLenses: CandidateLensMatch[];
  hybridSuggestion: string | null;
  archetypeGapReason: string | null;
  qualityGateScore: number;
  chapters: number;
  pages: number;
  book?: StoryBook;
  evalReport?: BookEditorialEvalReport;
  error?: string;
}

interface CliOptions {
  mode: 'trending' | 'repos' | 'file';
  trendingLimit: number;
  repos: Array<{ fullName: string; group?: string }>;
  filePath?: string;
  lang: 'pt-BR' | 'en';
  outBase: string;
  concurrency: number;
}

function parseArgs(argv: string[]): CliOptions {
  const opts: CliOptions = {
    mode: 'trending',
    trendingLimit: 10,
    repos: [],
    lang: 'pt-BR',
    outBase: 'latest-cohort-eval',
    concurrency: 3,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--trending') {
      opts.mode = 'trending';
      const next = argv[i + 1];
      if (next && /^\d+$/.test(next)) {
        opts.trendingLimit = Math.max(1, Math.min(25, Number(next)));
        i++;
      }
    } else if (arg === '--repos') {
      opts.mode = 'repos';
      const raw = argv[i + 1] ?? '';
      i++;
      for (const token of raw.split(',').map((s) => s.trim()).filter(Boolean)) {
        const [slug, group] = token.split('@');
        if (VALID_REPO_SLUG.test(slug)) {
          opts.repos.push({ fullName: slug, group });
        }
      }
    } else if (arg === '--file') {
      opts.mode = 'file';
      opts.filePath = argv[i + 1];
      i++;
    } else if (arg === '--lang') {
      const val = argv[i + 1];
      if (val === 'en' || val === 'pt-BR') opts.lang = val;
      i++;
    } else if (arg === '--out') {
      const val = argv[i + 1];
      if (val && /^[A-Za-z0-9._-]+$/.test(val)) opts.outBase = val;
      i++;
    } else if (arg === '--concurrency') {
      const val = Number(argv[i + 1]);
      if (Number.isFinite(val) && val >= 1 && val <= 6) opts.concurrency = Math.floor(val);
      i++;
    }
  }

  return opts;
}

function loadReposFromFile(filePath: string): Array<{ fullName: string; group?: string }> {
  const content = readFileSync(filePath, 'utf8');
  const results: Array<{ fullName: string; group?: string }> = [];
  let currentGroup: string | undefined;

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith('#')) {
      const groupMatch = line.match(/^#+\s*(.+)$/);
      if (groupMatch) currentGroup = groupMatch[1].trim();
      continue;
    }
    const slug = line.split(/\s+/)[0];
    if (VALID_REPO_SLUG.test(slug)) {
      results.push({ fullName: slug, group: currentGroup });
    }
  }
  return results;
}

/**
 * Pure structural lens detector used to discover:
 * (1) missing archetypes when a repo falls back to `solo_service` or `collaborative_product`, and
 * (2) legitimate hybrid / multi-archetype repositories where blending two editorial lenses
 *     would produce a noticeably deeper book.
 */
function detectCandidateLenses(
  dataset: RawGitHubDataset,
  primary: RepositoryArchetypeProfile
): CandidateLensMatch[] {
  const { repo, stackInspection, topLevelEntries } = dataset;
  const treePaths = stackInspection?.treePaths ?? [];
  const allPaths = Array.from(
    new Set([
      ...treePaths,
      ...(topLevelEntries ?? []).map((e) => e.name),
    ])
  );
  const nameLower = repo.name.toLowerCase();
  const descLower = (repo.description ?? '').toLowerCase();
  const readmeLower = (dataset.readme ?? '').toLowerCase();
  const topics = (repo.topics ?? []).map((t) => t.toLowerCase());
  const codeFiles = allPaths.filter((p) =>
    /\.(ts|tsx|js|jsx|py|java|kt|go|rs|rb|cs|php|c|cpp|h|swift|scala)$/i.test(p)
  );
  const mdFiles = allPaths.filter((p) => /\.md$/i.test(p));
  const cssFiles = allPaths.filter((p) => /\.(css|scss|less)$/i.test(p));
  const jsonFiles = allPaths.filter((p) => /\.json$/i.test(p));

  const lenses: CandidateLensMatch[] = [];

  // 1. Starter / Scaffolding / Template / Boilerplate
  const starterEvidence: string[] = [];
  if (/^(create-|starter|template|boilerplate)/.test(nameLower) || /(sample-plugin|template|starter|boilerplate|vault)/.test(nameLower)) {
    starterEvidence.push(`name=${repo.name}`);
  }
  if (topics.some((t) => /^(template|starter|boilerplate|scaffolding|monorepo)$/.test(t))) {
    starterEvidence.push('topic=template/starter');
  }
  if (allPaths.some((p) => /(^|\/)(templates?|scaffolds?|starters?)\//i.test(p))) {
    starterEvidence.push('templates_dir');
  }
  if (/\b(scaffold|starter|boilerplate|template|monorepo)\b/i.test(descLower)) {
    starterEvidence.push('desc_starter_signal');
  }
  if (starterEvidence.length >= 2 || (/^create-/.test(nameLower) && starterEvidence.length >= 1)) {
    lenses.push({
      id: 'starter_template',
      label: 'Starter / Scaffolding Template',
      evidence: starterEvidence,
    });
  }

  // 2. Open Specification / Theme / Design Tokens
  const specThemeEvidence: string[] = [];
  if (/\b(spec|specification|schema|format|standard|color scheme|palette|theme)\b/i.test(`${nameLower} ${descLower}`)) {
    specThemeEvidence.push('spec_or_theme_metadata');
  }
  if (allPaths.some((p) => /(spec|schema)\.json$|theme\.css$|styles\.css$/i.test(p))) {
    specThemeEvidence.push('spec_or_theme_artifact');
  }
  if (codeFiles.length <= 5 && (cssFiles.length >= 1 || mdFiles.length >= 2)) {
    specThemeEvidence.push(`low_runtime_code=${codeFiles.length}`);
  }
  if (specThemeEvidence.length >= 2) {
    lenses.push({
      id: 'open_spec_or_theme',
      label: 'Open Spec / Theme / Design Tokens',
      evidence: specThemeEvidence,
    });
  }

  // 3. Ecosystem Registry / Package Index
  const registryEvidence: string[] = [];
  if (/(releases|registry|directory|catalog|index|plugins)/.test(nameLower)) {
    registryEvidence.push(`name=${repo.name}`);
  }
  if (allPaths.some((p) => /(community-plugins|community-css-themes|registry|catalog|plugins)\.json$/i.test(p))) {
    registryEvidence.push('registry_json_manifest');
  }
  if (jsonFiles.length >= 2 && codeFiles.length <= 4) {
    registryEvidence.push(`json_heavy=${jsonFiles.length}`);
  }
  if (registryEvidence.length >= 2) {
    lenses.push({
      id: 'ecosystem_registry',
      label: 'Ecosystem Package / Plugin Registry',
      evidence: registryEvidence,
    });
  }

  // 4. Focused Technical Playbook / Reference Guide
  const playbookEvidence: string[] = [];
  if (/(recommendations|guide|handbook|playbook|best-practices|patterns|principles)/.test(`${nameLower} ${descLower}`)) {
    playbookEvidence.push('playbook_naming');
  }
  if (mdFiles.length >= 1 && codeFiles.length <= 4 && (dataset.readme?.length ?? 0) >= 2500) {
    playbookEvidence.push(`long_form_markdown=${dataset.readme?.length ?? 0}ch`);
  }
  if (playbookEvidence.length >= 2) {
    lenses.push({
      id: 'engineering_playbook',
      label: 'Engineering Playbook / Reference Guide',
      evidence: playbookEvidence,
    });
  }

  // 5. Browser Extension / Web Clipper
  const extEvidence: string[] = [];
  if (allPaths.some((p) => /(^|\/)manifest(\.[a-z0-9_-]+)?\.json$/i.test(p))) {
    extEvidence.push('browser_manifest_json');
  }
  if (/\b(browser extension|web clipper|chrome extension|firefox extension)\b/i.test(`${descLower} ${readmeLower.slice(0, 1200)}`)) {
    extEvidence.push('extension_metadata');
  }
  if (extEvidence.length >= 2) {
    lenses.push({
      id: 'browser_extension',
      label: 'Browser Extension / Web Clipper',
      evidence: extEvidence,
    });
  }

  // 6. Focused SDK / Reusable Library
  const libEvidence: string[] = [];
  if (allPaths.some((p) => /(^|\/)(packages\/|src\/index\.(ts|js)|lib\/)/i.test(p))) {
    libEvidence.push('library_package_layout');
  }
  if (/\b(library|sdk|package|parser|validator|extract|type-?safe|upload)\b/i.test(descLower)) {
    libEvidence.push('library_desc_signal');
  }
  if (!stackInspection?.docker?.hasDockerfile && codeFiles.length >= 4) {
    libEvidence.push('no_service_dockerfile');
  }
  if (libEvidence.length >= 3) {
    lenses.push({
      id: 'sdk_or_focused_library',
      label: 'Focused SDK / Reusable Library',
      evidence: libEvidence,
    });
  }

  // 7. Existing secondary archetype signals for hybrid detection
  const skillMdCount = allPaths.filter((p) => /(^|\/)SKILL\.md$/i.test(p)).length;
  if (primary.id !== 'skills_or_plugin_registry' && skillMdCount >= 1) {
    lenses.push({
      id: 'skills_or_plugin_registry',
      label: 'Embedded Agent Skills (SKILL.md)',
      evidence: [`skill_manifests=${skillMdCount}`],
    });
  }

  const hasMcpOrAgent = /\b(mcp|model context protocol|claude code|codex|coding agent|agentic)\b/i.test(
    `${nameLower} ${descLower} ${readmeLower.slice(0, 1500)}`
  );
  if (primary.id !== 'ai_agent_harness' && hasMcpOrAgent) {
    lenses.push({
      id: 'ai_agent_harness',
      label: 'Agentic / MCP Lens',
      evidence: ['agentic_or_mcp_domain_signal'],
    });
  }

  return lenses.filter((l) => l.id !== primary.id);
}

async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;

  async function next() {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx], idx);
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => next()));
  return results;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const token = process.env.GITHUB_TOKEN?.trim() || undefined;

  let targets: Array<{ fullName: string; group?: string }> = [];
  if (opts.mode === 'trending') {
    const trending = await fetchTrendingGitHubRepos({ authToken: token });
    targets = trending.slice(0, opts.trendingLimit).map((item) => ({
      fullName: item.fullName,
      group: 'GitHub Trending',
    }));
  } else if (opts.mode === 'file' && opts.filePath) {
    targets = loadReposFromFile(opts.filePath);
  } else {
    targets = opts.repos;
  }

  if (targets.length === 0) {
    console.error('No valid repositories provided. Use --trending [N], --repos owner/repo,..., or --file <path>.');
    process.exit(1);
  }

  console.log(`\n=== Codebooks Cohort Eval & Archetype Discovery (${targets.length} repos · ${opts.lang}) ===\n`);

  const records = await runWithConcurrency(targets, opts.concurrency, async (target, idx) => {
    const [owner, repo] = target.fullName.split('/');
    try {
      const dataset = await fetchLiveGitHubDataset(owner, repo, { authToken: token });
      if (dataset.repo.private) {
        return {
          fullName: target.fullName,
          group: target.group,
          stars: 0,
          language: 'unknown',
          archetype: {
            id: 'solo_service',
            labelEn: 'Skipped Private Repo',
            labelPt: 'Repo Privado Ignorado',
            confidence: 0,
            signals: [],
            secondaryTraits: [],
          },
          candidateLenses: [],
          hybridSuggestion: null,
          archetypeGapReason: null,
          qualityGateScore: 0,
          chapters: 0,
          pages: 0,
          error: 'Skipped private repository (privacy invariant)',
        } satisfies EvaluatedRepoRecord;
      }

      const archetype = classifyRepositoryArchetype(dataset);
      const candidateLenses = detectCandidateLenses(dataset, archetype);
      const book = generateStoryBookFromLiveGitHub(dataset);
      const qg = book.qualityReport?.score ?? 0;
      const chapters = book.editions.developer.chapters.length;
      const pages = book.editions.developer.pages.length;

      const isGenericFallback =
        archetype.id === 'solo_service' || archetype.id === 'collaborative_product';
      const primarySpecializedLens = candidateLenses.find(
        (l) => l.id !== 'sdk_or_focused_library'
      ) ?? candidateLenses[0];

      let archetypeGapReason: string | null = null;
      if (isGenericFallback && primarySpecializedLens) {
        archetypeGapReason = `Fell back to ${archetype.id} despite strong ${primarySpecializedLens.id} signals (${primarySpecializedLens.evidence.join(', ')})`;
      }

      let hybridSuggestion: string | null = null;
      if (archetype.secondaryLens) {
        hybridSuggestion = `${archetype.id} + ${archetype.secondaryLens.id} (native)`;
      } else if (!isGenericFallback && candidateLenses.length >= 1) {
        hybridSuggestion = `${archetype.id} + ${candidateLenses[0].id}`;
      } else if (candidateLenses.length >= 2) {
        hybridSuggestion = `${candidateLenses[0].id} + ${candidateLenses[1].id}`;
      }

      console.log(
        `[${String(idx + 1).padStart(2, '0')}/${String(targets.length).padStart(2, '0')}] ${target.fullName.padEnd(36)} | ${archetype.id.padEnd(25)} | QG ${String(qg).padStart(3)} | ${String(chapters).padStart(2)}ch ${String(pages).padStart(2)}pp${hybridSuggestion ? ` | Hybrid: ${hybridSuggestion}` : ''}`
      );

      return {
        fullName: target.fullName,
        group: target.group,
        stars: dataset.repo.stargazers_count,
        language: dataset.repo.language ?? 'Markdown/Other',
        archetype,
        candidateLenses,
        hybridSuggestion,
        archetypeGapReason,
        qualityGateScore: qg,
        chapters,
        pages,
        book,
      } satisfies EvaluatedRepoRecord;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'unknown error';
      console.log(
        `[${String(idx + 1).padStart(2, '0')}/${String(targets.length).padStart(2, '0')}] ${target.fullName.padEnd(36)} | ERROR: ${msg}`
      );
      return {
        fullName: target.fullName,
        group: target.group,
        stars: 0,
        language: 'unknown',
        archetype: {
          id: 'solo_service',
          labelEn: 'Error',
          labelPt: 'Erro',
          confidence: 0,
          signals: [],
          secondaryTraits: [],
        },
        candidateLenses: [],
        hybridSuggestion: null,
        archetypeGapReason: null,
        qualityGateScore: 0,
        chapters: 0,
        pages: 0,
        error: msg,
      } satisfies EvaluatedRepoRecord;
    }
  });

  const validRecords = records.filter((r) => r.book && !r.error);
  const cohort = evaluateBookCohort(
    validRecords.map((r) => r.book!),
    opts.lang
  );

  const evalByRepo = new Map(cohort.books.map((b) => [b.repoFullName.toLowerCase(), b]));
  for (const r of validRecords) {
    const canonicalFullName = r.book ? `${r.book.owner}/${r.book.repo}`.toLowerCase() : r.fullName.toLowerCase();
    r.evalReport = evalByRepo.get(canonicalFullName) ?? evalByRepo.get(r.fullName.toLowerCase());
  }

  // Aggregate archetype counts, candidate lens frequency, and anti-pattern frequency
  const archetypeCounts = new Map<string, number>();
  const lensCounts = new Map<string, string[]>();
  const antiPatternCounts = new Map<string, number>();

  for (const r of validRecords) {
    archetypeCounts.set(r.archetype.id, (archetypeCounts.get(r.archetype.id) ?? 0) + 1);
    for (const lens of r.candidateLenses) {
      const list = lensCounts.get(lens.id) ?? [];
      list.push(r.fullName);
      lensCounts.set(lens.id, list);
    }
    for (const ap of r.evalReport?.antiPatternsTriggered ?? []) {
      const normalized = ap.replace(/\d+ English engine-glue leak\(s\)/, 'English engine-glue leak(s)');
      antiPatternCounts.set(normalized, (antiPatternCounts.get(normalized) ?? 0) + 1);
    }
  }

  console.log(`\n=== Cohort Didactic Eval Summary (${opts.lang}) ===`);
  console.log(
    `Succeeded: ${validRecords.length}/${records.length} | Avg Didactic Score: ${cohort.averageScore}/100 | Title Overlap: ${Math.round(cohort.crossBookTitleSimilarity * 100)}% (Diversity ${cohort.crossBookDiversityScore}/10)\n`
  );

  const md: string[] = [
    `# Codebooks Cohort Eval & Archetype Discovery Report (${opts.lang})`,
    '',
    `- **Evaluated At:** ${cohort.evaluatedAt}`,
    `- **Mode:** \`${opts.mode}\` | **Succeeded:** ${validRecords.length}/${records.length}`,
    `- **Cohort Average Didactic Score:** **${cohort.averageScore}/100**`,
    `- **Cross-Book Title Overlap:** ${Math.round(cohort.crossBookTitleSimilarity * 100)}% (Diversity: ${cohort.crossBookDiversityScore}/10)`,
    '',
    '## 1. Per-Repository Scorecard',
    '',
    '| Group | Repository | Stars | Primary Archetype | Candidate Lenses / Hybrid | QG | Didactic | Grade | Titles | Synth | Noise | Concrete | Purity |',
    '|---|---|---:|---|---|---:|---:|:---:|---:|---:|---:|---:|---:|',
  ];

  for (const r of records) {
    if (r.error) {
      md.push(`| ${r.group ?? '-'} | \`${r.fullName}\` | - | ERROR | ${r.error} | - | - | - | - | - | - | - | - |`);
      continue;
    }
    const dim = (id: string) => r.evalReport?.dimensions.find((d) => d.id === id)?.score ?? 0;
    const lensStr = r.hybridSuggestion
      ? `**Hybrid:** \`${r.hybridSuggestion}\``
      : r.candidateLenses.map((l) => `\`${l.id}\``).join(', ') || '—';
    md.push(
      `| ${r.group ?? '-'} | \`${r.fullName}\` | ${r.stars.toLocaleString('en-US')} | \`${r.archetype.id}\` | ${lensStr} | ${r.qualityGateScore} | **${r.evalReport?.totalScore ?? 0}/100** | **${r.evalReport?.grade ?? '-'}** | ${dim('title_specificity')}/20 | ${dim('didactic_synthesis')}/20 | ${dim('zero_bureaucratic_noise')}/20 | ${dim('architectural_concreteness')}/15 | ${dim('language_purity')}/15 |`
    );
  }

  md.push('', '## 2. Archetype Distribution & New Archetype / Hybrid Signals', '');
  md.push('### Primary Archetypes Assigned');
  for (const [id, count] of [...archetypeCounts.entries()].sort((a, b) => b[1] - a[1])) {
    md.push(`- \`${id}\`: **${count}** repo(s)`);
  }

  md.push('', '### Structural Lenses Detected (Candidate New Archetypes & Hybrid Composition)');
  if (lensCounts.size === 0) {
    md.push('- None detected.');
  } else {
    for (const [lensId, repos] of [...lensCounts.entries()].sort((a, b) => b[1].length - a[1].length)) {
      md.push(`- \`${lensId}\` (**${repos.length}** repos): ${repos.map((r) => `\`${r}\``).join(', ')}`);
    }
  }

  const gapRecords = validRecords.filter(
    (r) => r.archetypeGapReason || (r.evalReport && r.evalReport.totalScore < 65)
  );
  md.push('', '### Archetype Gaps & Low-Scoring Books (< 65/100 or Generic Fallback)');
  if (gapRecords.length === 0) {
    md.push('- None — all evaluated books matched specialized archetypes and scored >= 65/100.');
  } else {
    for (const r of gapRecords) {
      const reasons: string[] = [];
      if (r.archetypeGapReason) reasons.push(r.archetypeGapReason);
      if (r.evalReport && r.evalReport.totalScore < 65) {
        reasons.push(`Didactic score ${r.evalReport.totalScore}/100 (${r.evalReport.grade})`);
      }
      md.push(`- \`${r.fullName}\` (\`${r.archetype.id}\`): ${reasons.join(' · ')}`);
    }
  }

  md.push('', '## 3. Top Recurring Anti-Patterns Across Cohort', '');
  if (antiPatternCounts.size === 0) {
    md.push('- Zero anti-patterns triggered across this cohort.');
  } else {
    for (const [ap, count] of [...antiPatternCounts.entries()].sort((a, b) => b[1] - a[1])) {
      md.push(`- **(${count}x)** ${ap}`);
    }
  }

  md.push('', '## 4. Detailed Per-Book Diagnostics', '');
  for (const r of validRecords) {
    const b = r.evalReport;
    if (!b) continue;
    md.push(`### ${r.fullName} — ${b.totalScore}/100 (Grade ${b.grade}) · \`${r.archetype.id}\``);
    md.push(`- **Signals:** ${r.archetype.signals.join(', ') || 'none'}`);
    if (r.archetype.secondaryTraits.length > 0) {
      md.push(`- **Secondary Traits:** ${r.archetype.secondaryTraits.join(', ')}`);
    }
    if (r.hybridSuggestion) {
      md.push(`- **Hybrid Lens Candidate:** \`${r.hybridSuggestion}\``);
    }
    if (b.antiPatternsTriggered.length > 0) {
      md.push(`- **Anti-Patterns:** ${b.antiPatternsTriggered.join('; ')}`);
    }
    for (const d of b.dimensions) {
      if (d.findings.length > 0) {
        md.push(`- **${d.name} (${d.score}/${d.maxScore}):** ${d.findings.slice(0, 3).join(' | ')}`);
      }
    }
    md.push('');
  }

  const outMdPath = join(process.cwd(), 'evals', `${opts.outBase}.md`);
  const outJsonPath = join(process.cwd(), 'evals', `${opts.outBase}.json`);
  mkdirSync(dirname(outMdPath), { recursive: true });
  writeFileSync(outMdPath, md.join('\n'), 'utf8');
  writeFileSync(
    outJsonPath,
    JSON.stringify(
      {
        evaluatedAt: cohort.evaluatedAt,
        mode: opts.mode,
        language: opts.lang,
        summary: {
          total: records.length,
          succeeded: validRecords.length,
          averageScore: cohort.averageScore,
          crossBookTitleSimilarity: cohort.crossBookTitleSimilarity,
          crossBookDiversityScore: cohort.crossBookDiversityScore,
        },
        records: records.map(({ book: _omitBook, ...rest }) => rest),
      },
      null,
      2
    ),
    'utf8'
  );

  console.log(`Saved report to evals/${opts.outBase}.md and evals/${opts.outBase}.json`);
}

void main();
