import type {
  BookEditorialPlan,
  DiscoveryItem,
  EditorialDiscoveryCatalog,
} from '../../src/types/editorial';
import type {
  BookContributor,
  EvidenceReference,
  LocalizedText,
  PerspectiveEdition,
  ReadingPerspective,
  StoryChapter,
  StoryPage,
} from '../../src/types/storybook';
import type { RawGitHubDataset, RepoDiscussionExcerpt } from '../github/githubClient';
import {
  buildRepositoryCausalGraph,
  findCausalArcForDiscovery,
  type CausalArc,
} from './causalGraph';

const lt = (text: string): LocalizedText => ({ default: text });

function trimFit(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const slice = clean.slice(0, max - 1);
  const lastSpace = slice.lastIndexOf(' ');
  const safe = lastSpace > Math.floor(max * 0.6) ? slice.slice(0, lastSpace) : slice;
  return `${safe.replace(/[,;:.-]+$/, '')}…`;
}

function toEvidenceRefs(discovery: DiscoveryItem): EvidenceReference[] {
  return discovery.evidence.slice(0, 4).map((ev) => ({
    id: ev.id,
    kind:
      ev.sourceType === 'pull_request'
        ? 'pull_request'
        : ev.sourceType === 'issue'
          ? 'issue'
          : ev.sourceType === 'release'
            ? 'release'
            : ev.sourceType === 'commit'
              ? 'commit'
              : ev.sourceType === 'contributor'
                ? 'contributor'
                : 'repository',
    label: ev.identifier,
    url: ev.url,
    date: ev.date,
    classification: ev.role === 'direct' ? 'verified_fact' : 'evidence_interpretation',
    note: lt(ev.proves),
  }));
}

