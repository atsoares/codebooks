import { bilingual } from '../../src/lib/i18n';
import type {
  ArchitectureDiagramIR,
  DiagramEdgeIR,
  DiagramLayerKind,
  DiagramNodeIR,
} from '../../src/types/storybook';
import type { RawGitHubDataset } from '../github/githubClient';
import type { RepositoryKnowledgeModel } from './codeIntelligence';

export interface CompiledRepositoryDiagrams {
  layeredArchitecture?: ArchitectureDiagramIR;
  executionFlow?: ArchitectureDiagramIR;
}

const INFRA_ARTIFACT_REGEX =
  /^(Dockerfile(\.[a-z0-9_-]+)?|docker-compose\.ya?ml|wrangler\.(toml|jsonc?)|vercel\.json|netlify\.toml|Makefile|package\.json|pyproject\.toml|Cargo\.toml|go\.mod|\.github\/workflows\/[^/]+\.ya?ml)$/i;

function sanitizeNodeId(raw: string, fallbackIndex: number): string {
  const cleaned = raw
    .replace(/[^a-zA-Z0-9_]/g, '_')
    .replace(/^_+/, '')
    .replace(/_+/g, '_')
    .slice(0, 32);
  if (!cleaned || !/^[a-zA-Z]/.test(cleaned)) {
    return `n_${fallbackIndex}_${cleaned || 'node'}`;
  }
  return cleaned;
}

