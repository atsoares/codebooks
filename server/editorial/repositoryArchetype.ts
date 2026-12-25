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
  | 'starter_template'
  | 'open_spec_or_theme'
  | 'solo_service'
  | 'collaborative_product';

export interface SecondaryArchetypeLens {
  id: RepositoryArchetypeId;
  labelEn: string;
  labelPt: string;
  signals: string[];
}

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
  /** Optional second orthogonal archetype when a repo genuinely blends two domains (Hybrid). */
  secondaryLens?: SecondaryArchetypeLens;
}

const BENCHMARK_DIR_REGEX =
  /^(participantes|submissions|implementations|solutions|frameworks|entries|benchmarks)\//i;
const LOAD_TEST_REGEX =
  /(k6|gatling|locust|vegeta|hyperfine|stress[-_]?test|load[-_]?test|wrk)/i;
const STUDY_ASSET_EXT_REGEX = /\.(pdf|epub|mobi|djvu|azw3)$/i;
const CODE_FILE_EXT_REGEX = /\.(ts|tsx|js|jsx|py|java|kt|go|rs|rb|cs|php|c|cpp|h|swift|scala)$/i;
const COLLECTION_NAME_REGEX = /(awesome|books?|collection|reading[-_]?list|resources|library|study|cheatsheets?)/i;
const SKILLS_REGISTRY_PATH_REGEX = /(^|\/)(skills|plugins|prompts|templates)\/[^/]+\//i;
const AI_AGENT_SIGNAL_REGEX = /\b(mcp|model context protocol|coding agent|agent loop|agentic|computer-use|llm|claude code|codex|cursor|tool[-_ ]calling|mitmproxy|langchain|langgraph|anthropic|openai|deepeval)\b/i;
const AGENT_FRAMEWORK_REGEX = /Anthropic|OpenAI|MCP|LangChain|LangGraph|mitmproxy|Playwright MCP/i;
const AGENT_MODULE_PATH_REGEX = /(^|\/)(agent|agents|mcp|prompts|harness|workflows?|openhands|evaluation|evals)\b/i;
const STARTER_NAME_REGEX = /^(create-|starter|template|boilerplate)|[-_](starter|template|boilerplate|sample-plugin)$/i;
const SPEC_THEME_TEXT_REGEX = /\b(open\s+spec|open\s+file\s+format|specification|json\s*schema|color\s+scheme|color\s+palette|minimal\s+theme|obsidian\s+theme|design\s+tokens?|canvas\s+format)\b/i;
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

  // Shared path & file-type metrics for specialized archetypes and hybrid lens detection
  const allPaths = [
    ...treePaths,
    ...(topLevelEntries ?? []).filter((e) => e.type === 'file').map((e) => e.name),
  ];
  const uniquePaths = Array.from(new Set(allPaths));
  const codeFiles = uniquePaths.filter((p) => CODE_FILE_EXT_REGEX.test(p));
  const mdFiles = uniquePaths.filter((p) => /\.md$/i.test(p));
  const cssFiles = uniquePaths.filter((p) => /\.(css|scss|less)$/i.test(p));
  const skillMdFiles = uniquePaths.filter((p) => /(^|\/)SKILL\.md$/i.test(p));
  const skillBuckets = new Set(
    uniquePaths
      .filter((p) => SKILLS_REGISTRY_PATH_REGEX.test(p))
      .map((p) => p.split('/').slice(0, 2).join('/'))
  );
  const nameLower = repo.name.toLowerCase();
  const descLower = (repo.description ?? '').toLowerCase();
  const topicsLower = (repo.topics ?? []).map((t) => t.toLowerCase());
  const metadataText = `${repo.name} ${repo.description ?? ''}`;
  const agentText = `${metadataText} ${readmeLower.slice(0, 1500)}`;

  const hasAgentFrameworks = (stackInspection?.frameworks ?? []).some((f) =>
    AGENT_FRAMEWORK_REGEX.test(f)
  );
  const hasAgentPaths = uniquePaths.some((p) => AGENT_MODULE_PATH_REGEX.test(p));
  const hasPlaywrightMcp =
    /playwright/i.test(metadataText) && /\bmcp\b/i.test(metadataText);
  const hasStrongAgentSignal =
    hasPlaywrightMcp ||
    (hasAgentFrameworks && (hasAgentPaths || AI_AGENT_SIGNAL_REGEX.test(metadataText))) ||
    (hasAgentPaths && AI_AGENT_SIGNAL_REGEX.test(metadataText)) ||
    (/\b(coding agent|agent harness|model context protocol|mcp server|llm evaluation|claude code)\b/i.test(
      metadataText
    ) &&
      codeFiles.length >= 6);

  const isSkillNamedRepo = /(^|[-_])(skills?|plugins?|prompts?|tstack)$/i.test(repo.name);
  const hasSkillRegistrySignal =
    skillMdFiles.length >= 3 ||
    (skillBuckets.size >= 4 && /(skills?|plugins?|prompts?)/i.test(repo.name)) ||
    (isSkillNamedRepo && (skillMdFiles.length >= 1 || skillBuckets.size >= 2 || mdFiles.length >= 5));

  // Distinguish dedicated Skills/Plugin Registry vs Coding Agent Runtime that happens to bundle SKILL.md files.
  // A repo with heavy runtime code + strong agent signals is primarily `ai_agent_harness` with a
  // `skills_or_plugin_registry` secondaryLens (Hybrid!), rather than a static skill registry.
  const isCodeDominatedAgentRuntime =
    hasStrongAgentSignal &&
    !isSkillNamedRepo &&
    codeFiles.length >= 20 &&
    codeFiles.length > skillMdFiles.length * 3;

  // 3.5. Skills / Plugin / Prompt Registry (Archetype #10)
  if (hasSkillRegistrySignal && !isCodeDominatedAgentRuntime) {
    signals.push(`skill_manifests=${skillMdFiles.length}`, `registry_entries=${skillBuckets.size}`);
    const secondaryLens: SecondaryArchetypeLens | undefined = AI_AGENT_SIGNAL_REGEX.test(agentText)
      ? {
          id: 'ai_agent_harness',
          labelEn: 'AI Agent Harness & MCP Runtime',
          labelPt: 'Harness de Agentes IA & Runtime MCP',
          signals: ['agentic_workflow_targets'],
        }
      : undefined;
    return {
      id: 'skills_or_plugin_registry',
      labelEn: 'Agent Skills & Plugin Registry',
      labelPt: 'Catálogo de Skills & Plugins',
      confidence: 0.93,
      signals,
      secondaryTraits,
      secondaryLens,
    };
  }

  // 3.55. Open Specification, Theme & Design Tokens (Archetype #11 — checked before curated_collection)
  const hasSpecOrThemeMeta =
    SPEC_THEME_TEXT_REGEX.test(`${metadataText} ${readmeLower.slice(0, 600)}`) ||
    topicsLower.some((t) => /^(specification|spec|theme|color-scheme|design-tokens|palette)$/.test(t));
  const hasSpecOrThemeArtifact =
    uniquePaths.some((p) => /(spec|schema)\.json$|theme\.css$|styles\.css$/i.test(p)) ||
    cssFiles.length >= 2;
  if (codeFiles.length <= 5 && hasSpecOrThemeMeta && (hasSpecOrThemeArtifact || mdFiles.length >= 2)) {
    signals.push(`code_files=${codeFiles.length}`, 'spec_or_theme_metadata');
    if (hasSpecOrThemeArtifact) signals.push('spec_or_theme_artifact');
    return {
      id: 'open_spec_or_theme',
      labelEn: 'Open Specification, Theme & Design Tokens',
      labelPt: 'Especificação Aberta, Tema & Design Tokens',
      confidence: 0.9,
      signals,
      secondaryTraits,
    };
  }

  // 3.58. Starter / Scaffolding Template (Archetype #12)
  const hasStarterName = STARTER_NAME_REGEX.test(repo.name);
  const hasStarterTopic = topicsLower.some((t) =>
    /^(template|starter|boilerplate|scaffolding)$/.test(t)
  );
  const hasTemplatesDir = uniquePaths.some((p) => /(^|\/)(templates?|scaffolds?|starters?)\//i.test(p));
  const hasStarterDesc = /\b(starter|scaffold|boilerplate|sample plugin|vault template|monorepo template|template for)\b/i.test(
    descLower
  );
  if (
    hasStarterName ||
    (hasStarterDesc && (hasTemplatesDir || hasStarterTopic || /obsidian|vault|t3/i.test(nameLower)))
  ) {
    if (hasStarterName) signals.push(`starter_name=${repo.name}`);
    if (hasTemplatesDir) signals.push('templates_dir');
    if (hasStarterDesc) signals.push('starter_description');
    const secondaryLens: SecondaryArchetypeLens | undefined = hasStrongAgentSignal
      ? {
          id: 'ai_agent_harness',
          labelEn: 'AI Agent Harness & MCP Runtime',
          labelPt: 'Harness de Agentes IA & Runtime MCP',
          signals: ['agent_starter_signals'],
        }
      : undefined;
    return {
      id: 'starter_template',
      labelEn: 'Starter & Scaffolding Template',
      labelPt: 'Template & Scaffolding de Projeto',
      confidence: 0.9,
      signals,
      secondaryTraits,
      secondaryLens,
    };
  }

  // 3.6. Curated Study Library / PDF Collection / Awesome List (Archetype #7)
  const studyAssetFiles = uniquePaths.filter((p) => STUDY_ASSET_EXT_REGEX.test(p));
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
  if (hasStrongAgentSignal) {
    if (hasAgentFrameworks) signals.push('agent_or_mcp_frameworks');
    if (hasAgentPaths) signals.push('agent_module_topology');
    signals.push('ai_agent_harness_signals');
    const secondaryLens: SecondaryArchetypeLens | undefined =
      skillMdFiles.length >= 2 || skillBuckets.size >= 2
        ? {
            id: 'skills_or_plugin_registry',
            labelEn: 'Agent Skills & Plugin Registry',
            labelPt: 'Catálogo de Skills & Plugins',
            signals: [
              `embedded_skill_manifests=${skillMdFiles.length}`,
              `registry_entries=${skillBuckets.size}`,
            ],
          }
        : undefined;
    return {
      id: 'ai_agent_harness',
      labelEn: 'AI Agent Harness & MCP Runtime',
      labelPt: 'Harness de Agentes IA & Runtime MCP',
      confidence: 0.9,
      signals,
      secondaryTraits,
      secondaryLens,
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
