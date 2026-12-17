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
import type { RawGitHubDataset } from '../github/githubClient';

const lt = (text: string): LocalizedText => ({ default: text });

function trimFit(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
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
  contributors: BookContributor[]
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
    pages.push({
      id: `p-${perspective}-${chapterId}-body`,
      pageNumber: 0,
      chapterId,
      chapterNumber,
      layout: 'timeline',
      eyebrow: lt(isDev ? 'Verified Release & Milestone Trail' : 'Product Evolution Milestones'),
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
    pages.push({
      id: `p-${perspective}-${chapterId}-body`,
      pageNumber: 0,
      chapterId,
      chapterNumber,
      layout: 'evolution',
      eyebrow: lt('Verified Evidence vs. Unknowns'),
      headline: lt(discovery.chapterPotential.readerTakeaway),
      evolution: {
        beforeLabel: lt('Observed Closed / Alternative Proposals'),
        beforeText: lt(
          discovery.evidence
            .slice(0, 3)
            .map((e) => `${e.identifier}: ${e.summary}`)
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

    if (contributors.length > 0) {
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

  for (const planned of plan.chapters) {
    const discovery = discoveryById.get(planned.primaryDiscoveryId);
    if (!discovery) continue;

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
      contributors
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
      lt(catalog.understanding.documentedPurpose),
      lt(
        `${plan.editorialRationale} ${catalog.understanding.historicalCoverage}`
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

  let cursor = 3;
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

  const pages: StoryPage[] = [openingPage, tocPage];
  let pageNum = 3;
  for (const group of chapterGroups) {
    for (const p of group.pages) {
      pages.push({ ...p, pageNumber: pageNum });
      pageNum += 1;
    }
  }

  pages.push({
    id: `p-${perspective}-closing`,
    pageNumber: pageNum,
    layout: 'closing',
    eyebrow: lt('Closing Reflection & Research Transparency'),
    headline: lt('What the Archive Reveals — and What Remains Open'),
    lead: lt(
      `Every chapter in this ${isDev ? 'Developer' : 'Product / Business'} edition traces back to public evidence in ${repo.full_name}.`
    ),
    body: [
      lt(
        `Research Limitations: ${catalog.understanding.researchLimitations[0] ?? 'Public REST archive sample only.'}`
      ),
      lt(
        catalog.researchPriorities.length > 0
          ? `Recommended Next Investigations: ${catalog.researchPriorities.slice(0, 2).join(' ')}`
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