function sanitizeLabel(raw: string, maxLen = 44): string {
  const cleaned = raw
    .replace(/[;<>"`{}[\]\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 'Component';
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen - 1).trim()}…` : cleaned;
}

function blobUrl(dataset: RawGitHubDataset, filePath: string): string {
  const branch = dataset.repo.default_branch || 'main';
  return `${dataset.repo.html_url}/blob/${branch}/${encodeURI(filePath)}`;
}

function classifySubsystemLayer(
  subsystem: string,
  hasExposedSurface: boolean
): DiagramLayerKind {
  const lower = subsystem.toLowerCase();
  if (/(db|database|store|storage|cache|model|schema|prisma|drizzle|sql|migration|repo)/.test(lower)) {
    return 'data';
  }
  if (/(infra|deploy|docker|ci|workflow|config|terraform|k8s|helm)/.test(lower)) {
    return 'infra';
  }
  if (
    hasExposedSurface ||
    /(^|\/)(src|app|web|ui|components|pages|routes|api|cli|bin|cmd|handlers|controllers|http|mcp)(\/|$)/.test(
      lower
    )
  ) {
    return 'entry';
  }
  return 'core';
}

const LAYER_LABELS: Record<DiagramLayerKind, string> = {
  entry: 'Entry & Surface',
  core: 'Core Engine & Domain',
  data: 'State & Persistence',
  infra: 'Build & Runtime Artifacts',
  external: 'External Dependencies',
};

/**
 * Deterministically compiles a typed node/edge IR into syntax-safe Mermaid `flowchart LR`.
 */
export function compileIrToMermaid(nodes: DiagramNodeIR[], edges: DiagramEdgeIR[]): string {
  const lines: string[] = ['flowchart LR'];
  const layerOrder: DiagramLayerKind[] = ['entry', 'core', 'data', 'infra', 'external'];

  for (const layer of layerOrder) {
    const group = nodes.filter((n) => n.layer === layer);
    if (group.length === 0) continue;
    lines.push(`  subgraph ${layer}["${LAYER_LABELS[layer]}"]`);
    for (const node of group) {
      const display = node.sublabel
        ? `${sanitizeLabel(node.label, 34)} (${sanitizeLabel(node.sublabel, 22)})`
        : sanitizeLabel(node.label, 44);
      lines.push(`    ${node.id}["${display}"]`);
    }
    lines.push('  end');
  }

  for (const edge of edges) {
    if (edge.label) {
      lines.push(`  ${edge.from} -->|"${sanitizeLabel(edge.label, 28)}"| ${edge.to}`);
    } else {
      lines.push(`  ${edge.from} --> ${edge.to}`);
    }
  }

  return lines.join('\n');
}

/**
 * Strict deterministic validator ensuring compiled diagrams have zero broken references,
 * zero duplicate IDs, and zero unsafe Mermaid parse tokens.
 */
export function validateArchitectureDiagramIR(diagram: ArchitectureDiagramIR): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  if (!diagram.nodes || diagram.nodes.length < 2) {
    errors.push('Diagram must contain at least 2 nodes.');
  }

  const nodeIds = new Set<string>();
  for (const node of diagram.nodes) {
    if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(node.id)) {
      errors.push(`Invalid node id "${node.id}".`);
    }
    if (nodeIds.has(node.id)) {
      errors.push(`Duplicate node id "${node.id}".`);
    }
    nodeIds.add(node.id);
    if (/[;<>]/.test(node.label)) {
      errors.push(`Unsafe character in node label "${node.label}".`);
    }
  }

  for (const edge of diagram.edges) {
    if (!nodeIds.has(edge.from)) {
      errors.push(`Edge references unknown source node "${edge.from}".`);
    }
    if (!nodeIds.has(edge.to)) {
      errors.push(`Edge references unknown target node "${edge.to}".`);
    }
    if (edge.label && /[;<>]/.test(edge.label)) {
      errors.push(`Unsafe character in edge label "${edge.label}".`);
    }
  }

  if (!diagram.mermaidCode.startsWith('flowchart ')) {
    errors.push('Compiled Mermaid code must start with "flowchart ".');
  }

  const subgraphCount = (diagram.mermaidCode.match(/^\s*subgraph\s+/gm) ?? []).length;
  const endCount = (diagram.mermaidCode.match(/^\s*end\s*$/gm) ?? []).length;
  if (subgraphCount !== endCount) {
    errors.push(`Unbalanced Mermaid subgraph/end blocks (${subgraphCount} vs ${endCount}).`);
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Compiles up to two verified, syntax-validated diagrams from the static RepositoryKnowledgeModel:
 * 1. `layeredArchitecture` — subsystems, internal import edges, operational artifacts, and key external packages.
 * 2. `executionFlow` — primary AST-verified call chain or exposed runtime entrypoint surface.
 */
export function compileRepositoryDiagrams(
  dataset: RawGitHubDataset,
  km: RepositoryKnowledgeModel
): CompiledRepositoryDiagrams {
  const result: CompiledRepositoryDiagrams = {};

  // --- 1. Layered Architecture Diagram (Concept -> Code) ---
  const subsystemFiles = new Map<string, string[]>();
  const subsystemHasSurface = new Set<string>();
  const fileToSubsystem = new Map<string, string>();

  for (const mod of km.modules) {
    fileToSubsystem.set(mod.filePath, mod.subsystem);
    const list = subsystemFiles.get(mod.subsystem) ?? [];
    list.push(mod.filePath);
    subsystemFiles.set(mod.subsystem, list);
  }
  for (const surf of km.exposedSurfaces) {
    const sub = fileToSubsystem.get(surf.filePath);
    if (sub) subsystemHasSurface.add(sub);
  }

  const rankedSubsystems = [...subsystemFiles.entries()]
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 6);

  const archNodes: DiagramNodeIR[] = [];
  const archEdges: DiagramEdgeIR[] = [];
  const subToNodeId = new Map<string, string>();

  rankedSubsystems.forEach(([sub, files], idx) => {
    const id = sanitizeNodeId(`sub_${sub}`, idx + 1);
    subToNodeId.set(sub, id);
    const representativeFile = files[0];
    archNodes.push({
      id,
      label: sanitizeLabel(sub === '.' ? dataset.repo.name : `${sub}/`),
      sublabel: `${files.length} file${files.length === 1 ? '' : 's'}`,
      layer: classifySubsystemLayer(sub, subsystemHasSurface.has(sub)),
      filePath: representativeFile,
      url: representativeFile ? blobUrl(dataset, representativeFile) : undefined,
    });
  });

  // Add real internal import edges between subsystems
  const seenEdgeKeys = new Set<string>();
  for (const mod of km.modules) {
    const fromId = subToNodeId.get(mod.subsystem);
    if (!fromId) continue;
    for (const imp of mod.imports) {
      if (imp.isExternal || !imp.resolvedPath) continue;
      const targetSub = fileToSubsystem.get(imp.resolvedPath);
      if (!targetSub || targetSub === mod.subsystem) continue;
      const toId = subToNodeId.get(targetSub);
      if (!toId) continue;
      const key = `${fromId}->${toId}`;
      if (!seenEdgeKeys.has(key)) {
        seenEdgeKeys.add(key);
        archEdges.push({ from: fromId, to: toId, label: 'imports' });
      }
    }
  }

  // Add operational / build artifacts (CodeWiki-inspired infra visibility)
  const treePaths = dataset.stackInspection?.treePaths ?? [];
  const infraFiles = treePaths.filter((p) => INFRA_ARTIFACT_REGEX.test(p)).slice(0, 2);
  infraFiles.forEach((infraPath, idx) => {
    const id = sanitizeNodeId(`infra_${infraPath}`, 20 + idx);
    archNodes.push({
      id,
      label: sanitizeLabel(infraPath.split('/').pop() ?? infraPath),
      sublabel: infraPath.includes('.github/workflows') ? 'CI' : 'Runtime/Build',
      layer: 'infra',
      filePath: infraPath,
      url: blobUrl(dataset, infraPath),
    });
    if (archNodes.length > 1 && subToNodeId.size > 0) {
      const firstSubId = subToNodeId.values().next().value;
      if (firstSubId) {
        archEdges.push({ from: id, to: firstSubId, label: 'configures' });
      }
    }
  });

  // Add top 2 external packages verified by imports
  const topExternalPkgs = Object.entries(km.dependencyToSubsystems)
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 2);
  topExternalPkgs.forEach(([pkg, subs], idx) => {
    const id = sanitizeNodeId(`ext_${pkg}`, 40 + idx);
    archNodes.push({
      id,
      label: sanitizeLabel(pkg),
      sublabel: 'package',
      layer: 'external',
    });
    for (const sub of subs.slice(0, 2)) {
      const fromId = subToNodeId.get(sub);
      if (fromId) {
        const key = `${fromId}->${id}`;
        if (!seenEdgeKeys.has(key)) {
          seenEdgeKeys.add(key);
          archEdges.push({ from: fromId, to: id, label: 'uses' });
        }
      }
    }
  });

  if (archNodes.length >= 2) {
    const mermaidCode = compileIrToMermaid(archNodes, archEdges);
    const candidate: ArchitectureDiagramIR = {
      kind: 'layered_architecture',
      title: bilingual(
        `Verified System Map: ${dataset.repo.name}`,
        `Mapa Verificado do Sistema: ${dataset.repo.name}`
      ),
      caption: bilingual(
        `Deterministically compiled from ${km.analyzedFileCount} analyzed source module(s), internal imports, and operational artifacts.`,
        `Compilado deterministicamente a partir de ${km.analyzedFileCount} módulo(s) analisado(s), imports internos e artefatos operacionais.`
      ),
      nodes: archNodes,
      edges: archEdges,
      mermaidCode,
    };
    if (validateArchitectureDiagramIR(candidate).valid) {
      result.layeredArchitecture = candidate;
    }
  }

  // --- 2. Verified Execution Flow Diagram ---
  if (km.callFlows.length > 0) {
    const flow = km.callFlows[0]!;
    const flowNodes: DiagramNodeIR[] = [];
    const flowEdges: DiagramEdgeIR[] = [];

    const entryId = sanitizeNodeId(`entry_${flow.orchestratorFunction}`, 1);
    flowNodes.push({
      id: entryId,
      label: sanitizeLabel(`${flow.orchestratorFunction}()`),
      sublabel: sanitizeLabel(flow.orchestratorFile.split('/').pop() ?? flow.orchestratorFile, 24),
      layer: 'entry',
      filePath: flow.orchestratorFile,
      url: blobUrl(dataset, flow.orchestratorFile),
    });

    let prevId = entryId;
    flow.steps.slice(0, 6).forEach((step, idx) => {
      const stepId = sanitizeNodeId(`step_${idx + 1}_${step.callee}`, idx + 2);
      const fileLabel = step.targetModule
        ? step.targetModule.split('/').pop() ?? step.targetModule
        : 'local';
      flowNodes.push({
        id: stepId,
        label: sanitizeLabel(`${step.callee}()`),
        sublabel: sanitizeLabel(fileLabel, 24),
        layer: idx === flow.steps.length - 1 ? 'data' : 'core',
        filePath: step.targetModule,
        url: step.targetModule ? blobUrl(dataset, step.targetModule) : undefined,
      });
      flowEdges.push({
        from: prevId,
        to: stepId,
        label: step.isAsync ? 'await' : 'calls',
      });
      prevId = stepId;
    });

    if (flowNodes.length >= 2) {
      const mermaidCode = compileIrToMermaid(flowNodes, flowEdges);
      const candidate: ArchitectureDiagramIR = {
        kind: 'execution_flow',
        title: bilingual(
          `Verified Execution Flow: ${flow.orchestratorFunction}()`,
          `Fluxo de Execução Verificado: ${flow.orchestratorFunction}()`
        ),
        caption: bilingual(
          `AST-verified call sequence starting in ${flow.orchestratorFile} (${flow.steps.length} step(s)).`,
          `Sequência de chamadas verificada via AST a partir de ${flow.orchestratorFile} (${flow.steps.length} etapa(s)).`
        ),
        nodes: flowNodes,
        edges: flowEdges,
        mermaidCode,
      };
      if (validateArchitectureDiagramIR(candidate).valid) {
        result.executionFlow = candidate;
      }
    }
  }

  return result;
}
