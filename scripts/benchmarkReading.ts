/**
 * 7-Question Reading & Comprehension Benchmark (`npm run eval:reading -- atsoares/codebooks YudiG12/second-brain-mcp`).
 *
 * Measures purely what Etapa 3 (Entrypoint-First Ingestion + 3-Level Code Intelligence)
 * actually extracts from any public GitHub repository before book composition.
 */
import 'dotenv/config';
import { fetchLiveGitHubDataset } from '../server/github/githubClient';
import { buildRepositoryKnowledgeModel } from '../server/editorial/codeIntelligence';
import { buildRepositoryKnowledgeGraph } from '../server/editorial/knowledgeModel';

async function evaluateRepo(slug: string, token?: string) {
  const [owner, repo] = slug.split('/');
  const dataset = await fetchLiveGitHubDataset(owner, repo, { authToken: token });
  const km = buildRepositoryKnowledgeModel(dataset);
  const graph = buildRepositoryKnowledgeGraph(dataset, km);

  console.log(`\n====================================================================`);
  console.log(`  7-QUESTION KNOWLEDGE BENCHMARK — ${slug}`);
  console.log(`  Sources: ${graph.readingStats.sourceFilesAnalyzed} | Tests: ${graph.readingStats.testFilesAnalyzed} | Arch Docs: ${graph.readingStats.archDocsAnalyzed} | Units: ${graph.units.length}`);
  console.log(
    `  Coverage: ${Object.entries(graph.questionCoverage)
      .map(([q, st]) => `${q}:${st}`)
      .join(' | ')}`
  );
  console.log(`====================================================================`);

  console.log(`\n[Q1] Como uma requisição percorre o sistema? (${km.exposedSurfaces.length} routes/tools)`);
  for (const s of km.exposedSurfaces.slice(0, 10)) {
    const label = s.kind === 'http_route' ? `${s.method} ${s.nameOrPath}` : `MCP tool: ${s.nameOrPath}`;
    console.log(`  - ${label} (${s.filePath})${s.invokedSymbols.length ? ` -> calls: ${s.invokedSymbols.join(', ')}` : ''}`);
  }

  console.log(`\n[Q2] Quais componentes participam de determinado fluxo? (${km.callFlows.length} verified AST call flows)`);
  for (const cf of km.callFlows.slice(0, 4)) {
    console.log(
      `  - ${cf.orchestratorFunction}() in ${cf.orchestratorFile}: ${cf.steps.map((s) => `${s.isAsync ? 'await ' : ''}${s.callee}() [${s.targetModule?.split('/').pop() ?? 'local'}]`).join(' -> ')}`
    );
  }

  console.log(`\n[Q3] Onde estão as regras e invariantes? (${km.validationSchemas.length} Zod schemas)`);
  for (const sc of km.validationSchemas.slice(0, 6)) {
    console.log(`  - ${sc.name} (${sc.filePath}): fields [${sc.fields.join(', ')}]`);
  }
  const guards = Array.from(new Set(km.callFlows.flatMap((c) => c.conditionalGuards))).slice(0, 6);
  if (guards.length > 0) console.log(`  - AST conditional guards: ${guards.join(' | ')}`);

  console.log(`\n[Q4] Como os dados são transformados? (Typed exported signatures)`);
  const typedFns = km.modules
    .flatMap((m) =>
      m.exports
        .filter((e) => e.kind === 'function' && e.returnType)
        .map((e) => `${e.name}(${(e.paramTypes ?? []).join(', ')}) -> ${e.returnType} [${m.filePath}]`)
    )
    .slice(0, 8);
  for (const sig of typedFns) console.log(`  - ${sig}`);

  console.log(`\n[Q5] Quais decisões arquiteturais são verificáveis? (${km.docSections.length} arch doc sections)`);
  for (const ds of km.docSections.slice(0, 5)) {
    console.log(`  - [${ds.docPath}] ${ds.heading}`);
  }

  console.log(`\n[Q6] O que os testes realmente garantem? (${km.testGuarantees.length} test suites read)`);
  for (const tg of km.testGuarantees.slice(0, 5)) {
    console.log(`  - ${tg.testFile}${tg.suite ? ` ("${tg.suite}")` : ''}:`);
    for (const a of tg.assertions.slice(0, 3)) console.log(`      • ${a}`);
  }

  console.log(`\n[Q7] O que não pode ser concluído só pela análise estática? (${km.runtimeDependencies.length} concrete env/bindings)`);
  if (km.runtimeDependencies.length > 0) {
    console.log(
      `  - Concrete runtime env/bindings: ${km.runtimeDependencies.map((d) => `${d.name} (${d.files[0]})`).slice(0, 12).join(', ')}`
    );
  }
  console.log(`  - Signals: ${km.globalRuntimeLimitations.slice(0, 3).join(' | ')}`);
}

async function main() {
  const repos = process.argv.slice(2).filter((a) => /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(a));
  if (repos.length === 0) {
    console.error('Usage: npm run eval:reading -- owner/repo [owner2/repo2]');
    process.exit(1);
  }
  const token = process.env.GITHUB_TOKEN?.trim() || undefined;
  for (const slug of repos) {
    await evaluateRepo(slug, token);
  }
}

void main();
