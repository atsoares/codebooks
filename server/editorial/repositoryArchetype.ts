import type { RawGitHubDataset } from '../github/githubClient';

export type RepositoryArchetypeId =
  | 'passive_fork'
  | 'active_fork'
  | 'benchmark_hub'
  | 'constrained_system'
  | 'curated_collection'
  | 'skills_or_plugin_registry'
  | 'ai_agent_harness'
  | 'systems_engine'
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
const SKILLS_REGISTRY_PATH_REGEX = /(^|\/)(skills|plugins|prompts|templates)\/[^/]+\//i;
const AI_AGENT_SIGNAL_REGEX = /\b(mcp|model context protocol|coding agent|agent loop|computer-use|llm|claude code|codex|cursor|tool[-_ ]calling|playwright|mitmproxy|langchain|anthropic|openai)\b/i;
const SYSTEMS_LANG_REGEX = /^(rust|c\+\+|c|zig|go)$/i;
const SYSTEMS_PATH_REGEX = /(^|\/)(crates|src\/runtime|src\/storage|src\/engine|src\/compiler|benchmarks?|benches|kernel|fs|proto)\//i;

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
  const hasNativeSystemsManifest = treePaths.some((p) =>
    /(^|\/)(Cargo\.toml|CMakeLists\.txt|meson\.build|build\.zig)$/i.test(p)
  );
  const benchmarkEntries = new Set(
    treePaths
      .filter((p) => BENCHMARK_DIR_REGEX.test(p))
      .map((p) => p.split('/').slice(0, 2).join('/'))
  );
  const hasLoadTestHarness =
    treePaths.some((p) => LOAD_TEST_REGEX.test(p)) ||
    (topLevelEntries ?? []).some((e) => LOAD_TEST_REGEX.test(e.name));

  if (
    !hasNativeSystemsManifest &&
    (benchmarkEntries.size >= 4 || (benchmarkEntries.size >= 2 && hasLoadTestHarness))
  ) {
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

  // 3.5. Skills / Plugin / Prompt Registry (Archetype #10 — checked before generic curated_collection)
  const allPaths = [
    ...treePaths,
    ...(topLevelEntries ?? []).filter((e) => e.type === 'file').map((e) => e.name),
  ];
  const uniquePaths = Array.from(new Set(allPaths));
  const skillMdFiles = uniquePaths.filter((p) => /(^|\/)SKILL\.md$/i.test(p));
  const skillBuckets = new Set(
    uniquePaths
      .filter((p) => SKILLS_REGISTRY_PATH_REGEX.test(p))
      .map((p) => p.split('/').slice(0, 2).join('/'))
  );
  if (
    skillMdFiles.length >= 3 ||
    (skillBuckets.size >= 4 && /(skills?|plugins?|prompts?)/i.test(repo.name))
  ) {
    signals.push(`skill_manifests=${skillMdFiles.length}`, `registry_entries=${skillBuckets.size}`);
    return {
      id: 'skills_or_plugin_registry',
      labelEn: 'Agent Skills & Plugin Registry',
      labelPt: 'Catálogo de Skills & Plugins',
      confidence: 0.93,
      signals,
      secondaryTraits,
    };
  }

  // 3.6. Curated Study Library / PDF Collection / Awesome List (Archetype #7)
  const studyAssetFiles = uniquePaths.filter((p) => STUDY_ASSET_EXT_REGEX.test(p));
  const codeFiles = uniquePaths.filter((p) => CODE_FILE_EXT_REGEX.test(p));
  const isPdfCollection =
    studyAssetFiles.length >= 3 &&
    studyAssetFiles.length >= codeFiles.length;
  const isAwesomeName = /^awesome[-_]/i.test(repo.name);
  const readmeLinkMatches = (dataset.readme ?? '').match(/^\s*[-*]\s+\[[^\]]+\]\(https?:\/\//gm)?.length ?? 0;
  const isAwesomeOrReadingRepo =
    (isAwesomeName && codeFiles.length <= 12 && !docker?.hasDockerfile) ||
    (readmeLinkMatches >= 12 && codeFiles.length <= 4 && (stackInspection?.frameworks.length ?? 0) === 0) ||
    (COLLECTION_NAME_REGEX.test(repo.name) &&
      codeFiles.length <= 2 &&
      (stackInspection?.frameworks.length ?? 0) === 0 &&
      !docker?.hasDockerfile);

  if (isPdfCollection || isAwesomeOrReadingRepo) {
    if (studyAssetFiles.length > 0) signals.push(`study_assets=${studyAssetFiles.length}`);
    if (readmeLinkMatches >= 6) signals.push(`curated_readme_links=${readmeLinkMatches}`);
    signals.push(`code_files=${codeFiles.length}`);
    if (COLLECTION_NAME_REGEX.test(repo.name)) signals.push('collection_naming_signal');
    return {
      id: 'curated_collection',
      labelEn: isAwesomeName || readmeLinkMatches >= 12 ? 'Curated Field Guide & Almanac' : 'Curated Library & Study Collection',
      labelPt: isAwesomeName || readmeLinkMatches >= 12 ? 'Guia de Campo & Coleção Curada' : 'Biblioteca Curada & Coleção de Estudos',
      confidence: isPdfCollection ? 0.94 : isAwesomeName ? 0.93 : 0.85,
      signals,
      secondaryTraits,
    };
  }

  // 3.7. AI Agent Harness / MCP / Coding Agent Runtime (Archetype #8)
  const agentText = `${repo.name} ${repo.description ?? ''} ${readmeLower.slice(0, 1500)}`;
  const hasAgentFrameworks = (stackInspection?.frameworks ?? []).some((f) =>
    /Anthropic|OpenAI|MCP|Playwright|mitmproxy/i.test(f)
  );
  const hasAgentPaths = uniquePaths.some((p) =>
    /(^|\/)(agent|agents|mcp|tools|prompts|harness|workflows?)\b/i.test(p)
  );
  if (
    (hasAgentFrameworks && (hasAgentPaths || AI_AGENT_SIGNAL_REGEX.test(agentText))) ||
    (hasAgentPaths && AI_AGENT_SIGNAL_REGEX.test(agentText))
  ) {
    if (hasAgentFrameworks) signals.push('agent_or_mcp_frameworks');
    if (hasAgentPaths) signals.push('agent_module_topology');
    signals.push('ai_agent_harness_signals');
    return {
      id: 'ai_agent_harness',
      labelEn: 'AI Agent Harness & MCP Runtime',
      labelPt: 'Harness de Agentes IA & Runtime MCP',
      confidence: 0.9,
      signals,
      secondaryTraits,
    };
  }

  // 3.8. High-Performance Systems Engine (Rust / C++ / C / Go / Zig — Archetype #9)
  const isSystemsLang = Boolean(repo.language && SYSTEMS_LANG_REGEX.test(repo.language));
  const hasSystemsPaths = uniquePaths.some((p) => SYSTEMS_PATH_REGEX.test(p));
  if (isSystemsLang && (hasSystemsPaths || hasNativeSystemsManifest)) {
    signals.push(`systems_language=${repo.language}`);
    if (hasNativeSystemsManifest) signals.push('native_build_manifest');
    if (hasSystemsPaths) signals.push('systems_subsystem_paths');
    return {
      id: 'systems_engine',
      labelEn: 'Systems & High-Performance Engine',
      labelPt: 'Motor de Sistemas & Alta Performance',
      confidence: 0.89,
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