function composeChapterPages(
  discovery: DiscoveryItem,
  chapterId: string,
  chapterNumber: string,
  period: string,
  perspective: ReadingPerspective,
  contributors: BookContributor[],
  includePeoplePage: boolean,
  causalArc: CausalArc | null,
  closingComments: RepoDiscussionExcerpt[]
): StoryPage[] {
  const isDev = perspective === 'developer';
  const refs = toEvidenceRefs(discovery);
  const angle = discovery.perspectiveRelevance[perspective].angle;
  const pages: StoryPage[] = [];

  // 1. Chapter Opening with Score & Lifecycle Provenance
  pages.push({
    id: `p-${perspective}-${chapterId}-open`,
    pageNumber: 0,
    chapterId,
    chapterNumber,
    layout: 'chapter-opening',
    eyebrow: lt(
      `Chapter ${chapterNumber} · ${period} · ${discovery.scores.classification} (${discovery.scores.total}/35)`
    ),
    headline: lt(discovery.title),
    lead: lt(discovery.editorialHypothesis),
    evidence: refs.slice(0, 2),
    classification: 'evidence_interpretation',
  });

  // 2. Main Editorial Body tailored to the discovery's recommended ChapterFormat
  if (discovery.chapterPotential.format === 'timeline') {
    const timelineEyebrow = discovery.title.includes('Migration')
      ? isDev
        ? 'Multi-Phase Migration Trail'
        : 'Platform Transition Milestones'
      : discovery.title.includes('Longitudinal')
        ? isDev
          ? 'Longitudinal Architecture Trail'
          : 'Product Evolution Across Eras'
        : isDev
          ? 'Verified Release & Milestone Trail'
          : 'Product Evolution Milestones';
    pages.push({
      id: `p-${perspective}-${chapterId}-body`,
      pageNumber: 0,
      chapterId,
      chapterNumber,
      layout: 'timeline',
      eyebrow: lt(timelineEyebrow),
      headline: lt(discovery.chapterPotential.readerTakeaway),
      lead: lt(angle),
      timelineEvents: discovery.evidence.slice(0, 4).map((ev) => ({
        date: ev.date ?? period,
        title: lt(trimFit(ev.identifier, 48)),
        detail: lt(trimFit(ev.summary, 118)),
        classification: ev.role === 'direct' ? 'verified_fact' : 'evidence_interpretation',
      })),
      evidence: refs,
      classification: 'verified_fact',
    });
  } else if (discovery.chapterPotential.format === 'comparative-evolution') {
    const isRenameStory = discovery.title.includes('Rename');
    pages.push({
      id: `p-${perspective}-${chapterId}-body`,
      pageNumber: 0,
      chapterId,
      chapterNumber,
      layout: 'evolution',
      eyebrow: lt(isRenameStory ? 'Vocabulary & Domain Shifts' : 'Verified Evidence vs. Unknowns'),
      headline: lt(discovery.chapterPotential.readerTakeaway),
      evolution: {
        beforeLabel: lt(
          isRenameStory
            ? 'Observed Domain & Concept Renames'
            : 'Observed Closed / Alternative Proposals'
        ),
        beforeText: lt(
          discovery.evidence
            .slice(0, 3)
            .map((e) => `${e.identifier}${e.date ? ` (${e.date})` : ''}: ${e.summary}`)
            .join(' · ')
        ),
        afterLabel: lt(isDev ? 'Architectural Interpretation' : 'Product Scope Interpretation'),
        afterText: lt(`${discovery.whyItMatters} ${angle}`),
        whyItChanged: lt(
          `Unknown / Limitation: ${discovery.evidenceLimitations[0] ?? 'Author motivations require reading full review threads.'}`
        ),
      },
      evidence: refs,
      classification: 'evidence_interpretation',
    });
  } else if (discovery.chapterPotential.format === 'community-history') {
    pages.push({
      id: `p-${perspective}-${chapterId}-discussions`,
      pageNumber: 0,
      chapterId,
      chapterNumber,
      layout: 'discussion',
      eyebrow: lt('Public Threads & Stewardship'),
      headline: lt(discovery.chapterPotential.readerTakeaway),
      lead: lt(angle),
      discussions: discovery.evidence
        .filter((e) => e.sourceType === 'issue' || e.sourceType === 'pull_request')
        .slice(0, 3)
        .map((ev) => ({
          author: ev.author ?? 'contributor',
          originalQuote: ev.summary,
          context: lt(`${ev.proves} (${ev.doesNotProve})`),
          evidenceUrl: ev.url,
          evidenceLabel: ev.identifier,
          classification: 'verified_fact',
        })),
      evidence: refs,
      classification: 'verified_fact',
    });

    if (includePeoplePage && contributors.length > 0) {
      pages.push({
        id: `p-${perspective}-${chapterId}-people`,
        pageNumber: 0,
        chapterId,
        chapterNumber,
        layout: 'people',
        eyebrow: lt('Collective Authorship'),
        headline: lt('Public Contributors Observed'),
        lead: lt(
          'Commit counts never measure contribution quality; reviews, issue triage, and documentation are equally vital.'
        ),
        contributors: contributors.slice(0, 8),
        evidence: refs.slice(0, 2),
        classification: 'verified_fact',
      });
    }
  } else if (
    discovery.chapterPotential.format === 'decision-analysis' ||
    discovery.chapterPotential.format === 'problem-solution'
  ) {
    pages.push({
      id: `p-${perspective}-${chapterId}-body`,
      pageNumber: 0,
      chapterId,
      chapterNumber,
      layout: 'decision',
      eyebrow: lt(isDev ? 'Engineering Investigation' : 'Product Decision Analysis'),
      headline: lt(discovery.chapterPotential.readerTakeaway),
      decision: {
        question: lt(trimFit(discovery.editorialHypothesis, 145)),
        context: lt(
          trimFit(
            discovery.evidence
              .slice(0, 2)
              .map((e) => `${e.identifier} (${e.date ?? 'undated'}): ${trimFit(e.summary, 78)}`)
              .join(' | '),
            165
          )
        ),
        alternatives: [
          lt(trimFit(`Angle (${isDev ? 'Developer' : 'Product'}): ${angle}`, 115)),
          lt(
            trimFit(
              `What Remains Unknown: ${discovery.evidenceLimitations[0] ?? 'Deeper review comments not yet inspected.'}`,
              110
            )
          ),
        ],
        outcome: lt(trimFit(discovery.whyItMatters, 125)),
        classification: 'evidence_interpretation',
      },
      evidence: refs,
      classification: 'evidence_interpretation',
    });
  } else {
    // architectural-investigation | technical-deep-dive | engineering-case-study | historical-narrative
    pages.push({
      id: `p-${perspective}-${chapterId}-body`,
      pageNumber: 0,
      chapterId,
      chapterNumber,
      layout: isDev ? 'technical' : 'narrative',
      eyebrow: lt(isDev ? 'Verified Technical Evidence' : 'Editorial Investigation'),
      headline: lt(trimFit(discovery.chapterPotential.readerTakeaway, 96)),
      lead: lt(trimFit(angle, 130)),
      body: [
        lt(trimFit(discovery.whyItMatters, 155)),
        lt(
          `Direct Evidence: ${trimFit(
            discovery.evidence
              .slice(0, 2)
              .map((e) => `${e.identifier} — ${trimFit(e.summary, 105)}`)
              .join('; '),
            210
          )}`
        ),
        lt(
          `What Remains Unknown: ${trimFit(
            discovery.evidenceLimitations[0] ??
              'Deeper commit forensics would clarify exact causal sequence.',
            125
          )}`
        ),
      ],
      codeSnippet: isDev
        ? {
            caption: lt('Evidence & Investigation Outline'),
            language: 'text',
            code: discovery.chapterPotential.outline
              .slice(0, 3)
              .map((line, i) => `${i + 1}. ${trimFit(line, 54)}`)
              .join('\n'),
          }
        : undefined,
      evidence: refs,
      classification: 'evidence_interpretation',
    });
  }

  // 3-4. Multi-page Causal Deep-Dive Spread (Etapa 2B — T15 / T07)
  // Triggered only when a chapter has a verified cross-artifact causal arc (>= 2 nodes)
  // OR verbatim closing rationale comments on unmerged proposals. Always adds a balanced 2-page spread
  // so the next chapter's opening still lands cleanly on an odd LEFT page.
  const isUnshippedChapter = discovery.title.includes('Proposals That Never Shipped');
  const relevantClosingComments = isUnshippedChapter ? closingComments.slice(0, 3) : [];

  if (causalArc && causalArc.nodes.length >= 2) {
    const arcRefs: EvidenceReference[] = causalArc.nodes.slice(0, 4).map((node) => ({
      id: `ev-causal-${chapterId}-${node.id}`,
      kind:
        node.kind === 'pull_request'
          ? 'pull_request'
          : node.kind === 'issue'
            ? 'issue'
            : node.kind === 'release'
              ? 'release'
              : 'commit',
      label: node.identifier,
      url: node.url,
      date: node.date,
      classification: causalArc.hasDirectCausalLinks ? 'verified_fact' : 'evidence_interpretation',
      note: lt(node.title),
    }));

    pages.push({
      id: `p-${perspective}-${chapterId}-causal-chain`,
      pageNumber: 0,
      chapterId,
      chapterNumber,
      layout: 'timeline',
      eyebrow: lt(
        causalArc.hasDirectCausalLinks
          ? 'Causal Chain · Verified Cross-Artifact Links'
          : 'Subsystem Sequence · Chronological Trace'
      ),
      headline: lt(
        causalArc.hasDirectCausalLinks
          ? 'How Linked Events Connected Across Issues, PRs & Commits'
          : 'How Structural Changes Unfolded Across the Same Subsystem'
      ),
      lead: lt(trimFit(causalArc.summary, 165)),
      timelineEvents: causalArc.nodes.slice(0, 4).map((node) => {
        const outgoing = causalArc.edges.find((e) => e.fromId === node.id);
        const detailText = outgoing
          ? `${trimFit(node.title, 78)} — ${trimFit(outgoing.evidenceNote, 68)}`
          : trimFit(node.title, 118);
        return {
          date: node.date || period,
          title: lt(trimFit(node.identifier, 48)),
          detail: lt(detailText),
          classification:
            outgoing?.verifiedDirect || causalArc.hasDirectCausalLinks
              ? 'verified_fact'
              : 'evidence_interpretation',
        };
      }),
      evidence: arcRefs,
      classification: causalArc.hasDirectCausalLinks ? 'verified_fact' : 'evidence_interpretation',
    });

    if (relevantClosingComments.length > 0) {
      pages.push({
        id: `p-${perspective}-${chapterId}-closing-rationale`,
        pageNumber: 0,
        chapterId,
        chapterNumber,
        layout: 'discussion',
        eyebrow: lt('Rejected Alternatives · Verbatim Closing Rationale'),
        headline: lt('Why Alternative Proposals Were Closed Without Merging'),
        lead: lt(
          'Direct closing comments preserved from unmerged pull requests clarify documented trade-offs without speculating on private debates.'
        ),
        discussions: relevantClosingComments.map((c) => ({
          author: c.author,
          originalQuote: trimFit(c.body, 200),
          context: lt(`Closing comment on PR #${c.parentNumber}: "${trimFit(c.parentTitle, 64)}" (${c.date}).`),
          evidenceUrl: c.commentUrl,
          evidenceLabel: `PR #${c.parentNumber} closing note`,
          classification: 'verified_fact',
        })),
        evidence: relevantClosingComments.map((c) => ({
          id: `ev-closing-${chapterId}-${c.parentNumber}`,
          kind: 'pull_request' as const,
          label: `PR #${c.parentNumber} (@${c.author})`,
          url: c.commentUrl,
          date: c.date,
          classification: 'verified_fact' as const,
        })),
        classification: 'verified_fact',
      });
    } else {
      pages.push({
        id: `p-${perspective}-${chapterId}-causal-implications`,
        pageNumber: 0,
        chapterId,
        chapterNumber,
        layout: 'decision',
        eyebrow: lt(isDev ? 'Causal Trace · Engineering Consequences' : 'Causal Trace · Product Impact'),
        headline: lt('What the Connected Evidence Proves — and What Stays Open'),
        decision: {
          question: lt(
            causalArc.hasDirectCausalLinks
              ? `What do ${causalArc.edges.length} linked cross-artifact transitions establish in ${discovery.title}?`
              : `What does the sequential subsystem trail reveal about ${discovery.title}?`
          ),
          context: lt(
            trimFit(
              causalArc.edges
                .slice(0, 2)
                .map((e) => e.evidenceNote)
                .join(' '),
              175
            )
          ),
          alternatives: [
            lt(
              trimFit(
                `Verified Scope: ${causalArc.hasDirectCausalLinks ? 'Explicit GitHub #NNN/fix/revert/supersedes references link these artifacts directly.' : 'Artifacts share the same subsystem chronologically; direct causation is not assumed.'}`,
                125
              )
            ),
            lt(
              trimFit(
                `Open Gap: ${discovery.researchGaps[0] ?? 'Full code review threads remain outside the sampled summary.'}`,
                115
              )
            ),
          ],
          outcome: lt(trimFit(discovery.whyItMatters, 130)),
          classification: 'evidence_interpretation',
        },
        evidence: arcRefs.slice(0, 3),
        classification: 'evidence_interpretation',
      });
    }
  } else if (relevantClosingComments.length > 0) {
    // Dedicated closing-rationale spread when unmerged PRs have verbatim closing comments
    pages.push({
      id: `p-${perspective}-${chapterId}-closing-rationale`,
      pageNumber: 0,
      chapterId,
      chapterNumber,
      layout: 'discussion',
      eyebrow: lt('Rejected Alternatives · Verbatim Closing Rationale'),
      headline: lt('Why Alternative Proposals Were Closed Without Merging'),
      lead: lt(
        'Direct closing comments preserved from unmerged pull requests clarify documented trade-offs without speculating on private debates.'
      ),
      discussions: relevantClosingComments.map((c) => ({
        author: c.author,
        originalQuote: trimFit(c.body, 200),
        context: lt(`Closing comment on PR #${c.parentNumber}: "${trimFit(c.parentTitle, 64)}" (${c.date}).`),
        evidenceUrl: c.commentUrl,
        evidenceLabel: `PR #${c.parentNumber} closing note`,
        classification: 'verified_fact',
      })),
      evidence: relevantClosingComments.map((c) => ({
        id: `ev-closing-${chapterId}-${c.parentNumber}`,
        kind: 'pull_request' as const,
        label: `PR #${c.parentNumber} (@${c.author})`,
        url: c.commentUrl,
        date: c.date,
        classification: 'verified_fact' as const,
      })),
      classification: 'verified_fact',
    });
  }

  return pages;
}

