/**
 * Stage 4 — Structured Knowledge & Evidence Model (`server/editorial/knowledgeModel.ts`).
 *
 * Transforms raw Etapa 3 code/doc/test readings (`RepositoryKnowledgeModel`) + Git/GitHub
 * artifacts into an epistemically disciplined Knowledge Graph where:
 *   - Facts, Inferences, Hypotheses, and Gaps are strictly separated;
 *   - Every claim carries explicit Provenance + Confidence level;
 *   - The number of Knowledge Units emerges organically from what was actually discovered
 *     (never capped to an arbitrary fixed chapter count, never requiring arbitrary 2-file minimums);
 *   - Core invariant: NO claim may exceed what its cited evidence proves.
 */
import type { RawGitHubDataset } from '../github/githubClient';
import {
  buildRepositoryKnowledgeModel,
  type RepositoryKnowledgeModel,
} from './codeIntelligence';
import type { RepositoryArchetypeId } from './repositoryArchetype';

/**
 * Archetype-specific comprehension question profiles (EP-10).
 * Executable systems (collaborative_product, ai_agent_harness, solo_service) use Q1..Q7;
 * specialized archetypes define their own domain-native comprehension questions.
 */
export const ARCHETYPE_QUESTION_PROFILES: Record<RepositoryArchetypeId, string[]> = {
  collaborative_product: [
    'Q1: How does a request enter the system?',
    'Q2: Which components participate in core execution flows?',
    'Q3: Where are validation rules and invariants enforced?',
    'Q4: How are data shapes transformed across layers?',
    'Q5: Which architectural decisions are verifiable in docs/ADRs?',
    'Q6: What do automated tests explicitly guarantee?',
    'Q7: What depends on runtime configuration and cannot be proven statically?',
  ],
  ai_agent_harness: [
    'Q1: Which MCP tools, CLI commands, or agent hooks expose capabilities?',
    'Q2: How does the agent execution loop / orchestration flow run?',
    'Q3: Which safety, permission, and schema guards constrain agent actions?',
    'Q4: How are context, embeddings, or tool payloads transformed?',
    'Q5: Which ADRs and protocol trade-offs shaped v1 -> v2?',
    'Q6: What do automated tests and evals (recall@k, MRR, safety) verify?',
    'Q7: Which model keys, provider bindings, and external services govern runtime?',
  ],
  solo_service: [
    'Q1: Which endpoints or CLI commands expose this service?',
    'Q2: How does the core request/processing pipeline execute?',
    'Q3: Which validation and resilience guards exist?',
    'Q4: How are inputs/DTOs mapped to outputs?',
    'Q5: What key technical choices shaped the service?',
    'Q6: What do unit/integration tests verify?',
    'Q7: Which runtime env vars, containers, or external APIs are required?',
  ],
  systems_engine: [
    'Q1: What public API, wire protocol, or CLI interface does the engine expose?',
    'Q2: How do storage, concurrency, and scheduling subsystems execute?',
    'Q3: Which memory, consistency, and crash-recovery invariants protect data?',
    'Q4: How are bytes/records serialized, indexed, and transformed?',
    'Q5: Which performance/latency trade-offs are documented?',
    'Q6: What do unit tests, fuzzers, or benchmarks guarantee?',
    'Q7: Which hardware, OS, or runtime flags control real performance?',
  ],
  starter_template: [
    'T1: Which stack and packages come pre-wired out of the box?',
    'T2: How does the CLI/scaffolding assemble a new project?',
    'T3: Which opinionated defaults and validation conventions are enforced?',
    'T4: Where are the safe extension and customization seams?',
    'T5: What upgrade and maintenance trade-offs come with this starter?',
  ],
  open_spec_or_theme: [
    'S1: What open file format, schema, or visual token system is specified?',
    'S2: What are the core primitives, required fields, and constraints?',
    'S3: How does the specification guarantee portability across tools?',
    'S4: How are versions and extensions handled without breaking clients?',
  ],
  skills_or_plugin_registry: [
    'K1: How are reusable skills, plugins, or prompts organized and discovered?',
    'K2: What manifest contract (e.g., SKILL.md) governs activation and inputs?',
    'K3: Which AI agent runtimes or editors are targeted?',
    'K4: How can teams compose, extend, or evaluate skills safely?',
  ],
  curated_collection: [
    'C1: What problem domain does this curated guide map?',
    'C2: How are the resources/tools categorized and compared?',
    'C3: When should a practitioner choose each highlighted option?',
    'C4: Which recent community additions signal emerging trends?',
  ],
  benchmark_hub: [
    'B1: What workload, constraints, and scoring rules define the benchmark?',
    'B2: How are competing implementations structured and compared?',
    'B3: How does the load-test harness measure latency and throughput?',
    'B4: What architectural patterns separate top-performing entries?',
  ],
  constrained_system: [
    'R1: What hard CPU, memory, or latency limits constrain this system?',
    'R2: How do services, proxies, and queues fit inside the resource budget?',
    'R3: Which trade-offs sacrifice generality for predictable throughput?',
    'R4: What do stress tests or container limits verify?',
  ],
  active_fork: [
    'F1: What upstream project was forked and why?',
    'F2: Which concrete commits/modules diverge from upstream?',
    'F3: What custom capabilities or constraints does the fork introduce?',
  ],
  passive_fork: [
    'P1: What upstream repository is mirrored here?',
    'P2: Is there any local divergence or is it strictly a bookmark/reference?',
  ],
};

