import type { RawGitHubDataset } from '../github/githubClient';

export type RepositoryArchetypeId =
  | 'passive_fork'
  | 'active_fork'
  | 'benchmark_hub'
  | 'constrained_system'
  | 'curated_collection'
  | 'solo_service'
  | 'collaborative_product';

export interface RepositoryArchetypeProfile {
  id: RepositoryArchetypeId;
  labelEn: string;
  labelPt: string;
  /** 0..1 confidence score based on objective structural signals. */
  confidence: number;
  /** Concrete structural signals that led to this classification. */
  signals: string[];
  /** Secondary hints that could inspire future archetypes (e.g. awesome-list, cli, docs). */
  secondaryTraits: string[];
}

const BENCHMARK_DIR_REGEX =
  /^(participantes|submissions|implementations|solutions|frameworks|entries|benchmarks)\//i;
const LOAD_TEST_REGEX =
  /(k6|gatling|locust|vegeta|hyperfine|stress[-_]?test|load[-_]?test|wrk)/i;
const STUDY_ASSET_EXT_REGEX = /\.(pdf|epub|mobi|djvu|azw3)$/i;
const CODE_FILE_EXT_REGEX = /\.(ts|tsx|js|jsx|py|java|kt|go|rs|rb|cs|php|c|cpp|h|swift|scala)$/i;
const COLLECTION_NAME_REGEX = /(awesome|books?|collection|reading[-_]?list|resources|library|study|cheatsheets?)/i;

/**
 * Deterministic, universal Repository Archetype Classifier.
 * Uses ONLY structural signals (never hardcoded repository or event names).
 */