/**
 * Book Composition Engine (Level 4 Intelligence).
 * Converts a verified BookEditorialPlan + EditorialDiscoveryCatalog into a
 * readable PerspectiveEdition with Opening, TOC, varied Chapter layouts, and Closing.
 */
export function composePerspectiveEdition(
  dataset: RawGitHubDataset,
  catalog: EditorialDiscoveryCatalog,
  plan: BookEditorialPlan,
  title: string,
  subtitle: string,
  period: string,
  contributors: BookContributor[]
): PerspectiveEdition {
  const { repo } = dataset;
  const perspective = plan.perspective;
  const isDev = perspective === 'developer';
  const discoveryById = new Map(catalog.discoveries.map((d) => [d.id, d]));

  const storyChapters: StoryChapter[] = [];
  const chapterGroups: Array<{ chapter: StoryChapter; pages: StoryPage[] }> = [];

  const TOC_PER_PAGE = 6;
  const eligibleChapterCount = plan.chapters.filter((p) =>
    discoveryById.has(p.primaryDiscoveryId)
  ).length;
  const hasFrontContributorsPage = eligibleChapterCount > TOC_PER_PAGE;

  const causalGraph = buildRepositoryCausalGraph(dataset);
  const usedCausalArcIds = new Set<string>();
  const closingComments = dataset.closedUnmergedComments ?? [];

  for (const planned of plan.chapters) {
    const discovery = discoveryById.get(planned.primaryDiscoveryId);
    if (!discovery) continue;

    const candidateArc = findCausalArcForDiscovery(causalGraph, discovery);
    const assignedArc =
      candidateArc && !usedCausalArcIds.has(candidateArc.id) ? candidateArc : null;
    if (assignedArc) {
      usedCausalArcIds.add(assignedArc.id);
    }

    const storyChapter: StoryChapter = {
      id: planned.id,
      number: planned.number,
      title: planned.title,
      introduction: planned.introduction,
      period: planned.period,
      category: discovery.category,
      evidenceCount: discovery.evidence.length,
    };
    storyChapters.push(storyChapter);

    const pages = composeChapterPages(
      discovery,
      storyChapter.id,
      storyChapter.number,
      planned.period,
      perspective,
      contributors,
      !hasFrontContributorsPage,
      assignedArc,
      closingComments
    );
    chapterGroups.push({ chapter: storyChapter, pages });
  }

  const openingPage: StoryPage = {
    id: `p-${perspective}-opening`,
    pageNumber: 1,
    layout: 'opening',
    eyebrow: lt(`${repo.full_name} · ${period}`),
    headline: lt(title),
    lead: lt(subtitle),
    body: [
      lt(trimFit(catalog.understanding.documentedPurpose, 220)),
      lt(
        trimFit(
          `${plan.editorialRationale} ${catalog.understanding.historicalCoverage}`,
          220
        )
      ),
    ],
    evidence: [
      {
        id: `ev-open-${repo.name}`,
        kind: 'repository',
        label: repo.full_name,
        url: repo.html_url,
        classification: 'verified_fact',
      },
    ],
    classification: 'editorial_summary',
  };

  const coverage = catalog.understanding.researchCoverage;
  const latestEvidenceDate =
    coverage?.latestEvidenceDate ??
    dataset.latestEvidenceDate ??
    (repo.pushed_at || repo.updated_at).slice(0, 10);

  const orientationPage: StoryPage = {
    id: `p-${perspective}-orientation`,
    pageNumber: 3,
    layout: 'reader-orientation',
    eyebrow: lt('Reader Orientation · How to Use This Book'),
    headline: lt(`Before You Read ${title}`),
    lead: lt(
      isDev
        ? 'Designed for engineers exploring architecture, module boundaries, and documented technical trade-offs.'
        : 'Designed for product builders and technical leaders exploring problem space, milestones, and ecosystem evolution.'
    ),
    orientation: {
      audience: lt(
        isDev
          ? `Developers familiar with ${repo.language ?? 'software engineering'} who want an evidence-backed mental model of ${repo.name}.`
          : `Product managers, founders, and contributors evaluating how ${repo.name}'s capabilities evolved.`
      ),
      prerequisites: lt(
        dataset.manifestSummary
          ? `Basic familiarity with ${dataset.manifestSummary.ecosystem} tooling (${dataset.manifestSummary.fileName}) and GitHub workflows.`
          : `General familiarity with ${repo.language ?? 'open-source software'} concepts.`
      ),
      learningOutcomes: storyChapters
        .slice(0, 4)
        .map((c) => lt(`${c.number}. ${trimFit(c.title.default, 72)}`)),
      latestEvidenceDate,
      sourcesInvestigated: coverage?.sourcesInvestigated.slice(0, 6) ?? [
        'README.md',
        'Pull requests & issues',
        'Releases & commits',
      ],
      sourcesUnavailable: coverage?.sourcesUnavailable.slice(0, 3) ?? [
        'GitHub Discussions & full git commit graph',
      ],
    },
    evidence: [
      {
        id: `ev-orient-${repo.name}`,
        kind: 'repository',
        label: `${repo.full_name} (as of ${latestEvidenceDate})`,
        url: repo.html_url,
        date: latestEvidenceDate,
        classification: 'verified_fact',
      },
    ],
    classification: 'editorial_summary',
  };

  const scopePage: StoryPage = {
    id: `p-${perspective}-scope`,
    pageNumber: 4,
    layout: 'narrative',
    eyebrow: lt(`Research Coverage · Evidence Through ${latestEvidenceDate}`),
    headline: lt('Archive Scope & System Baseline'),
    lead: lt(trimFit(catalog.understanding.technicalNature, 150)),
    body: [
      lt(
        `Sources Investigated: ${trimFit((coverage?.sourcesInvestigated ?? ['Repository metadata', 'README']).join(', '), 195)}.`
      ),
      lt(
        `Known Gaps & Boundaries: ${trimFit(catalog.understanding.researchLimitations[0] ?? 'Public REST archive sample only.', 185)}`
      ),
      lt(
        dataset.manifestSummary
          ? `Manifest Baseline (${dataset.manifestSummary.fileName}): ${trimFit(
              [
                dataset.manifestSummary.workspaces.length > 0
                  ? `${dataset.manifestSummary.workspaces.length} workspaces`
                  : null,
                dataset.manifestSummary.dependencies.length > 0
                  ? `dependencies include ${dataset.manifestSummary.dependencies.slice(0, 5).join(', ')}`
                  : null,
              ]
                .filter(Boolean)
                .join(' · ') || `${dataset.manifestSummary.ecosystem} project manifest`,
              175
            )}.`
          : `Top-Level Modules: ${trimFit(catalog.understanding.topLevelModules.slice(0, 8).join(', ') || 'Single-root repository layout', 165)}.`
      ),
    ],
    evidence: [
      ...(dataset.manifestSummary
        ? [
            {
              id: 'ev-scope-manifest',
              kind: 'repository' as const,
              label: dataset.manifestSummary.fileName,
              url: dataset.manifestSummary.url,
              date: latestEvidenceDate,
              classification: 'verified_fact' as const,
            },
          ]
        : []),
      {
        id: `ev-scope-repo-${repo.name}`,
        kind: 'repository',
        label: repo.full_name,
        url: repo.html_url,
        date: latestEvidenceDate,
        classification: 'verified_fact',
      },
    ],
    classification: 'verified_fact',
  };

  // Paginate Table of Contents cleanly (max 6 chapters per sheet so Flipbook pages never clip).
  // When > 6 chapters exist, use a full 2-page TOC spread (p.3-p.4) + Scope & Contributors spread (p.5-p.6)
  // so Chapter 01 always starts on an odd LEFT page and pairs cleanly with its body on the RIGHT page.
  const needsMultiPageToc = chapterGroups.length > TOC_PER_PAGE;
  const frontMatterCount = needsMultiPageToc ? 6 : 4;

  let cursor = frontMatterCount + 1;
  const tocEntries = chapterGroups.map(({ chapter, pages }) => {
    const entry = {
      chapterId: chapter.id,
      chapterNumber: chapter.number,
      title: chapter.title,
      period: chapter.period,
      startPageNumber: cursor,
      category: chapter.category,
    };
    cursor += pages.length;
    return entry;
  });

  const pages: StoryPage[] = [];
  if (!needsMultiPageToc) {
    const tocPage: StoryPage = {
      id: `p-${perspective}-toc`,
      pageNumber: 2,
      layout: 'table-of-contents',
      eyebrow: lt('Contents · Planned From Verified Discoveries'),
      headline: lt('Table of Contents'),
      lead: lt(
        `${storyChapters.length} chapters selected from ${catalog.overview.totalCandidates} investigated hypotheses.`
      ),
      tocEntries,
      evidence: [],
      classification: 'editorial_summary',
    };
    pages.push(
      { ...openingPage, pageNumber: 1 },
      tocPage,
      { ...orientationPage, pageNumber: 3 },
      { ...scopePage, pageNumber: 4 }
    );
  } else {
    const tocPage1: StoryPage = {
      id: `p-${perspective}-toc-1`,
      pageNumber: 3,
      layout: 'table-of-contents',
      eyebrow: lt('Contents (Part I) · Planned From Verified Discoveries'),
      headline: lt('Table of Contents'),
      lead: lt(
        `${storyChapters.length} chapters selected from ${catalog.overview.totalCandidates} investigated hypotheses.`
      ),
      tocEntries: tocEntries.slice(0, TOC_PER_PAGE),
      evidence: [],
      classification: 'editorial_summary',
    };
    const tocPage2: StoryPage = {
      id: `p-${perspective}-toc-2`,
      pageNumber: 4,
      layout: 'table-of-contents',
      eyebrow: lt('Contents (Part II) · Continued'),
      headline: lt('Table of Contents (cont.)'),
      lead: lt(`Chapters ${String(TOC_PER_PAGE + 1).padStart(2, '0')}–${String(storyChapters.length).padStart(2, '0')} based on verified archive volume.`),
      tocEntries: tocEntries.slice(TOC_PER_PAGE),
      evidence: [],
      classification: 'editorial_summary',
    };
    const contributorsFrontPage: StoryPage = {
      id: `p-${perspective}-contributors-overview`,
      pageNumber: 6,
      layout: 'people',
      eyebrow: lt('Collective Authorship · Observed Domains'),
      headline: lt('Contributors & Subsystem Footprint'),
      lead: lt(
        'Observed public contributors and their verified domain focus across sampled pull requests and commits.'
      ),
      contributors: contributors.slice(0, 8),
      evidence: [
        {
          id: `ev-front-contrib-${repo.name}`,
          kind: 'repository',
          label: `${repo.full_name} contributors`,
          url: `${repo.html_url}/graphs/contributors`,
          classification: 'verified_fact',
        },
      ],
      classification: 'verified_fact',
    };
    pages.push(
      { ...openingPage, pageNumber: 1 },
      { ...orientationPage, pageNumber: 2 },
      tocPage1,
      tocPage2,
      { ...scopePage, pageNumber: 5 },
      contributorsFrontPage
    );
  }

  let pageNum = frontMatterCount + 1;
  for (const group of chapterGroups) {
    for (const p of group.pages) {
      pages.push({ ...p, pageNumber: pageNum });
      pageNum += 1;
    }
  }

  // Ensure Closing Reflection lands on an odd LEFT page so Reference Index pairs on the RIGHT page
  const closingPage: StoryPage = {
    id: `p-${perspective}-closing`,
    pageNumber: pageNum,
    layout: 'closing',
    eyebrow: lt('Closing Reflection & Research Transparency'),
    headline: lt('What the Archive Reveals — and What Remains Open'),
    lead: lt(
      `Every chapter in this ${isDev ? 'Developer' : 'Product / Business'} edition traces back to public evidence in ${repo.full_name} (through ${latestEvidenceDate}).`
    ),
    body: [
      lt(
        `Research Limitations: ${trimFit(catalog.understanding.researchLimitations[0] ?? 'Public REST archive sample only.', 180)}`
      ),
      lt(
        catalog.researchPriorities.length > 0
          ? `Recommended Next Investigations: ${trimFit(catalog.researchPriorities.slice(0, 2).join(' '), 180)}`
          : 'Inspect linked issues, PRs, and releases directly on GitHub for full thread context.'
      ),
    ],
    evidence: [
      {
        id: `ev-close-${repo.name}`,
        kind: 'repository',
        label: `Explore ${repo.full_name} on GitHub`,
        url: repo.html_url,
        classification: 'verified_fact',
      },
    ],
    classification: 'editorial_summary',
  };
  pages.push(closingPage);
  pageNum += 1;

  // Deduplicated, traceable Reference Index collected round-robin across ALL chapters
  // so every chapter in a multi-chapter book is represented instead of exhausting 10 slots in Ch. 01-03.
  const seenUrls = new Set<string>();
  const refEntries: Array<{
    id: string;
    kind: EvidenceReference['kind'];
    label: string;
    url: string;
    date?: string;
  }> = [];
  const pushRef = (ev: EvidenceReference) => {
    if (!ev.url || seenUrls.has(ev.url) || refEntries.length >= 10) return false;
    seenUrls.add(ev.url);
    refEntries.push({
      id: ev.id,
      kind: ev.kind,
      label: ev.label,
      url: ev.url,
      date: ev.date,
    });
    return true;
  };

  // Pass 1: 1 primary non-repository citation from each chapter
  for (const group of chapterGroups) {
    const primaryEv = group.pages
      .flatMap((p) => p.evidence)
      .find((ev) => ev.kind !== 'repository' && ev.url && !seenUrls.has(ev.url));
    if (primaryEv) pushRef(primaryEv);
  }
  // Pass 2: fill remaining slots with secondary non-repository citations across chapters
  for (const group of chapterGroups) {
    for (const ev of group.pages.flatMap((p) => p.evidence)) {
      if (ev.kind === 'repository') continue;
      if (refEntries.length >= 10) break;
      pushRef(ev);
    }
    if (refEntries.length >= 10) break;
  }
  // Pass 3: fallback to remaining page sources (e.g. manifest/README/repo) if < 10
  for (const p of pages) {
    for (const ev of p.evidence) {
      if (refEntries.length >= 10) break;
      pushRef(ev);
    }
    if (refEntries.length >= 10) break;
  }

  pages.push({
    id: `p-${perspective}-references`,
    pageNumber: pageNum,
    layout: 'reference-index',
    eyebrow: lt('Source Traceability · Original GitHub Archive'),
    headline: lt('Reference Index'),
    lead: lt(
      `${refEntries.length} primary GitHub sources verified through ${latestEvidenceDate}. Click any entry to inspect the original artifact.`
    ),
    referenceIndex: refEntries,
    evidence: [
      {
        id: `ev-ref-root-${repo.name}`,
        kind: 'repository',
        label: repo.full_name,
        url: repo.html_url,
        date: latestEvidenceDate,
        classification: 'verified_fact',
      },
    ],
    classification: 'verified_fact',
  });

  return {
    perspective,
    subtitle: lt(
      isDev
        ? 'Architecture, internal boundaries, engineering challenges & verified trade-offs'
        : 'Problem space, product evolution, release milestones & community feedback'
    ),
    editorialNote: lt(plan.editorialRationale),
    chapters: storyChapters,
    pages,
  };
}