export type EpistemicConfidence =
  | 'verified_ast'
  | 'verified_test'
  | 'verified_doc'
  | 'verified_git'
  | 'inferred_correlation';

export interface ProvenanceRef {
  kind: 'source_file' | 'test_file' | 'arch_doc' | 'commit' | 'pull_request' | 'manifest';
  identifier: string;
  url: string;
  lineRange?: { start: number; end: number };
}

export interface KnowledgeClaim {
  statementEn: string;
  statementPt: string;
  confidence: EpistemicConfidence;
  provenance: ProvenanceRef[];
}

export type KnowledgeUnitKind =
  | 'request_surface'
  | 'execution_flow'
  | 'domain_invariants'
  | 'data_transformations'
  | 'test_guarantees'
  | 'architectural_decisions'
  | 'runtime_boundaries';

export interface KnowledgeUnit {
  id: string;
  kind: KnowledgeUnitKind;
  /** Maps directly to the 7-Question Comprehension Benchmark (Q1..Q7). */
  benchmarkQuestion: 'Q1' | 'Q2' | 'Q3' | 'Q4' | 'Q5' | 'Q6' | 'Q7';
  titleEn: string;
  titlePt: string;
  facts: KnowledgeClaim[];
  inferences: KnowledgeClaim[];
  gaps: string[];
  relatedUnitIds: string[];
  /** 0..100 evidence sufficiency score based strictly on verified provenance. */
  sufficiencyScore: number;
}

export interface RepositoryKnowledgeGraph {
  repoFullName: string;
  generatedAt: string;
  readingStats: {
    sourceFilesAnalyzed: number;
    testFilesAnalyzed: number;
    archDocsAnalyzed: number;
    routesOrToolsFound: number;
    verifiedCallFlowsFound: number;
    validationSchemasFound: number;
    runtimeBindingsFound: number;
  };
  units: KnowledgeUnit[];
  /** Quick coverage map showing which of the 7 benchmark questions have verified facts. */
  questionCoverage: Record<'Q1' | 'Q2' | 'Q3' | 'Q4' | 'Q5' | 'Q6' | 'Q7', 'verified' | 'partial' | 'missing'>;
}

function blobUrl(
  dataset: RawGitHubDataset,
  filePath: string,
  lineRange?: { start: number; end: number }
): string {
  const branch = dataset.repo.default_branch || 'main';
  const base = `${dataset.repo.html_url}/blob/${branch}/${encodeURI(filePath)}`;
  if (lineRange && lineRange.start > 0) {
    return lineRange.end > lineRange.start
      ? `${base}#L${lineRange.start}-L${lineRange.end}`
      : `${base}#L${lineRange.start}`;
  }
  return base;
}

