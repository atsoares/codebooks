import type {
  BookContributor,
  BookVisualIdentity,
  EvidenceReference,
  LocalizedText,
  MyFootprintData,
  PerspectiveEdition,
  ReadingPerspective,
  StoryBook,
  StoryChapter,
  StoryPage,
  TimelineEvent,
} from '../../src/types/storybook';
import type { RawGitHubDataset } from './githubClient';

const lt = (text: string): LocalizedText => ({ default: text });

function shortDate(iso: string | null | undefined): string {
  if (!iso) return 'Unknown date';
  return iso.slice(0, 10);
}

function yearOf(iso: string | null | undefined): string {
  if (!iso) return 'Present';
  return iso.slice(0, 4);
}

function firstLine(text: string | null | undefined, max = 160): string {
  if (!text) return '';
  const clean = text.replace(/\r\n/g, '\n').split('\n')[0]?.trim() ?? '';
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

function excerptBody(text: string | null | undefined, max = 260): string {
  if (!text) return '';
  const clean = text
    .replace(/\r\n/g, '\n')
    .replace(/```[\s\S]*?```/g, '[code block]')
    .replace(/[#>*_`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

const KNOWN_VISUALS: Record<string, Partial<BookVisualIdentity> & { title?: string; subtitle?: string }> = {
  'reactjs/rfcs': {
    title: 'The Evolution of React',
    subtitle: 'The ideas, debates and decisions that shaped the React ecosystem.',
    coverColor: '#1d3247',
    coverAccent: '#78b8d6',
    spineColor: '#182b3e',
    textColor: '#f1ece2',
    accentInk: '#2f6587',
    motif: 'constellation',
    spineHeight: 318,
    spineWidth: 52,
    category: 'framework',
  },
  'microsoft/vscode': {
    title: 'Inside the Editor',
    subtitle: 'Architecture, extensibility and craft behind Visual Studio Code.',
    coverColor: '#1c2430',
    coverAccent: '#6ea8dc',
    spineColor: '#151c26',
    textColor: '#ece9e1',
    accentInk: '#2c5b8c',
    motif: 'blueprint-grid',
    spineHeight: 344,
    spineWidth: 60,
    category: 'developer-tools',
  },
  'audacity/audacity': {
    title: 'Sound, Open Source & Community',
    subtitle: 'Two decades of audio engineering, open collaboration and creative tools.',
    coverColor: '#6b2f2a',
    coverAccent: '#e2a35d',
    spineColor: '#562420',
    textColor: '#f6ede0',
    accentInk: '#8e3b2e',
    motif: 'waveform',
    spineHeight: 296,
    spineWidth: 48,
    category: 'creative-software',
  },
};

const FALLBACK_PALETTES: Array<Omit<BookVisualIdentity, 'spineHeight' | 'spineWidth' | 'category'>> = [
  {
    coverColor: '#253932',
    coverAccent: '#a5c0a8',
    spineColor: '#1c2d27',
    textColor: '#f1ebe0',
    accentInk: '#355c4e',
    motif: 'editorial-lines',
  },
  {
    coverColor: '#362b44',
    coverAccent: '#c4a8df',
    spineColor: '#292035',
    textColor: '#f3edf7',
    accentInk: '#5a4378',
    motif: 'constellation',
  },
  {
    coverColor: '#7a582b',
    coverAccent: '#ecd3a4',
    spineColor: '#614520',
    textColor: '#fbf5e8',
    accentInk: '#7d5928',
    motif: 'monolith',
  },
  {
    coverColor: '#2c353d',
    coverAccent: '#9eb6c9',
    spineColor: '#212930',
    textColor: '#eef1f4',
    accentInk: '#3d5466',
    motif: 'blueprint-grid',
  },
];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function deriveVisualIdentity(owner: string, repo: string, language: string | null): BookVisualIdentity {
  const key = `${owner}/${repo}`.toLowerCase();
  const known = KNOWN_VISUALS[key];
  if (known) {
    return {
      coverColor: known.coverColor!,
      coverAccent: known.coverAccent!,
      spineColor: known.spineColor!,
      textColor: known.textColor!,
      accentInk: known.accentInk!,
      motif: known.motif!,
      spineHeight: known.spineHeight!,
      spineWidth: known.spineWidth!,
      category: known.category!,
    };
  }

  const hash = hashString(key);
  const palette = FALLBACK_PALETTES[hash % FALLBACK_PALETTES.length];
  const spineHeight = 276 + (hash % 64);
  const spineWidth = 42 + (hash % 18);
  const langLower = (language ?? '').toLowerCase();
  const category: BookVisualIdentity['category'] =
    langLower === 'typescript' || langLower === 'javascript'
      ? 'developer-tools'
      : langLower === 'c++' || langLower === 'rust'
        ? 'application'
        : 'library';

  return {
    ...palette,
    spineHeight,
    spineWidth,
    category,
  };
}

function buildEditorialTitle(owner: string, repo: string, description: string | null): {
  title: string;
  subtitle: string;
} {
  const key = `${owner}/${repo}`.toLowerCase();
  const known = KNOWN_VISUALS[key];
  if (known?.title && known?.subtitle) {
    return { title: known.title, subtitle: known.subtitle };
  }

  const prettyName = repo
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

  return {
    title: `The Story of ${prettyName}`,
    subtitle:
      description?.trim() ||
      `Decisions, milestones and collaborative work inside ${owner}/${repo}.`,
  };
}

function buildPerspectiveEdition(
  dataset: RawGitHubDataset,
  perspective: ReadingPerspective,
  title: string,
  subtitle: string,
  contributors: BookContributor[]
): PerspectiveEdition {
  const { repo, pulls, issues, commits, releases, languages } = dataset;
  const isDev = perspective === 'developer';
  const period = `${yearOf(repo.created_at)}–${yearOf(repo.pushed_at || repo.updated_at)}`;

  const mergedPulls = pulls.filter((p) => Boolean(p.merged_at));
  const closedUnmergedPulls = pulls.filter((p) => p.state === 'closed' && !p.merged_at);
  const openPulls = pulls.filter((p) => p.state === 'open');
  const activeIssues = [...issues].sort((a, b) => b.comments - a.comments);
  const isRfcRepo =
    repo.name.toLowerCase().includes('rfc') ||
    (repo.topics ?? []).some((t) => t.toLowerCase().includes('rfc'));

  const chapters: StoryChapter[] = [];
  const chapterPages: Array<{ chapter: StoryChapter; pages: StoryPage[] }> = [];

  const nextChapterNum = () => String(chapters.length + 1).padStart(2, '0');

  // --- DISCOVERED CHAPTER A: Origin & Purpose (always grounded in real metadata) ---
  const originChapter: StoryChapter = {
    id: 'ch-origin',
    number: nextChapterNum(),
    title: lt(isDev ? 'Foundations & Technical Scope' : 'Origins & Problem Space'),
    introduction: lt(
      isDev
        ? `How ${repo.full_name} took shape in ${yearOf(repo.created_at)} and the stack it chose.`
        : `Why ${repo.full_name} was created in ${yearOf(repo.created_at)} and what need it addresses.`
    ),
    period: `${yearOf(repo.created_at)}–${yearOf(repo.updated_at)}`,
    category: 'origin',
    evidenceCount: 1 + Math.min(commits.length, 3),
  };
  chapters.push(originChapter);

  const originEvidence: EvidenceReference[] = [
    {
      id: `ev-repo-${repo.name}`,
      kind: 'repository',
      label: repo.full_name,
      url: repo.html_url,
      date: shortDate(repo.created_at),
      classification: 'verified_fact',
      note: lt(`Repository created on ${shortDate(repo.created_at)}`),
    },
  ];

  const originPages: StoryPage[] = [
    {
      id: `p-${perspective}-ch-origin-open`,
      pageNumber: 0,
      chapterId: originChapter.id,
      chapterNumber: originChapter.number,
      layout: 'chapter-opening',
      eyebrow: lt(`Chapter ${originChapter.number} · ${originChapter.period}`),
      headline: originChapter.title,
      lead: originChapter.introduction,
      evidence: originEvidence,
      classification: 'editorial_summary',
    },
    {
      id: `p-${perspective}-ch-origin-narrative`,
      pageNumber: 0,
      chapterId: originChapter.id,
      chapterNumber: originChapter.number,
      layout: isDev ? 'technical' : 'narrative',
      eyebrow: lt(isDev ? 'Architecture & Stack' : 'Project Context'),
      headline: lt(
        isDev
          ? `Inside ${repo.full_name}'s Technical Footprint`
          : `What ${repo.name} Sets Out to Solve`
      ),
      body: [
        lt(
          repo.description
            ? `Repository statement: "${repo.description}"`
            : `${repo.full_name} was initialized on ${shortDate(repo.created_at)} without a formal repository description.`
        ),
        lt(
          isDev
            ? `Primary language observed: ${repo.language ?? 'Markdown / Documentation'}${languages.length > 1 ? ` (alongside ${languages.slice(1, 5).join(', ')})` : ''}. Default branch: ${repo.default_branch}.`
            : `Over ${period}, public activity on ${repo.full_name} accumulated ${repo.stargazers_count.toLocaleString('en-US')} stars and ${repo.forks_count.toLocaleString('en-US')} forks, reflecting sustained interest around ${(repo.topics ?? []).slice(0, 4).join(', ') || 'its core mission'}.`
        ),
      ],
      codeSnippet: isDev
        ? {
            caption: lt('Observed repository coordinates & public stack'),
            language: 'yaml',
            code: [
              `repository: ${repo.full_name}`,
              `created_at: ${shortDate(repo.created_at)}`,
              `default_branch: ${repo.default_branch}`,
              `languages: [${languages.slice(0, 5).join(', ') || 'none detected'}]`,
              `topics: [${(repo.topics ?? []).slice(0, 5).join(', ') || 'none'}]`,
            ].join('\n'),
          }
        : undefined,
      evidence: originEvidence,
      classification: 'verified_fact',
    },
  ];
  chapterPages.push({ chapter: originChapter, pages: originPages });

  // --- DISCOVERED CHAPTER B: Proposals, Pull Requests & Decisions (only if PRs exist) ---
  if (pulls.length > 0) {
    const prChapter: StoryChapter = {
      id: 'ch-decisions',
      number: nextChapterNum(),
      title: lt(
        isRfcRepo
          ? isDev
            ? 'Proposals & Technical Decisions'
            : 'The Ideas & API Debates'
          : isDev
            ? 'Engineering Changes & Merged Pull Requests'
            : 'Product Decisions & Shipped Capabilities'
      ),
      introduction: lt(
        `Examining ${pulls.length} recent pull requests (${mergedPulls.length} merged, ${openPulls.length} open) to trace how changes enter the repository.`
      ),
      period,
      category: 'decisions',
      evidenceCount: Math.min(pulls.length, 6),
    };
    chapters.push(prChapter);

    const featuredPr = mergedPulls[0] ?? pulls[0];
    const prEvidence: EvidenceReference[] = pulls.slice(0, 4).map((pr) => ({
      id: `ev-pr-${pr.number}`,
      kind: 'pull_request',
      label: `PR #${pr.number}`,
      url: pr.html_url,
      date: shortDate(pr.merged_at ?? pr.updated_at),
      classification: 'verified_fact',
      note: lt(firstLine(pr.title, 80)),
    }));

    const prTimeline: TimelineEvent[] = pulls.slice(0, 4).map((pr) => ({
      date: shortDate(pr.merged_at ?? pr.created_at),
      title: lt(`#${pr.number} — ${firstLine(pr.title, 78)}`),
      detail: lt(
        pr.merged_at
          ? `Merged on ${shortDate(pr.merged_at)}${pr.user ? ` by @${pr.user.login}` : ''}.`
          : `State: ${pr.state} (updated ${shortDate(pr.updated_at)})${pr.user ? ` — opened by @${pr.user.login}` : ''}.`
      ),
      classification: 'verified_fact',
      evidence: {
        id: `ev-tl-pr-${pr.number}`,
        kind: 'pull_request',
        label: `#${pr.number}`,
        url: pr.html_url,
        classification: 'verified_fact',
      },
    }));

    const decisionPages: StoryPage[] = [
      {
        id: `p-${perspective}-ch-decisions-open`,
        pageNumber: 0,
        chapterId: prChapter.id,
        chapterNumber: prChapter.number,
        layout: 'chapter-opening',
        eyebrow: lt(`Chapter ${prChapter.number} · ${prChapter.period}`),
        headline: prChapter.title,
        lead: prChapter.introduction,
        evidence: prEvidence.slice(0, 2),
        classification: 'editorial_summary',
      },
      {
        id: `p-${perspective}-ch-decisions-detail`,
        pageNumber: 0,
        chapterId: prChapter.id,
        chapterNumber: prChapter.number,
        layout: 'decision',
        eyebrow: lt(isDev ? 'Recorded Decision' : 'Product Direction'),
        headline: lt(`PR #${featuredPr.number}: ${firstLine(featuredPr.title, 72)}`),
        decision: {
          question: lt(firstLine(featuredPr.title, 120)),
          context: lt(
            excerptBody(featuredPr.body, 220) ||
              `Pull request #${featuredPr.number} opened on ${shortDate(featuredPr.created_at)}${featuredPr.user ? ` by @${featuredPr.user.login}` : ''}.`
          ),
          alternatives: [
            lt(
              isDev
                ? `Status observed in repository history: ${featuredPr.merged_at ? 'Merged into codebase' : `Currently ${featuredPr.state}`}.`
                : `Evaluated publicly through GitHub review workflow (${featuredPr.merged_at ? 'adopted' : featuredPr.state}).`
            ),
          ],
          outcome: lt(
            featuredPr.merged_at
              ? `Merged on ${shortDate(featuredPr.merged_at)}. Source evidence is linked directly to PR #${featuredPr.number}.`
              : `Last updated on ${shortDate(featuredPr.updated_at)} with status "${featuredPr.state}".`
          ),
          classification: 'verified_fact',
        },
        evidence: [prEvidence[0]],
        classification: 'verified_fact',
      },
      {
        id: `p-${perspective}-ch-decisions-timeline`,
        pageNumber: 0,
        chapterId: prChapter.id,
        chapterNumber: prChapter.number,
        layout: 'timeline',
        eyebrow: lt('Pull Request Trail'),
        headline: lt(isDev ? 'Recent Technical Proposals' : 'Recent Product Changes'),
        timelineEvents: prTimeline,
        evidence: prEvidence,
        classification: 'verified_fact',
      },
    ];

    chapterPages.push({ chapter: prChapter, pages: decisionPages });
  }

  // --- DISCOVERED CHAPTER C: Proposals That Didn't Ship (only if closed unmerged PRs exist) ---
  if (closedUnmergedPulls.length > 0) {
    const unshippedChapter: StoryChapter = {
      id: 'ch-unshipped',
      number: nextChapterNum(),
      title: lt(isRfcRepo ? 'Proposals That Never Shipped' : 'Paths Explored & Closed'),
      introduction: lt(
        `${closedUnmergedPulls.length} recently updated pull requests were closed without merging — evidence of ideas explored, revised, or superseded.`
      ),
      period,
      category: 'unshipped',
      evidenceCount: Math.min(closedUnmergedPulls.length, 4),
    };
    chapters.push(unshippedChapter);

    const unshippedEv: EvidenceReference[] = closedUnmergedPulls.slice(0, 3).map((pr) => ({
      id: `ev-closed-pr-${pr.number}`,
      kind: 'pull_request',
      label: `PR #${pr.number} (closed)`,
      url: pr.html_url,
      date: shortDate(pr.updated_at),
      classification: 'verified_fact',
    }));

    chapterPages.push({
      chapter: unshippedChapter,
      pages: [
        {
          id: `p-${perspective}-ch-unshipped-open`,
          pageNumber: 0,
          chapterId: unshippedChapter.id,
          chapterNumber: unshippedChapter.number,
          layout: 'chapter-opening',
          eyebrow: lt(`Chapter ${unshippedChapter.number} · Unmerged Evidence`),
          headline: unshippedChapter.title,
          lead: unshippedChapter.introduction,
          evidence: unshippedEv,
          classification: 'evidence_interpretation',
        },
        {
          id: `p-${perspective}-ch-unshipped-evolution`,
          pageNumber: 0,
          chapterId: unshippedChapter.id,
          chapterNumber: unshippedChapter.number,
          layout: 'evolution',
          eyebrow: lt('Superseded & Closed Work'),
          headline: lt('What Closed Proposals Tell Us'),
          evolution: {
            beforeLabel: lt('Closed Without Merge'),
            beforeText: lt(
              closedUnmergedPulls
                .slice(0, 3)
                .map((p) => `#${p.number} (${firstLine(p.title, 58)})`)
                .join(' · ')
            ),
            afterLabel: lt('Editorial Interpretation'),
            afterText: lt(
              isDev
                ? 'Closed unmerged pull requests indicate technical approaches that were superseded, split, or deferred rather than merged as-is.'
                : 'Not every proposed direction ships; recording closed proposals preserves why certain alternatives were set aside.'
            ),
            whyItChanged: lt(
              'Note: GitHub metadata confirms these PRs were closed unmerged; consult the linked threads for exact author rationale.'
            ),
          },
          evidence: unshippedEv,
          classification: 'evidence_interpretation',
        },
      ],
    });
  }

  // --- DISCOVERED CHAPTER D: Community Debates & Issues (only if issues exist) ---
  if (activeIssues.length > 0) {
    const debateChapter: StoryChapter = {
      id: 'ch-discussions',
      number: nextChapterNum(),
      title: lt(isDev ? 'Technical Debates & Open Questions' : 'User Needs & Community Voices'),
      introduction: lt(
        `Tracing the most commented public issues in ${repo.full_name} to see where contributors spent sustained attention.`
      ),
      period,
      category: 'discussions',
      evidenceCount: Math.min(activeIssues.length, 4),
    };
    chapters.push(debateChapter);

    const topIssues = activeIssues.slice(0, 3);
    const issueEv: EvidenceReference[] = topIssues.map((iss) => ({
      id: `ev-issue-${iss.number}`,
      kind: 'issue',
      label: `Issue #${iss.number} (${iss.comments} comments)`,
      url: iss.html_url,
      date: shortDate(iss.updated_at),
      classification: 'verified_fact',
    }));

    chapterPages.push({
      chapter: debateChapter,
      pages: [
        {
          id: `p-${perspective}-ch-discussions-body`,
          pageNumber: 0,
          chapterId: debateChapter.id,
          chapterNumber: debateChapter.number,
          layout: 'discussion',
          eyebrow: lt(`Chapter ${debateChapter.number} · Public Issues`),
          headline: debateChapter.title,
          lead: lt(
            `The most active public issue observed received ${topIssues[0].comments} comments.`
          ),
          discussions: topIssues.map((iss) => ({
            author: iss.user?.login ?? 'contributor',
            originalQuote: firstLine(iss.title, 110),
            context: lt(
              `Issue #${iss.number} (${iss.state}) received ${iss.comments} comments, last updated ${shortDate(iss.updated_at)}.`
            ),
            evidenceUrl: iss.html_url,
            evidenceLabel: `Issue #${iss.number}`,
            classification: 'verified_fact',
          })),
          evidence: issueEv,
          classification: 'verified_fact',
        },
      ],
    });
  }

  // --- DISCOVERED CHAPTER E: Releases & Milestones (only if releases exist) ---
  if (releases.length > 0) {
    const relChapter: StoryChapter = {
      id: 'ch-releases',
      number: nextChapterNum(),
      title: lt(isDev ? 'Releases & Versioning Milestones' : 'Major Product Releases'),
      introduction: lt(
        `${releases.length} recent published releases marking concrete checkpoints in ${repo.name}'s trajectory.`
      ),
      period: `${yearOf(releases[releases.length - 1]?.published_at ?? releases[releases.length - 1]?.created_at)}–${yearOf(releases[0]?.published_at ?? releases[0]?.created_at)}`,
      category: 'releases',
      evidenceCount: Math.min(releases.length, 5),
    };
    chapters.push(relChapter);

    const relEvents: TimelineEvent[] = releases.slice(0, 4).map((rel) => ({
      date: shortDate(rel.published_at ?? rel.created_at),
      title: lt(rel.name?.trim() || rel.tag_name),
      detail: lt(excerptBody(rel.body, 140) || `Published tag ${rel.tag_name}.`),
      classification: 'verified_fact',
      evidence: {
        id: `ev-rel-${rel.id}`,
        kind: 'release',
        label: rel.tag_name,
        url: rel.html_url,
        classification: 'verified_fact',
      },
    }));

    chapterPages.push({
      chapter: relChapter,
      pages: [
        {
          id: `p-${perspective}-ch-releases-tl`,
          pageNumber: 0,
          chapterId: relChapter.id,
          chapterNumber: relChapter.number,
          layout: 'timeline',
          eyebrow: lt(`Chapter ${relChapter.number} · Published Releases`),
          headline: relChapter.title,
          lead: relChapter.introduction,
          timelineEvents: relEvents,
          evidence: releases.slice(0, 4).map((r) => ({
            id: `ev-rel-ref-${r.id}`,
            kind: 'release',
            label: r.tag_name,
            url: r.html_url,
            date: shortDate(r.published_at ?? r.created_at),
            classification: 'verified_fact',
          })),
          classification: 'verified_fact',
        },
      ],
    });
  }

  // --- DISCOVERED CHAPTER F: People Behind the Work (only if contributors exist) ---
  if (contributors.length > 0) {
    const peopleChapter: StoryChapter = {
      id: 'ch-people',
      number: nextChapterNum(),
      title: lt('The People Behind the Work'),
      introduction: lt(
        `Public contributors who helped write ${repo.full_name}'s history — presented as collective authorship, not a productivity ranking.`
      ),
      period,
      category: 'people',
      evidenceCount: contributors.length,
    };
    chapters.push(peopleChapter);

    chapterPages.push({
      chapter: peopleChapter,
      pages: [
        {
          id: `p-${perspective}-ch-people-list`,
          pageNumber: 0,
          chapterId: peopleChapter.id,
          chapterNumber: peopleChapter.number,
          layout: 'people',
          eyebrow: lt(`Chapter ${peopleChapter.number} · Collective Authorship`),
          headline: peopleChapter.title,
          lead: lt(
            'Commit counts are never equated with contribution quality; reviews, discussions, documentation, and issue triage are equally vital.'
          ),
          contributors: contributors.slice(0, 8),
          evidence: [
            {
              id: `ev-contributors-${repo.name}`,
              kind: 'contributor',
              label: 'GitHub Contributors Graph',
              url: `${repo.html_url}/graphs/contributors`,
              classification: 'verified_fact',
            },
          ],
          classification: 'verified_fact',
        },
      ],
    });
  }

  // Assemble final page sequence with Opening + TOC + Chapter Pages + Closing
  const openingPage: StoryPage = {
    id: `p-${perspective}-opening`,
    pageNumber: 1,
    layout: 'opening',
    eyebrow: lt(`${repo.full_name} · ${period}`),
    headline: lt(title),
    lead: lt(subtitle),
    body: [
      lt(
        isDev
          ? `This Developer edition traces the technical evolution of ${repo.full_name} directly from public GitHub evidence (${commits.length} recent commits, ${pulls.length} pull requests, ${issues.length} issues, ${releases.length} releases).`
          : `This Product & Business edition frames ${repo.full_name}'s public history around the problems solved, product directions debated, and milestones shipped across ${period}.`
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

  // Compute start page numbers for TOC (Opening = 1, TOC = 2, Chapters start at 3)
  let cursor = 3;
  const tocEntries = chapterPages.map(({ chapter, pages }) => {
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
    eyebrow: lt('Contents · Discovered From Repository Evidence'),
    headline: lt('Table of Contents'),
    lead: lt(
      `${chapters.length} chapters discovered from public GitHub activity in ${repo.full_name}.`
    ),
    tocEntries,
    evidence: [],
    classification: 'editorial_summary',
  };

  const assembledPages: StoryPage[] = [openingPage, tocPage];
  let pageNum = 3;
  for (const group of chapterPages) {
    for (const p of group.pages) {
      assembledPages.push({ ...p, pageNumber: pageNum });
      pageNum += 1;
    }
  }

  assembledPages.push({
    id: `p-${perspective}-closing`,
    pageNumber: pageNum,
    layout: 'closing',
    eyebrow: lt('Closing Reflection'),
    headline: lt('An Ongoing Collective Story'),
    lead: lt(
      `${repo.full_name} continues to evolve through the decisions, debates and care of its contributors.`
    ),
    body: [
      lt(
        `This edition was assembled from ${commits.length} recent commits, ${pulls.length} pull requests, ${issues.length} public issues, and ${releases.length} releases.`
      ),
      lt(
        'Every verified fact links directly back to its GitHub source so readers can inspect the original context.'
      ),
    ],
    evidence: [
      {
        id: `ev-close-${repo.name}`,
        kind: 'repository',
        label: `Visit ${repo.full_name} on GitHub`,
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
        ? 'Architecture, pull requests, technical decisions & engineering evolution'
        : 'Problems, product milestones, community debates & strategic trade-offs'
    ),
    editorialNote: lt(
      isDev
        ? 'Framed for engineers inspecting architecture, decisions and implementation trail.'
        : 'Framed for product thinkers exploring direction, user needs and key trade-offs.'
    ),
    chapters,
    pages: assembledPages,
  };
}

/**
 * Transforms a real GitHub dataset into a complete, multilingual-ready StoryBook.
 */
export function generateStoryBookFromLiveGitHub(dataset: RawGitHubDataset): StoryBook {
  const { repo, languages, pulls, issues, commits, releases, contributors, limitations } = dataset;
  const owner = repo.owner.login;
  const repoName = repo.name;
  const { title, subtitle } = buildEditorialTitle(owner, repoName, repo.description);
  const visual = deriveVisualIdentity(owner, repoName, repo.language);
  const period = `${yearOf(repo.created_at)}–${yearOf(repo.pushed_at || repo.updated_at)}`;

  const mappedContributors: BookContributor[] = contributors.map((c) => ({
    login: c.login,
    avatarUrl: c.avatar_url,
    profileUrl: c.html_url,
    contributionsCount: c.contributions,
    roleLabel: lt('Public Contributor'),
  }));

  const developerEdition = buildPerspectiveEdition(
    dataset,
    'developer',
    title,
    subtitle,
    mappedContributors
  );
  const productEdition = buildPerspectiveEdition(
    dataset,
    'product',
    title,
    subtitle,
    mappedContributors
  );

  // Unauthenticated public analysis: My Footprint is clearly marked ready for GitHub OAuth
  const footprint: MyFootprintData = {
    username: 'guest-reader',
    relationshipSummary: lt(
      'Public repository analysis mode — connect GitHub OAuth in a future release to map your personal pull requests, reviews and discussions inside this book.'
    ),
    period,
    isIllustrative: true,
    items: pulls.slice(0, 3).map((pr) => ({
      id: `fp-preview-pr-${pr.number}`,
      date: shortDate(pr.merged_at ?? pr.created_at),
      type: 'pull_request',
      title: firstLine(pr.title, 80),
      description: lt(
        `Sample public milestone from ${repo.full_name} (authored by @${pr.user?.login ?? 'contributor'}). Connect GitHub OAuth to filter by your own contributions.`
      ),
      collaborators: mappedContributors.slice(0, 3).map((c) => c.login),
      evidenceUrl: pr.html_url,
      evidenceLabel: `PR #${pr.number}`,
      classification: 'illustrative_demo',
    })),
  };

  return {
    id: `${owner.toLowerCase()}-${repoName.toLowerCase()}`,
    owner,
    repo: repoName,
    repoUrl: repo.html_url,
    title: lt(title),
    subtitle: lt(subtitle),
    description: lt(
      repo.description?.trim() ||
        `A living storybook generated from public GitHub history in ${repo.full_name}.`
    ),
    period,
    createdAt: repo.created_at,
    updatedAt: repo.pushed_at || repo.updated_at,
    primaryLanguage: repo.language ?? 'Markdown',
    languages,
    topics: repo.topics ?? [],
    starsCount: repo.stargazers_count,
    contributorsCount: mappedContributors.length,
    sourceLanguage: 'en',
    bookLanguage: 'en',
    availableReadingLanguages: ['en'],
    provenance: 'live_github',
    provenanceNote: lt(
      `Generated live from the public GitHub REST API for ${repo.full_name} on ${shortDate(new Date().toISOString())}.`
    ),
    limitations: limitations.map((l) => lt(l)),
    evidenceSummary: {
      commitsAnalyzed: commits.length,
      pullRequestsAnalyzed: pulls.length,
      issuesAnalyzed: issues.length,
      releasesAnalyzed: releases.length,
      contributorsObserved: mappedContributors.length,
    },
    visual,
    contributors: mappedContributors,
    userRelationship: lt('Public Reader · Live GitHub Analysis'),
    userContributionsLabel: `${pulls.length} PRs · ${releases.length} releases analyzed`,
    editions: {
      developer: developerEdition,
      product: productEdition,
    },
    footprint,
  };
}
