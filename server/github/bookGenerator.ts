import { bilingual } from '../../src/lib/i18n';
import type {
  BookContributor,
  BookVisualIdentity,
  LocalizedText,
  MyFootprintData,
  StoryBook,
} from '../../src/types/storybook';
import { composePerspectiveEdition } from '../editorial/bookComposer';
import { runEditorialDiscovery } from '../editorial/discoveryEngine';
import {
  CURRENT_EDITORIAL_ENGINE_VERSION,
  selectNarrativeArc,
} from '../editorial/narrativeArcs';
import { buildEditorialBookPlan } from '../editorial/planningEngine';
import { classifyRepositoryArchetype } from '../editorial/repositoryArchetype';
import { translateEditorialStringToPtBr } from '../editorial/ptBrEditorial';
import { evaluateBookQuality } from '../editorial/qualityGate';
import { buildRealityCheckProfile } from '../editorial/realityCheckEngine';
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

const KNOWN_VISUALS: Record<
  string,
  Partial<BookVisualIdentity> & { title?: string; subtitle?: string }
> = {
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
  'facebook/react': {
    title: 'Inside React',
    subtitle: 'Reconciliation, concurrent rendering and the architecture of declarative UI.',
    coverColor: '#1a2f42',
    coverAccent: '#61dafb',
    spineColor: '#142535',
    textColor: '#f1ece2',
    accentInk: '#256c8a',
    motif: 'constellation',
    spineHeight: 332,
    spineWidth: 56,
    category: 'framework',
  },
  'react/react': {
    title: 'Inside React',
    subtitle: 'Reconciliation, concurrent rendering and the architecture of declarative UI.',
    coverColor: '#1a2f42',
    coverAccent: '#61dafb',
    spineColor: '#142535',
    textColor: '#f1ece2',
    accentInk: '#256c8a',
    motif: 'constellation',
    spineHeight: 332,
    spineWidth: 56,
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
  'redis/redis': {
    title: 'In Memory, On Disk',
    subtitle: 'Data structures, persistence, latency and systems engineering in Redis.',
    coverColor: '#5c2020',
    coverAccent: '#e48978',
    spineColor: '#481818',
    textColor: '#f6ede2',
    accentInk: '#8d2f2b',
    motif: 'monolith',
    spineHeight: 312,
    spineWidth: 50,
    category: 'application',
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

const FALLBACK_PALETTES: Array<
  Omit<BookVisualIdentity, 'spineHeight' | 'spineWidth' | 'category'>
> = [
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

export function deriveVisualIdentity(
  owner: string,
  repo: string,
  language: string | null
): BookVisualIdentity {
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
      : langLower === 'c++' || langLower === 'rust' || langLower === 'c'
        ? 'application'
        : 'library';

  return {
    ...palette,
    spineHeight,
    spineWidth,
    category,
  };
}

export function buildEditorialTitle(
  owner: string,
  repo: string,
  description: string | null,
  archetypeId?: string
): { title: string; titlePt: string; subtitle: string } {
  const key = `${owner}/${repo}`.toLowerCase();
  const known = KNOWN_VISUALS[key];
  if (known?.title && known?.subtitle) {
    return { title: known.title, titlePt: known.title, subtitle: known.subtitle };
  }

  const prettyName = repo
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
  const cleanSubject = repo
    .replace(/^awesome[-_]+/i, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

  let titleEn = `Inside ${prettyName}`;
  let titlePt = `Por Dentro de ${prettyName}`;

  switch (archetypeId) {
    case 'curated_collection':
      titleEn = `${cleanSubject} Field Guide`;
      titlePt = `Guia de Campo: ${cleanSubject}`;
      break;
    case 'systems_engine':
      titleEn = `${prettyName} Internals`;
      titlePt = `Por Dentro de ${prettyName}`;
      break;
    case 'ai_agent_harness':
      titleEn = `Inside ${prettyName}`;
      titlePt = `Arquitetura de ${prettyName}`;
      break;
    case 'skills_or_plugin_registry':
      titleEn = `${prettyName}: Ecosystem & Extensions`;
      titlePt = `${prettyName}: Ecossistema & Extensões`;
      break;
    case 'benchmark_hub':
      titleEn = `Benchmarking ${prettyName}`;
      titlePt = `Benchmarks em ${prettyName}`;
      break;
    case 'constrained_system':
      titleEn = `Engineering ${prettyName}`;
      titlePt = `Engenharia de ${prettyName}`;
      break;
    case 'solo_service':
      titleEn = `Designing ${prettyName}`;
      titlePt = `Projetando ${prettyName}`;
      break;
    case 'collaborative_product':
      titleEn = `Building ${prettyName}`;
      titlePt = `Construindo ${prettyName}`;
      break;
    case 'active_fork':
    case 'passive_fork':
      titleEn = `${prettyName}: Edition Notes`;
      titlePt = `${prettyName}: Notas de Edição`;
      break;
    default:
      titleEn = `Inside ${prettyName}`;
      titlePt = `Por Dentro de ${prettyName}`;
      break;
  }

  return {
    title: titleEn,
    titlePt,
    subtitle:
      description?.trim() ||
      `Architecture, trade-offs, and verified history of ${owner}/${repo}.`,
  };
}

/**
 * Transforms a real GitHub dataset into a complete, multilingual-ready StoryBook
 * using the 4-level Editorial Intelligence Pipeline:
 * 1. Repository Intelligence -> 2. Discovery & Evaluation -> 3. Editorial Planning -> 4. Book Composition
 */
export function generateStoryBookFromLiveGitHub(dataset: RawGitHubDataset): StoryBook {
  const { repo, languages, pulls, issues, commits, releases, contributors, limitations, authorEdition } = dataset;
  const owner = repo.owner.login;
  const repoName = repo.name;
  const archetype = classifyRepositoryArchetype(dataset);
  const baseEditorial = buildEditorialTitle(owner, repoName, repo.description, archetype.id);
  const title = authorEdition?.title ?? baseEditorial.title;
  const titlePt = authorEdition?.title ?? baseEditorial.titlePt;
  const subtitle = authorEdition?.subtitle ?? baseEditorial.subtitle;
  const baseVisual = deriveVisualIdentity(owner, repoName, repo.language);
  const visual: BookVisualIdentity = {
    ...baseVisual,
    ...(authorEdition?.coverColor ? { coverColor: authorEdition.coverColor, spineColor: authorEdition.coverColor } : {}),
    ...(authorEdition?.coverAccent ? { coverAccent: authorEdition.coverAccent } : {}),
  };
  const period = `${yearOf(repo.created_at)}–${yearOf(repo.pushed_at || repo.updated_at)}`;

  const discoveryCatalog = runEditorialDiscovery(dataset);
  const domainByLogin = new Map(
    (discoveryCatalog.understanding.contributorDomains ?? []).map((p) => [
      p.login.toLowerCase(),
      p.domains.join(' · '),
    ])
  );

  const mappedContributors: BookContributor[] = contributors.map((c) => {
    const observedDomains = domainByLogin.get(c.login.toLowerCase());
    return {
      login: c.login,
      avatarUrl: c.avatar_url,
      profileUrl: c.html_url,
      contributionsCount: c.contributions,
      roleLabel: observedDomains
        ? bilingual(`Observed: ${observedDomains}`, `Domínios observados: ${observedDomains}`)
        : bilingual('Public Contributor', 'Contribuidor Público'),
    };
  });

  const devPlan = buildEditorialBookPlan(discoveryCatalog, 'developer', period);
  const productPlan = buildEditorialBookPlan(discoveryCatalog, 'product', period);

  const developerEdition = composePerspectiveEdition(
    dataset,
    discoveryCatalog,
    devPlan,
    title,
    subtitle,
    period,
    mappedContributors
  );
  const productEdition = composePerspectiveEdition(
    dataset,
    discoveryCatalog,
    productPlan,
    title,
    subtitle,
    period,
    mappedContributors
  );

  const qualityReport = evaluateBookQuality(developerEdition, discoveryCatalog);
  const latestEvidenceDate =
    discoveryCatalog.understanding.researchCoverage?.latestEvidenceDate ??
    dataset.latestEvidenceDate;

  const nonBotPulls = pulls.filter(
    (pr) => !/\[bot\]$|^dependabot|^renovate/i.test(pr.user?.login ?? '')
  );
  const footprint: MyFootprintData = {
    username: 'guest-reader',
    relationshipSummary: bilingual(
      'Public repository analysis mode — connect GitHub OAuth to map your personal commits, pull requests, and issues inside this book.',
      'Modo de análise pública — conecte sua conta GitHub para mapear seus commits, pull requests e issues pessoais dentro deste livro.'
    ),
    period,
    isIllustrative: true,
    items: (nonBotPulls.length > 0 ? nonBotPulls : pulls).slice(0, 3).map((pr) => ({
      id: `fp-preview-pr-${pr.number}`,
      date: shortDate(pr.merged_at ?? pr.created_at),
      type: 'pull_request',
      title: firstLine(pr.title, 80),
      description: bilingual(
        `Sample public milestone from ${repo.full_name} (authored by @${pr.user?.login ?? 'contributor'}). Connect GitHub OAuth to filter by your own contributions.`,
        `Marco público de exemplo em ${repo.full_name} (por @${pr.user?.login ?? 'contributor'}). Conecte o GitHub OAuth para filtrar pelas suas próprias contribuições.`
      ),
      collaborators: mappedContributors.slice(0, 3).map((c) => c.login),
      evidenceUrl: pr.html_url,
      evidenceLabel: `PR #${pr.number}`,
      classification: 'illustrative_demo',
    })),
  };

  const narrativeArc = selectNarrativeArc(archetype.id);
  const topModules = (dataset.topLevelEntries ?? [])
    .filter((e) => e.type === 'dir' && !e.name.startsWith('.'))
    .map((e) => e.name)
    .slice(0, 5);
  const accessibleOpening = narrativeArc.buildAccessibleOpening({
    repoName,
    primaryLanguage: repo.language ?? 'Markdown',
    modules: topModules,
  });

  // Inject Layer-1 accessible intuition at the opening of Chapter 01 body page
  const injectLayer1 = (pages: typeof developerEdition.pages) => {
    let injected = false;
    return pages.map((p) => {
      if (!injected && p.chapterNumber === '01' && p.layout !== 'chapter-opening' && p.body) {
        injected = true;
        return { ...p, body: [accessibleOpening, ...p.body] };
      }
      return p;
    });
  };
  developerEdition.pages = injectLayer1(developerEdition.pages);
  productEdition.pages = injectLayer1(productEdition.pages);

  const ptTitle = titlePt;
  const ptSubtitle = repo.description?.trim()
    ? translateEditorialStringToPtBr(subtitle)
    : `Arquitetura, trade-offs e histórico verificado de ${owner}/${repoName}.`;
  const realityCheck = buildRealityCheckProfile(dataset);

  return {
    id: `${owner.toLowerCase()}-${repoName.toLowerCase()}`,
    owner,
    repo: repoName,
    repoUrl: repo.html_url,
    title: bilingual(title, ptTitle),
    subtitle: bilingual(subtitle, ptSubtitle),
    description: lt(discoveryCatalog.understanding.documentedPurpose),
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
    availableReadingLanguages: ['en', 'pt-BR'],
    provenance: 'live_github',
    provenanceNote: bilingual(
      `Generated live via 4-level Editorial Intelligence from ${dataset.gitArchive ? `GitHub REST API + Blobless Git Archive (${dataset.gitArchive.totalCommits.toLocaleString()} commits)` : 'GitHub REST API'} (${discoveryCatalog.overview.totalCandidates} hypotheses evaluated, ${discoveryCatalog.overview.strongOrExceptional} strong/exceptional · Quality Gate ${qualityReport.score}/100).`,
      `Gerado ao vivo via Inteligência Editorial em 4 níveis a partir de ${dataset.gitArchive ? `GitHub REST API + Arquivo Git Blobless (${dataset.gitArchive.totalCommits.toLocaleString()} commits)` : 'GitHub REST API'} (${discoveryCatalog.overview.totalCandidates} hipóteses avaliadas, ${discoveryCatalog.overview.strongOrExceptional} fortes/excepcionais · Quality Gate ${qualityReport.score}/100).`
    ),
    latestEvidenceDate,
    ...(authorEdition ? { authorEdition } : {}),
    editorialEngine: {
      mode: 'deterministic',
      engineVersion: CURRENT_EDITORIAL_ENGINE_VERSION,
      narrativeArc: narrativeArc.id,
      generatedAt: new Date().toISOString(),
    },
    qualityReport,
    realityCheck,
    limitations: limitations.map((l) => lt(l)),
    evidenceSummary: {
      commitsAnalyzed: dataset.gitArchive?.totalCommits ?? commits.length,
      pullRequestsAnalyzed: pulls.length,
      issuesAnalyzed: issues.length,
      releasesAnalyzed: releases.length,
      contributorsObserved: mappedContributors.length,
    },
    visual,
    contributors: mappedContributors,
    userRelationship: bilingual(
      'Public Reader · Live Editorial Investigation',
      'Leitor Público · Investigação Editorial Ao Vivo'
    ),
    userContributionsLabel: `${discoveryCatalog.overview.strongOrExceptional} strong discoveries · ${pulls.length} PRs`,
    editions: {
      developer: developerEdition,
      product: productEdition,
    },
    footprint,
  };
}