function fileRef(
  dataset: RawGitHubDataset,
  filePath: string,
  kind: ProvenanceRef['kind'] = 'source_file',
  lineRange?: { start: number; end: number }
): ProvenanceRef {
  const label =
    lineRange && lineRange.start > 0
      ? `${filePath}:L${lineRange.start}${lineRange.end > lineRange.start ? `-L${lineRange.end}` : ''}`
      : filePath;
  return {
    kind,
    identifier: label,
    url: blobUrl(dataset, filePath, lineRange),
    ...(lineRange && lineRange.start > 0 ? { lineRange } : {}),
  };
}

function computeSufficiency(facts: KnowledgeClaim[], hasCrossProvenance: boolean): number {
  if (facts.length === 0) return 0;
  const base = Math.min(80, facts.length * 22);
  const bonus = hasCrossProvenance ? 20 : 10;
  return Math.min(100, base + bonus);
}

/**
 * Builds the Stage 4 Repository Knowledge & Evidence Graph from Etapa 3 readings + Git metadata.
 */
export function buildRepositoryKnowledgeGraph(
  dataset: RawGitHubDataset,
  existingReading?: RepositoryKnowledgeModel
): RepositoryKnowledgeGraph {
  const km = existingReading ?? buildRepositoryKnowledgeModel(dataset);
  const units: KnowledgeUnit[] = [];

  // 1. Q1 — Request / Entrypoint Surface (HTTP Routes & MCP Tools)
  if (km.exposedSurfaces.length > 0) {
    const httpRoutes = km.exposedSurfaces.filter((s) => s.kind === 'http_route');
    const mcpTools = km.exposedSurfaces.filter((s) => s.kind === 'mcp_tool');
    const facts: KnowledgeClaim[] = [];

    if (mcpTools.length > 0) {
      for (const tool of mcpTools.slice(0, 8)) {
        const callsStr =
          tool.invokedSymbols.length > 0
            ? ` invokes ${tool.invokedSymbols.join(', ')}`
            : ' registered in entrypoint';
        const callsPt =
          tool.invokedSymbols.length > 0
            ? ` invoca ${tool.invokedSymbols.join(', ')}`
            : ' registrada no entrypoint';
        facts.push({
          statementEn: `MCP tool \`${tool.nameOrPath}\` (${tool.filePath})${callsStr}.`,
          statementPt: `Tool MCP \`${tool.nameOrPath}\` (${tool.filePath})${callsPt}.`,
          confidence: 'verified_ast',
          provenance: [
            fileRef(
              dataset,
              tool.filePath,
              'source_file',
              tool.startLine ? { start: tool.startLine, end: tool.endLine ?? tool.startLine } : undefined
            ),
          ],
        });
      }
    }

    if (httpRoutes.length > 0) {
      const groupedByPrefix = new Map<string, typeof httpRoutes>();
      for (const r of httpRoutes) {
        const segs = r.nameOrPath.split('/').filter(Boolean);
        const prefix = segs.length >= 2 ? `/${segs[0]}/${segs[1]}` : `/${segs[0] ?? ''}`;
        const list = groupedByPrefix.get(prefix) ?? [];
        list.push(r);
        groupedByPrefix.set(prefix, list);
      }
      for (const [prefix, routes] of [...groupedByPrefix.entries()].slice(0, 6)) {
        const sample = routes
          .slice(0, 4)
          .map((r) => `${r.method} ${r.nameOrPath}${r.invokedSymbols.length ? ` (→ ${r.invokedSymbols.slice(0, 2).join(', ')})` : ''}`)
          .join('; ');
        facts.push({
          statementEn: `HTTP surface \`${prefix}/*\` (${routes.length} route(s)): ${sample}.`,
          statementPt: `Superfície HTTP \`${prefix}/*\` (${routes.length} rota(s)): ${sample}.`,
          confidence: 'verified_ast',
          provenance: [
            fileRef(
              dataset,
              routes[0].filePath,
              'source_file',
              routes[0].startLine
                ? { start: routes[0].startLine, end: routes[0].endLine ?? routes[0].startLine }
                : undefined
            ),
          ],
        });
      }
    }

    const inferences: KnowledgeClaim[] = [];
    if (httpRoutes.length > 0 && km.validationSchemas.length > 0) {
      inferences.push({
        statementEn: `Incoming requests on ${httpRoutes[0].filePath} are validated against explicit Zod schemas (${km.validationSchemas.slice(0, 3).map((s) => s.name).join(', ')}) before reaching core handlers.`,
        statementPt: `Requisições recebidas em ${httpRoutes[0].filePath} são validadas por schemas Zod explícitos (${km.validationSchemas.slice(0, 3).map((s) => s.name).join(', ')}) antes de atingir os handlers centrais.`,
        confidence: 'inferred_correlation',
        provenance: [fileRef(dataset, httpRoutes[0].filePath)],
      });
    }

    units.push({
      id: 'ku-request-surface',
      kind: 'request_surface',
      benchmarkQuestion: 'Q1',
      titleEn:
        mcpTools.length > 0
          ? `MCP Protocol Surface & Tool Dispatch in ${dataset.repo.name}`
          : `HTTP Request Surface & Entrypoints in ${dataset.repo.name}`,
      titlePt:
        mcpTools.length > 0
          ? `Superfície MCP & Despacho de Tools em ${dataset.repo.name}`
          : `Superfície HTTP & Entrypoints em ${dataset.repo.name}`,
      facts,
      inferences,
      gaps: [
        'Static route/tool extraction verifies registered handlers, not runtime middleware ordering or external proxy/WAF rules.',
      ],
      relatedUnitIds: ['ku-execution-flow', 'ku-domain-invariants'],
      sufficiencyScore: computeSufficiency(facts, inferences.length > 0),
    });
  }

  // 2. Q2 — Verified Behavioral Execution Flows (AST Call Chains)
  if (km.callFlows.length > 0) {
    const facts: KnowledgeClaim[] = km.callFlows.slice(0, 4).map((cf) => {
      const chain = cf.steps
        .map(
          (s) =>
            `${s.isAsync ? 'await ' : ''}\`${s.callee}()\` (${s.targetModule?.split('/').pop() ?? 'local'})`
        )
        .join(' → ');
      const files = Array.from(
        new Set([
          cf.orchestratorFile,
          ...cf.steps.map((s) => s.targetModule).filter((x): x is string => Boolean(x)),
        ])
      );
      return {
        statementEn: `\`${cf.orchestratorFunction}(${cf.params.join(', ')})\` in \`${cf.orchestratorFile}\` executes: ${chain}.`,
        statementPt: `\`${cf.orchestratorFunction}(${cf.params.join(', ')})\` em \`${cf.orchestratorFile}\` executa: ${chain}.`,
        confidence: 'verified_ast',
        provenance: files.slice(0, 5).map((f) =>
          f === cf.orchestratorFile && cf.startLine
            ? fileRef(dataset, f, 'source_file', { start: cf.startLine, end: cf.endLine ?? cf.startLine })
            : fileRef(dataset, f)
        ),
      };
    });

    units.push({
      id: 'ku-execution-flow',
      kind: 'execution_flow',
      benchmarkQuestion: 'Q2',
      titleEn: `Verified Execution Flows & Orchestration in ${dataset.repo.name}`,
      titlePt: `Fluxos de Execução Verificados & Orquestração em ${dataset.repo.name}`,
      facts,
      inferences: [],
      gaps: [
        'AST call flows verify direct static calls inside analyzed functions; dynamic callbacks, event buses, queues, or dependency injection require runtime tracing.',
      ],
      relatedUnitIds: ['ku-request-surface', 'ku-data-transformations', 'ku-runtime-boundaries'],
      sufficiencyScore: computeSufficiency(facts, km.callFlows.some((c) => c.steps.length >= 4)),
    });
  }

  // 3. Q3 — Domain Rules, Validation Schemas & Conditional Guards
  const allGuards = Array.from(new Set(km.callFlows.flatMap((c) => c.conditionalGuards)));
  if (km.validationSchemas.length > 0 || allGuards.length > 0) {
    const facts: KnowledgeClaim[] = [];
    for (const sc of km.validationSchemas.slice(0, 6)) {
      facts.push({
        statementEn: `Zod contract \`${sc.name}\` in \`${sc.filePath}\` enforces fields: ${sc.fields.join(', ') || 'validated object'}.`,
        statementPt: `Contrato Zod \`${sc.name}\` em \`${sc.filePath}\` impõe os campos: ${sc.fields.join(', ') || 'objeto validado'}.`,
        confidence: 'verified_ast',
        provenance: [fileRef(dataset, sc.filePath)],
      });
    }
    if (allGuards.length > 0) {
      facts.push({
        statementEn: `Explicit AST branch guards verified in orchestrators: ${allGuards.slice(0, 4).join(' | ')}.`,
        statementPt: `Guardas condicionais verificados via AST nos orquestradores: ${allGuards.slice(0, 4).join(' | ')}.`,
        confidence: 'verified_ast',
        provenance: km.callFlows.slice(0, 2).map((c) => fileRef(dataset, c.orchestratorFile)),
      });
    }

    units.push({
      id: 'ku-domain-invariants',
      kind: 'domain_invariants',
      benchmarkQuestion: 'Q3',
      titleEn: `Validation Contracts, Guards & Invariants in ${dataset.repo.name}`,
      titlePt: `Contratos de Validação, Guardas & Invariantes em ${dataset.repo.name}`,
      facts,
      inferences: [],
      gaps: [
        'Static inspection captures declared schemas and top-level guards; database constraints, RLS policies, or external IAM rules must be verified separately.',
      ],
      relatedUnitIds: ['ku-test-guarantees', 'ku-request-surface'],
      sufficiencyScore: computeSufficiency(facts, km.testGuarantees.length > 0),
    });
  }

  // 4. Q4 — Data Transformations (Typed Exported Signatures + Multi-Language Anchored Symbols)
  const typedTransforms = km.modules
    .flatMap((m) =>
      m.exports
        .filter((e) => e.kind === 'function' && e.returnType && e.returnType !== 'void')
        .map((e) => ({ mod: m, sym: e }))
    )
    .slice(0, 8);

  const genericAnchoredSymbols =
    typedTransforms.length === 0
      ? km.modules
          .flatMap((m) =>
            m.exports
              .filter((e) => (e.kind === 'class' || e.kind === 'function') && Boolean(e.startLine))
              .map((e) => ({ mod: m, sym: e }))
          )
          .slice(0, 8)
      : [];

  if (typedTransforms.length > 0 || genericAnchoredSymbols.length > 0) {
    const facts: KnowledgeClaim[] =
      typedTransforms.length > 0
        ? typedTransforms.map(({ mod, sym }) => ({
            statementEn: `\`${sym.name}(${(sym.paramTypes ?? []).join(', ')}) → ${sym.returnType}\` in \`${mod.filePath}\`${sym.docSummary ? ` — ${sym.docSummary}` : ''}.`,
            statementPt: `\`${sym.name}(${(sym.paramTypes ?? []).join(', ')}) → ${sym.returnType}\` em \`${mod.filePath}\`${sym.docSummary ? ` — ${sym.docSummary}` : ''}.`,
            confidence: 'verified_ast',
            provenance: [
              fileRef(
                dataset,
                mod.filePath,
                'source_file',
                sym.startLine ? { start: sym.startLine, end: sym.endLine ?? sym.startLine } : undefined
              ),
            ],
          }))
        : genericAnchoredSymbols.map(({ mod, sym }) => ({
            statementEn: `${sym.kind === 'class' ? 'Class/Module' : 'Method'} \`${sym.name}${sym.kind === 'function' ? '()' : ''}\` defined in \`${mod.filePath}\` (${mod.language}).`,
            statementPt: `${sym.kind === 'class' ? 'Classe/Módulo' : 'Método'} \`${sym.name}${sym.kind === 'function' ? '()' : ''}\` definido em \`${mod.filePath}\` (${mod.language}).`,
            confidence: 'verified_ast',
            provenance: [
              fileRef(
                dataset,
                mod.filePath,
                'source_file',
                sym.startLine ? { start: sym.startLine, end: sym.endLine ?? sym.startLine } : undefined
              ),
            ],
          }));

    units.push({
      id: 'ku-data-transformations',
      kind: 'data_transformations',
      benchmarkQuestion: 'Q4',
      titleEn: `Data Transformations & Type Contracts in ${dataset.repo.name}`,
      titlePt: `Transformações de Dados & Contratos de Tipo em ${dataset.repo.name}`,
      facts,
      inferences: [],
      gaps: [
        'Type signatures document compile-time data shapes; runtime serialization/deserialization edge cases depend on actual payloads.',
      ],
      relatedUnitIds: ['ku-execution-flow', 'ku-domain-invariants'],
      sufficiencyScore: computeSufficiency(facts, facts.length >= 3),
    });
  }

  // 5. Q5 — Verifiable Architectural Decisions (Architecture Docs + ADRs)
  const adrCommits = dataset.commits
    .filter((c) => /\bADR[-_ ]?0*\d{1,3}\b/i.test(c.commit.message))
    .slice(0, 6);
  if (km.docSections.length > 0 || adrCommits.length > 0) {
    const facts: KnowledgeClaim[] = [];
    for (const sec of km.docSections.slice(0, 5)) {
      facts.push({
        statementEn: `[${sec.docPath}] **${sec.heading}:** ${sec.summary}`,
        statementPt: `[${sec.docPath}] **${sec.heading}:** ${sec.summary}`,
        confidence: 'verified_doc',
        provenance: [{ kind: 'arch_doc', identifier: sec.docPath, url: sec.docUrl }],
      });
    }
    for (const c of adrCommits.slice(0, 4)) {
      const subject = c.commit.message.split('\n')[0].trim();
      facts.push({
        statementEn: `Verified ADR commit \`${c.sha.slice(0, 7)}\`: ${subject}`,
        statementPt: `Commit de ADR verificado \`${c.sha.slice(0, 7)}\`: ${subject}`,
        confidence: 'verified_git',
        provenance: [{ kind: 'commit', identifier: c.sha.slice(0, 7), url: c.html_url }],
      });
    }

    units.push({
      id: 'ku-architectural-decisions',
      kind: 'architectural_decisions',
      benchmarkQuestion: 'Q5',
      titleEn: `Verifiable Architectural Decisions & Design Boundaries in ${dataset.repo.name}`,
      titlePt: `Decisões Arquiteturais Verificáveis & Fronteiras em ${dataset.repo.name}`,
      facts,
      inferences: [],
      gaps: [
        'Documentation and ADR commit subjects express design intent; full rejected-alternative rationale requires reading each individual ADR body or PR review thread.',
      ],
      relatedUnitIds: ['ku-execution-flow', 'ku-test-guarantees'],
      sufficiencyScore: computeSufficiency(facts, km.docSections.length > 0 && adrCommits.length > 0),
    });
  }

  // 6. Q6 — Verified Test Guarantees (What Tests Actually Prove)
  if (km.testGuarantees.length > 0) {
    const facts: KnowledgeClaim[] = km.testGuarantees.slice(0, 6).map((tg) => ({
      statementEn: `\`${tg.testFile}\`${tg.suite ? ` (${tg.suite})` : ''} verifies: ${tg.assertions.slice(0, 4).join('; ')}.`,
      statementPt: `\`${tg.testFile}\`${tg.suite ? ` (${tg.suite})` : ''} garante: ${tg.assertions.slice(0, 4).join('; ')}.`,
      confidence: 'verified_test',
      provenance: [fileRef(dataset, tg.testFile, 'test_file')],
    }));

    units.push({
      id: 'ku-test-guarantees',
      kind: 'test_guarantees',
      benchmarkQuestion: 'Q6',
      titleEn: `What Automated Tests Explicitly Guarantee in ${dataset.repo.name}`,
      titlePt: `O Que os Testes Automatizados Garantem em ${dataset.repo.name}`,
      facts,
      inferences: [],
      gaps: [
        'Test assertions prove specified behaviors exist in the test suite; actual pass/fail status requires executing the test runner in CI or locally.',
      ],
      relatedUnitIds: ['ku-domain-invariants', 'ku-execution-flow'],
      sufficiencyScore: computeSufficiency(facts, km.testGuarantees.length >= 3),
    });
  }

  // 7. Q7 — Concrete Runtime Boundaries (EP-09: Categorized into Secrets, Integration/Network, Execution/Limits)
  if (km.runtimeDependencies.length > 0 || km.globalRuntimeLimitations.length > 0) {
    const facts: KnowledgeClaim[] = [];
    const allDeps = km.runtimeDependencies;
    const secrets = allDeps.filter((d) =>
      /(SECRET|TOKEN|KEY|PASSWORD|AUTH|CREDENTIAL|OAUTH)/i.test(d.name)
    );
    const networkAndBindings = allDeps.filter(
      (d) =>
        !secrets.includes(d) &&
        /(ORIGIN|URL|HOST|PORT|ENDPOINT|CLIENT_ID|REPO|DB|ARTIFACTS|WRITER|VECTORIZE|QUEUE)/i.test(
          d.name
        )
    );
    const executionAndLimits = allDeps.filter(
      (d) => !secrets.includes(d) && !networkAndBindings.includes(d)
    );

    const provFor = (list: typeof allDeps) =>
      Array.from(new Set(list.flatMap((e) => e.files)))
        .slice(0, 4)
        .map((f) => fileRef(dataset, f));

    if (secrets.length > 0) {
      facts.push({
        statementEn: `Credentials & Secrets (inferred by name; never commit or expose): ${secrets.slice(0, 8).map((e) => `\`${e.name}\``).join(', ')}.`,
        statementPt: `Credenciais & Segredos (inferido pelo nome; nunca expor): ${secrets.slice(0, 8).map((e) => `\`${e.name}\``).join(', ')}.`,
        confidence: 'verified_ast',
        provenance: provFor(secrets),
      });
    }
    if (networkAndBindings.length > 0) {
      facts.push({
        statementEn: `Integration, Network & Platform Bindings: ${networkAndBindings.slice(0, 8).map((e) => `\`${e.name}\``).join(', ')}.`,
        statementPt: `Integração, Rede & Bindings de Plataforma: ${networkAndBindings.slice(0, 8).map((e) => `\`${e.name}\``).join(', ')}.`,
        confidence: 'verified_ast',
        provenance: provFor(networkAndBindings),
      });
    }
    if (executionAndLimits.length > 0) {
      facts.push({
        statementEn: `Execution Mode & Operational Limits: ${executionAndLimits.slice(0, 8).map((e) => `\`${e.name}\``).join(', ')}.`,
        statementPt: `Modo de Execução & Limites Operacionais: ${executionAndLimits.slice(0, 8).map((e) => `\`${e.name}\``).join(', ')}.`,
        confidence: 'verified_ast',
        provenance: provFor(executionAndLimits),
      });
    }

    units.push({
      id: 'ku-runtime-boundaries',
      kind: 'runtime_boundaries',
      benchmarkQuestion: 'Q7',
      titleEn: `Runtime Configuration & Limits of Static Analysis in ${dataset.repo.name}`,
      titlePt: `Configuração de Runtime & Limites da Análise Estática em ${dataset.repo.name}`,
      facts,
      inferences: [],
      gaps: km.globalRuntimeLimitations,
      relatedUnitIds: ['ku-execution-flow', 'ku-domain-invariants'],
      sufficiencyScore: computeSufficiency(facts, km.runtimeDependencies.length >= 3),
    });
  }

  const coverageFor = (q: KnowledgeUnit['benchmarkQuestion']): 'verified' | 'partial' | 'missing' => {
    const unit = units.find((u) => u.benchmarkQuestion === q);
    if (!unit || unit.facts.length === 0) return 'missing';
    return unit.sufficiencyScore >= 60 ? 'verified' : 'partial';
  };

  return {
    repoFullName: dataset.repo.full_name,
    generatedAt: new Date().toISOString(),
    readingStats: {
      sourceFilesAnalyzed: km.analyzedFileCount,
      testFilesAnalyzed: km.analyzedTestCount,
      archDocsAnalyzed: dataset.architectureDocs?.length ?? (dataset.architectureDoc ? 1 : 0),
      routesOrToolsFound: km.exposedSurfaces.length,
      verifiedCallFlowsFound: km.callFlows.length,
      validationSchemasFound: km.validationSchemas.length,
      runtimeBindingsFound: km.runtimeDependencies.length,
    },
    units,
    questionCoverage: {
      Q1: coverageFor('Q1'),
      Q2: coverageFor('Q2'),
      Q3: coverageFor('Q3'),
      Q4: coverageFor('Q4'),
      Q5: coverageFor('Q5'),
      Q6: coverageFor('Q6'),
      Q7: coverageFor('Q7'),
    },
  };
}