export function classifyRepositoryArchetype(
  dataset: RawGitHubDataset
): RepositoryArchetypeProfile {
  const { repo, pulls, issues, commits, contributors, stackInspection, topLevelEntries } = dataset;
  const treePaths = stackInspection?.treePaths ?? [];
  const signals: string[] = [];
  const secondaryTraits: string[] = [];

  // Secondary traits (for observability & future archetype discovery)
  const readmeLower = (dataset.readme ?? '').toLowerCase();
  if (/awesome/i.test(repo.name) || (treePaths.length <= 5 && readmeLower.includes('## '))) {
    secondaryTraits.push('curated-list-or-docs');
  }
  if (treePaths.some((p) => /bin\/|cli\./i.test(p))) {
    secondaryTraits.push('cli-tool');
  }
  if (treePaths.some((p) => /\.ipynb$/i.test(p))) {
    secondaryTraits.push('research-notebook');
  }
  if (treePaths.some((p) => /(terraform|\.tf$|k8s\/|helm\/|ansible)/i.test(p))) {
    secondaryTraits.push('infrastructure-as-code');
  }

  // 1. Fork detection (passive mirror vs active divergence)
  if (repo.fork) {
    const ownerCommits = commits.filter(
      (c) => c.author?.login?.toLowerCase() === repo.owner.login.toLowerCase()
    ).length;
    if (ownerCommits === 0) {
      signals.push('repo.fork=true', 'owner_commits_in_sample=0');
      return {
        id: 'passive_fork',
        labelEn: 'Fork Mirror / Bookmark',
        labelPt: 'Fork Espelho / Referência',
        confidence: 0.92,
        signals,
        secondaryTraits,
      };
    }
    signals.push('repo.fork=true', `owner_commits_in_sample=${ownerCommits}`);
    return {
      id: 'active_fork',
      labelEn: 'Active Fork / Custom Edition',
      labelPt: 'Fork Ativo / Customização',
      confidence: 0.85,
      signals,
      secondaryTraits,
    };
  }

  // 2. Benchmark / Challenge / Competition Hub (universal structural signals)
  const benchmarkEntries = new Set(
    treePaths
      .filter((p) => BENCHMARK_DIR_REGEX.test(p))
      .map((p) => p.split('/').slice(0, 2).join('/'))
  );
  const hasLoadTestHarness =
    treePaths.some((p) => LOAD_TEST_REGEX.test(p)) ||
    (topLevelEntries ?? []).some((e) => LOAD_TEST_REGEX.test(e.name));

  if (benchmarkEntries.size >= 4 || (benchmarkEntries.size >= 2 && hasLoadTestHarness)) {
    signals.push(`submission_entries=${benchmarkEntries.size}`);
    if (hasLoadTestHarness) signals.push('load_test_harness_detected');
    return {
      id: 'benchmark_hub',
      labelEn: 'Benchmark & Challenge Hub',
      labelPt: 'Hub de Benchmark & Desafio',
      confidence: 0.9,
      signals,
      secondaryTraits,
    };
  }

  // 3. Constrained System / Performance Implementation (multi-service + resource limits)
  const docker = stackInspection?.docker;
  if (
    docker?.hasResourceLimits &&
    (docker.composeServices.length >= 2 || docker.hasReverseProxy)
  ) {
    signals.push(
      `compose_services=${docker.composeServices.length}`,
      'explicit_resource_limits'
    );
    if (docker.hasReverseProxy) signals.push('reverse_proxy_detected');
    return {
      id: 'constrained_system',
      labelEn: 'Constrained Performance System',
      labelPt: 'Sistema Sob Restrição & Performance',
      confidence: 0.88,
      signals,
      secondaryTraits,
    };
  }

  // 3.5. Curated Study Library / PDF Collection / Awesome List (Archetype #7)
  const allPaths = [
    ...treePaths,
    ...(topLevelEntries ?? []).filter((e) => e.type === 'file').map((e) => e.name),
  ];
  const uniquePaths = Array.from(new Set(allPaths));
  const studyAssetFiles = uniquePaths.filter((p) => STUDY_ASSET_EXT_REGEX.test(p));
  const codeFiles = uniquePaths.filter((p) => CODE_FILE_EXT_REGEX.test(p));
  const isPdfCollection =
    studyAssetFiles.length >= 3 &&
    studyAssetFiles.length >= codeFiles.length;
  const isAwesomeOrReadingRepo =
    COLLECTION_NAME_REGEX.test(repo.name) &&
    codeFiles.length <= 2 &&
    (stackInspection?.frameworks.length ?? 0) === 0 &&
    !docker?.hasDockerfile;

  if (isPdfCollection || isAwesomeOrReadingRepo) {
    if (studyAssetFiles.length > 0) signals.push(`study_assets=${studyAssetFiles.length}`);
    signals.push(`code_files=${codeFiles.length}`);
    if (COLLECTION_NAME_REGEX.test(repo.name)) signals.push('collection_naming_signal');
    return {
      id: 'curated_collection',
      labelEn: 'Curated Library & Study Collection',
      labelPt: 'Biblioteca Curada & Coleção de Estudos',
      confidence: isPdfCollection ? 0.94 : 0.85,
      signals,
      secondaryTraits,
    };
  }

  // 4. Collaborative Product / Long-Lived Engineering Repo
  const totalCommits = dataset.gitArchive?.totalCommits ?? commits.length;
  const isCollaborative =
    pulls.length >= 5 ||
    issues.length >= 5 ||
    contributors.length >= 4 ||
    totalCommits >= 80;

  if (isCollaborative) {
    if (pulls.length >= 5) signals.push(`pulls=${pulls.length}`);
    if (issues.length >= 5) signals.push(`issues=${issues.length}`);
    if (contributors.length >= 4) signals.push(`contributors=${contributors.length}`);
    if (totalCommits >= 80) signals.push(`commits=${totalCommits}`);
    return {
      id: 'collaborative_product',
      labelEn: 'Collaborative Engineering Product',
      labelPt: 'Produto de Engenharia Colaborativo',
      confidence: 0.9,
      signals,
      secondaryTraits,
    };
  }

  // 5. Solo Service / API / Tech Challenge / Focused Project
  signals.push(`pulls=${pulls.length}`, `issues=${issues.length}`, `commits=${totalCommits}`);
  if (stackInspection?.frameworks.length) {
    signals.push(`frameworks=${stackInspection.frameworks.join(',')}`);
  }
  if (docker?.hasDockerfile || docker?.hasCompose) {
    signals.push('containerized');
  }
  return {
    id: 'solo_service',
    labelEn: 'Focused Service / Solo Engineering Project',
    labelPt: 'Serviço / Projeto Solo de Engenharia',
    confidence: 0.86,
    signals,
    secondaryTraits,
  };
}
