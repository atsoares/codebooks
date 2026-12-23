import type { LocalizedText } from '../../src/types/storybook';

export type SupportedEditorialLocale = 'en' | 'pt-BR';
export type FutureEditorialLocale = SupportedEditorialLocale | 'es';

/**
 * Mandatory bilingual contract for all editorial engine copy.
 * TypeScript enforces both `en` and `ptBr` at compile time, and reserves `es` for Spanish expansion.
 */
export interface TypedEditorialCopy {
  readonly en: string;
  readonly ptBr: string;
  readonly es?: string;
}

export function toLocalizedText(copy: TypedEditorialCopy): LocalizedText {
  return {
    default: copy.en,
    translations: {
      'pt-BR': copy.ptBr,
      ...(copy.es ? { es: copy.es } : {}),
    },
  };
}

/**
 * Canonical typed dictionary of editorial copy used across
 * `server/editorial/discoveryEngine.ts` and `server/editorial/bookComposer.ts`.
 */
export const EDITORIAL_COPY = {
  // Editorial Parts
  partArchitecture: {
    en: 'Part I · Architecture & Concepts',
    ptBr: 'Parte I · Arquitetura & Conceitos',
  },
  partFeatures: {
    en: 'Part II · Features & Evolution',
    ptBr: 'Parte II · Features & Evolução',
  },
  partDecisions: {
    en: 'Part III · Decisions & Trade-Offs',
    ptBr: 'Parte III · Decisões & Trade-Offs',
  },
  partGotchas: {
    en: 'Part IV · Gotchas & Lessons Learned',
    ptBr: 'Parte IV · Gotchas & Lições Aprendidas',
  },

  // Callouts & Code Snippets (explicitly flagged in P0)
  scopeAndEvidenceNote: {
    en: 'Scope & Verification Note',
    ptBr: 'Nota de Escopo & Evidência',
  },
  evidenceOutlineCaption: {
    en: 'Evidence & Investigation Outline',
    ptBr: 'Estrutura de Evidências & Investigação',
  },

  // Page Eyebrows & Headers
  collectiveAuthorship: {
    en: 'Collective Authorship',
    ptBr: 'Autoria Coletiva',
  },
  publicContributorsObserved: {
    en: 'Public Contributors Observed',
    ptBr: 'Contribuidores Públicos Observados',
  },
  contributorsQualityNote: {
    en: 'Commit counts never measure contribution quality; reviews, issue triage, and documentation are equally vital.',
    ptBr: 'Contagem de commits não mede qualidade de contribuição; revisões, triagem de issues e documentação são igualmente vitais.',
  },
  engineeringInvestigation: {
    en: 'Engineering Investigation',
    ptBr: 'Investigação de Engenharia',
  },
  productDecisionAnalysis: {
    en: 'Product Decision Analysis',
    ptBr: 'Análise de Decisão de Produto',
  },
  verifiedTechnicalEvidence: {
    en: 'Verified Technical Evidence',
    ptBr: 'Evidência Técnica Verificada',
  },
  editorialInvestigation: {
    en: 'Editorial Investigation',
    ptBr: 'Investigação Editorial',
  },
  rejectedAlternativesEyebrow: {
    en: 'Rejected Alternatives · Verbatim Closing Rationale',
    ptBr: 'Alternativas Rejeitadas · Justificativa Literal de Fechamento',
  },
  rejectedAlternativesHeadline: {
    en: 'Why Alternative Proposals Were Closed Without Merging',
    ptBr: 'Por Que Propostas Alternativas Foram Fechadas Sem Merge',
  },
  rejectedAlternativesLead: {
    en: 'Direct closing comments preserved from unmerged pull requests clarify documented trade-offs without speculating on private debates.',
    ptBr: 'Comentários diretos de fechamento preservados em pull requests não mergeados esclarecem trade-offs documentados sem especular sobre debates privados.',
  },
  causalChainEyebrow: {
    en: 'Causal Chain · Verified Cross-Artifact Links',
    ptBr: 'Cadeia Causal · Vínculos Verificados entre Artefatos',
  },
  subsystemSequenceEyebrow: {
    en: 'Subsystem Sequence · Chronological Trace',
    ptBr: 'Sequência de Subsistema · Rastro Cronológico',
  },
  causalChainHeadline: {
    en: 'How Linked Events Connected Across Issues, PRs & Commits',
    ptBr: 'Como Eventos Conectados se Ligaram entre Issues, PRs e Commits',
  },
  subsystemSequenceHeadline: {
    en: 'How Structural Changes Unfolded Across the Same Subsystem',
    ptBr: 'Como Mudanças Estruturais se Desdobraram no Mesmo Subsistema',
  },
  causalEngineeringConsequences: {
    en: 'Causal Trace · Engineering Consequences',
    ptBr: 'Rastro Causal · Consequências de Engenharia',
  },
  causalProductImpact: {
    en: 'Causal Trace · Product Impact',
    ptBr: 'Rastro Causal · Impacto de Produto',
  },
  causalWhatProvesHeadline: {
    en: 'What the Connected Evidence Proves — and What Stays Open',
    ptBr: 'O Que as Evidências Conectadas Provam — e o Que Segue em Aberto',
  },
  defaultReviewThreadsLimitation: {
    en: 'Author motivations require reading full review threads.',
    ptBr: 'Motivações detalhadas dos autores exigem a leitura completa das threads de revisão.',
  },
  defaultDeeperCommentsLimitation: {
    en: 'Deeper review comments not yet inspected.',
    ptBr: 'Comentários de revisão mais profundos ainda não foram inspecionados.',
  },
  defaultRestSampleLimitation: {
    en: 'Public REST archive sample only.',
    ptBr: 'Amostra pública via REST API do GitHub.',
  },
  defaultFullThreadsGap: {
    en: 'Full code review threads remain outside the sampled summary.',
    ptBr: 'Threads completas de revisão permanecem fora da amostra resumida.',
  },
} as const satisfies Record<string, TypedEditorialCopy>;

/**
 * Typed exact-phrase lookup table (EN -> PT-BR) backing both `discoveryEngine.ts`
 * and `bookComposer.ts`, eliminating any English leakage in deterministic books.
 */
export const TYPED_PHRASE_PAIRS: ReadonlyArray<TypedEditorialCopy> = [
  // Investigative pattern labels, angles, whyItMatters, outlines
  {
    en: 'How core responsibilities are separated from external integrations, API contracts, and extension boundaries.',
    ptBr: 'Como responsabilidades centrais são separadas de integrações externas, contratos de API e fronteiras de extensão.',
  },
  {
    en: 'How extensibility expands user workflows while introducing compatibility and stability trade-offs.',
    ptBr: 'Como a extensibilidade amplia fluxos de usuários ao mesmo tempo em que introduz trade-offs de compatibilidade e estabilidade.',
  },
  {
    en: 'Extensibility constraints frequently shape process boundaries, public APIs, and long-term backward compatibility.',
    ptBr: 'Restrições de extensibilidade moldam fronteiras de processos, APIs públicas e compatibilidade retroativa no longo prazo.',
  },
  {
    en: 'Low-level bottlenecks, memory/concurrency invariants, scheduling trade-offs, and reliability under load.',
    ptBr: 'Gargalos de baixo nível, invariantes de memória/concorrência, trade-offs de agendamento e confiabilidade sob carga.',
  },
  {
    en: 'How responsiveness, reliability, and resource efficiency directly affect real-world adoption at scale.',
    ptBr: 'Como responsividade, confiabilidade e eficiência de recursos impactam diretamente a adoção em escala.',
  },
  {
    en: 'Recurring performance and memory issues often expose the deepest structural constraints of a system.',
    ptBr: 'Problemas recorrentes de performance e memória expõem as restrições estruturais mais profundas de um sistema.',
  },
  {
    en: 'Internal execution model, compiler/runtime boundaries, and invariants governing state and rendering.',
    ptBr: 'Modelo interno de execução, fronteiras de compilador/runtime e invariantes de estado e renderização.',
  },
  {
    en: 'How runtime semantics shape developer ergonomics, application UX, and ecosystem migration paths.',
    ptBr: 'Como a semântica de runtime molda a ergonomia para desenvolvedores, a UX e os caminhos de migração do ecossistema.',
  },
  {
    en: 'Changes to core runtime semantics ripple through every downstream application and library.',
    ptBr: 'Mudanças na semântica do runtime central reverberam por todas as aplicações e bibliotecas dependentes.',
  },
  {
    en: 'How breaking changes, deprecations, and API semantics are debated and evaluated before implementation.',
    ptBr: 'Como mudanças incompatíveis, depreciações e semântica de API são debatidas e avaliadas antes da implementação.',
  },
  {
    en: 'How transparent design processes balance innovation against ecosystem stability and migration cost.',
    ptBr: 'Como processos transparentes de design equilibram inovação contra estabilidade do ecossistema e custo de migração.',
  },
  {
    en: 'Public API debates preserve the reasoning behind compromises that code alone rarely explains.',
    ptBr: 'Debates públicos de API preservam o raciocínio por trás de compromissos que o código sozinho raramente explica.',
  },
  {
    en: 'Cross-platform constraints, security hardening, and regression boundaries across operating environments.',
    ptBr: 'Restrições multiplataforma, endurecimento de segurança e limites de regressão entre ambientes operacionais.',
  },
  {
    en: 'How platform support, accessibility, and security expectations shape product trust and reach.',
    ptBr: 'Como suporte multiplataforma, acessibilidade e segurança moldam a confiança e o alcance do produto.',
  },
  {
    en: 'Platform and security constraints force pragmatic engineering trade-offs that define mature software.',
    ptBr: 'Restrições de plataforma e segurança impõem trade-offs pragmáticos que definem software maduro.',
  },
  {
    en: 'The structural problem that surfaced across issues and PRs',
    ptBr: 'O problema estrutural que emergiu nas issues e PRs',
  },
  {
    en: 'How the codebase separated responsibilities to contain complexity',
    ptBr: 'Como a base de código separou responsabilidades para conter complexidade',
  },
  {
    en: 'Key trade-offs documented in pull requests and discussions',
    ptBr: 'Principais trade-offs documentados em pull requests e discussões',
  },
  {
    en: 'Long-term consequences visible in the current architecture',
    ptBr: 'Consequências de longo prazo visíveis na arquitetura atual',
  },
  {
    en: 'Public REST sample captures highest-engagement issues and PRs rather than the entire multi-year commit graph.',
    ptBr: 'A amostra pública via REST captura as issues e PRs de maior engajamento, não todo o grafo histórico de commits.',
  },
  {
    en: 'Causal links between separate issues and pull requests require reading full thread discussions before claiming direct causation.',
    ptBr: 'Vínculos causais entre issues e pull requests distintos exigem a leitura completa das discussões antes de afirmar causalidade direta.',
  },
  // Releases & Longitudinal
  {
    en: 'Release checkpoints anchor abstract code changes to the exact moments users and downstream teams experienced them.',
    ptBr: 'Marcos de release ancoram mudanças abstratas de código nos momentos exatos em que usuários e times dependentes as vivenciaram.',
  },
  {
    en: 'Versioning discipline, breaking changes, and stabilization cycles across releases.',
    ptBr: 'Disciplina de versionamento, mudanças incompatíveis e ciclos de estabilização entre releases.',
  },
  {
    en: 'How user-facing capabilities rolled out across major milestones.',
    ptBr: 'Como capacidades voltadas ao usuário foram entregues ao longo dos principais marcos.',
  },
  {
    en: 'Major capability shifts across intermediate releases',
    ptBr: 'Principais saltos de capacidade nas releases intermediárias',
  },
  // Unshipped / Incidents / Stewardship / Origins
  {
    en: 'Understanding what a project chose NOT to merge often teaches more about its architectural taste than reading merged code.',
    ptBr: 'Entender o que um projeto escolheu NÃO fazer merge frequentemente ensina mais sobre seu critério arquitetural do que ler o código mergeado.',
  },
  {
    en: 'Architectural boundaries and rejected implementation trade-offs.',
    ptBr: 'Fronteiras arquiteturais e trade-offs de implementações rejeitadas.',
  },
  {
    en: 'Scope discipline — which proposed features or directions were declined.',
    ptBr: 'Disciplina de escopo — quais funcionalidades ou direções propostas foram recusadas.',
  },
  {
    en: 'Every mature codebase is defined as much by what it declined to adopt as by what it shipped.',
    ptBr: 'Toda base de código madura é definida tanto pelo que recusou adotar quanto pelo que colocou em produção.',
  },
  {
    en: 'Closed PRs without merge may reflect abandoned drafts, superseded approaches, or deliberate scope rejections.',
    ptBr: 'PRs fechados sem merge podem refletir rascunhos abandonados, abordagens substituídas ou recusas deliberadas de escopo.',
  },
  {
    en: 'Review closing comments to separate deliberate rejections from superseded drafts.',
    ptBr: 'Revise os comentários de fechamento para separar recusas deliberadas de rascunhos substituídos.',
  },
  {
    en: 'Closed proposals and alternative design directions',
    ptBr: 'Propostas fechadas e direções alternativas de design',
  },
  {
    en: 'Documented trade-offs behind unmerged pull requests',
    ptBr: 'Trade-offs documentados por trás de pull requests não mergeados',
  },
  {
    en: 'How scope boundaries protect long-term maintainability',
    ptBr: 'Como limites de escopo protegem a manutenibilidade no longo prazo',
  },
  {
    en: 'High-engagement public threads and contributor debates',
    ptBr: 'Threads públicas de alto engajamento e debates entre contribuidores',
  },
  {
    en: 'How maintainers negotiate trade-offs and community feedback',
    ptBr: 'Como mantenedores negociam trade-offs e feedback da comunidade',
  },
  {
    en: 'Observed stewardship patterns and open governance gaps',
    ptBr: 'Padrões de curadoria observados e lacunas abertas de governança',
  },
  {
    en: 'Public GitHub threads represent visible debate; private design reviews or chat discussions are outside repository evidence.',
    ptBr: 'Threads públicas no GitHub representam o debate visível; revisões privadas de design ou conversas externas ficam fora das evidências do repositório.',
  },
  {
    en: 'Root cause patterns, rollback decisions, and defensive safeguards introduced after failures.',
    ptBr: 'Padrões de causa raiz, decisões de rollback e salvaguardas defensivas introduzidas após falhas.',
  },
  {
    en: 'How operational incidents shaped product reliability, safeguards, and operational maturity.',
    ptBr: 'Como incidentes operacionais moldaram confiabilidade do produto, salvaguardas e maturidade operacional.',
  },
  {
    en: 'Production regressions and reverts expose hidden coupling faster than any design doc.',
    ptBr: 'Regressões em produção e reverts expõem acoplamentos ocultos mais rápido do que qualquer documento de design.',
  },
  {
    en: 'Public issue/PR summaries record symptoms and fixes; private postmortems or telemetry metrics remain outside public git history.',
    ptBr: 'Resumos públicos de issues/PRs registram sintomas e correções; postmortems privados e telemetria ficam fora do histórico público do git.',
  },
  {
    en: 'Verified incident and regression signals in git history',
    ptBr: 'Sinais verificados de incidentes e regressões no histórico git',
  },
  {
    en: 'Fixes, reverts, and hardening safeguards introduced',
    ptBr: 'Correções, reverts e salvaguardas de endurecimento introduzidas',
  },
  {
    en: 'Structural lessons that strengthened operational resilience',
    ptBr: 'Lições estruturais que fortaleceram a resiliência operacional',
  },
  // Solo / Benchmark / Fork / Constrained / Systems / AI Agent
  {
    en: 'Solid baseline engineering hygiene verified across architecture, tests, and packaging.',
    ptBr: 'Higiene básica sólida de engenharia verificada na arquitetura, testes e empacotamento.',
  },
  {
    en: 'No formal project mission statement was found in the repository README or description.',
    ptBr: 'Nenhuma declaração formal de propósito foi encontrada no README ou na descrição do repositório.',
  },
  {
    en: 'Repository metadata, README, and top-level structure inspected without cloning private history.',
    ptBr: 'Metadados do repositório, README e estrutura principal inspecionados sem clonar histórico privado.',
  },
  {
    en: 'Fork metadata reflects public GitHub lineage; upstream commits authored before the fork are attributed to the original project.',
    ptBr: 'Os metadados do fork refletem a linhagem pública no GitHub; commits upstream anteriores ao fork pertencem ao projeto original.',
  },
  {
    en: 'Static directory inspection maps submitted implementations and harness structure; live benchmark execution requires dedicated hardware.',
    ptBr: 'A inspeção estática mapeia implementações submetidas e a estrutura do harness; a execução ao vivo dos benchmarks exige hardware dedicado.',
  },
  {
    en: 'Inspect linked PR review comments to confirm which alternative designs were rejected.',
    ptBr: 'Inspecione os comentários de revisão dos PRs vinculados para confirmar quais designs alternativos foram rejeitados.',
  },
  {
    en: 'Trace earliest commit introducing the subsystem to verify exact origin date.',
    ptBr: 'Rastreie o commit mais antigo que introduziu o subsistema para verificar a data exata de origem.',
  },
  {
    en: 'Locate initial commit / v0.1 announcement to compare original vs. current scope.',
    ptBr: 'Localize o commit inicial ou anúncio v0.1 para comparar o escopo original com o atual.',
  },
  {
    en: 'Fetch GitHub Discussions via GraphQL when authenticated.',
    ptBr: 'Consultar GitHub Discussions via GraphQL quando autenticado.',
  },
  {
    en: 'Inspect full test assertions and runtime configuration profiles.',
    ptBr: 'Inspecionar asserções completas de testes e perfis de configuração em runtime.',
  },
  {
    en: 'Inspect full commit diffs for line-level refactoring history.',
    ptBr: 'Inspecionar diffs completos dos commits para o histórico de refatorações linha a linha.',
  },
  {
    en: 'Run live integration and load tests to measure actual p95/p99 latency.',
    ptBr: 'Executar testes de integração e carga ao vivo para medir latência real p95/p99.',
  },
  {
    en: 'Benchmark skill trigger accuracy across multiple agent runtimes.',
    ptBr: 'Medir precisão de ativação das skills em diferentes runtimes de agentes.',
  },
  {
    en: 'Add short personal reading notes or difficulty tags per book in README.md.',
    ptBr: 'Adicionar notas breves de leitura ou tags de dificuldade por livro no README.md.',
  },
  {
    en: 'Cross-link major release tags with the pull requests that introduced headline capabilities.',
    ptBr: 'Cruzar tags de release principais com os pull requests que introduziram os recursos de destaque.',
  },
  {
    en: 'Group references by foundational vs. advanced study tracks.',
    ptBr: 'Agrupar referências por trilhas de estudo fundamentais versus avançadas.',
  },
  {
    en: 'Inspect individual SKILL.md contracts and tool permissions.',
    ptBr: 'Inspecionar contratos individuais de SKILL.md e permissões de ferramentas.',
  },
  {
    en: 'Review request/response DTOs and external API error mapping.',
    ptBr: 'Revisar DTOs de requisição/resposta e mapeamento de erros de APIs externas.',
  },
  {
    en: 'Compare earliest commit against final HEAD to measure scope growth.',
    ptBr: 'Comparar o commit inicial com o HEAD atual para medir o crescimento de escopo.',
  },
  {
    en: 'Inspect linked issues, PRs, and releases directly on GitHub for full thread context.',
    ptBr: 'Inspecione as issues, PRs e releases vinculadas diretamente no GitHub para o contexto completo.',
  },
  // Fork / Benchmark / Constrained system outlines & notes
  {
    en: 'Upstream origin and fork relationship',
    ptBr: 'Origem upstream e relação do fork',
  },
  {
    en: 'Observed divergence or bookmark role',
    ptBr: 'Divergência observada ou papel de referência',
  },
  {
    en: 'How to read this fork alongside the original repository',
    ptBr: 'Como ler este fork em conjunto com o repositório original',
  },
  {
    en: 'Challenge rules, constraints, and submission topology',
    ptBr: 'Regras do desafio, restrições e topologia de submissões',
  },
  {
    en: 'Load-testing harness and evaluation methodology',
    ptBr: 'Harness de testes de carga e metodologia de avaliação',
  },
  {
    en: 'How community implementations compare across stacks',
    ptBr: 'Como implementações da comunidade se comparam entre stacks',
  },
  {
    en: 'Resource ceilings (CPU/RAM) and multi-service topology',
    ptBr: 'Limites de recursos (CPU/RAM) e topologia multi-serviço',
  },
  {
    en: 'Proxy, load balancing, and data persistence trade-offs',
    ptBr: 'Trade-offs de proxy, balanceamento de carga e persistência de dados',
  },
  {
    en: 'Operational bottlenecks under strict container limits',
    ptBr: 'Gargalos operacionais sob limites rígidos de container',
  },
  {
    en: 'Core agent loop, tool contracts, and runtime boundaries',
    ptBr: 'Loop central de agente, contratos de ferramentas e fronteiras de runtime',
  },
  {
    en: 'Safety guards, sandboxing, and execution observability',
    ptBr: 'Guardas de segurança, sandboxing e observabilidade de execução',
  },
  {
    en: 'Prompt, workflow, and integration patterns',
    ptBr: 'Padrões de prompts, workflows e integrações',
  },
  {
    en: 'Low-level architecture, native build toolchain, and memory/concurrency model',
    ptBr: 'Arquitetura de baixo nível, toolchain nativa e modelo de memória/concorrência',
  },
  {
    en: 'Performance-critical subsystems and storage/runtime invariants',
    ptBr: 'Subsistemas críticos de performance e invariantes de armazenamento/runtime',
  },
  {
    en: 'Benchmarking, profiling, and operational trade-offs',
    ptBr: 'Benchmarking, profiling e trade-offs operacionais',
  },
];

/**
 * Translates an item from `researchCoverage.sourcesInvestigated` into natural PT-BR
 * while keeping file names (README.md, package.json, docs/) intact.
 */
export function translateSourceInvestigatedToPtBr(source: string): string {
  return source
    .replace(/^Root layout \((\d+) directories\)$/i, 'Estrutura raiz ($1 diretórios)')
    .replace(/^Formal proposals \((\d+) entries\)$/i, 'Propostas formais ($1 entradas)')
    .replace(/^docs\/ \((\d+) entries\)$/i, 'docs/ ($1 entradas)')
    .replace(/^(\d+) pull requests$/i, '$1 pull requests')
    .replace(/^(\d+) anchor discussion comments$/i, '$1 comentários de discussões âncora')
    .replace(/^(\d+) migration\/rewrite PRs$/i, '$1 PRs de migração/reescrita')
    .replace(/^(\d+) incident\/regression threads$/i, '$1 threads de incidentes/regressões')
    .replace(
      /^Blobless git archive \(([^)]+) commits, (\d+) tree snapshots\)$/i,
      'Arquivo git blobless ($1 commits, $2 snapshots de árvore)'
    )
    .replace(/^Repository metadata$/i, 'Metadados do repositório');
}

/**
 * Translates a single outline step from `discovery.chapterPotential.outline` into PT-BR.
 */
export function translateOutlineLineToPtBr(
  line: string,
  fallbackTranslator: (input: string) => string
): string {
  const translated = fallbackTranslator(line);
  if (translated !== line) return translated;

  return line
    .replace(/^Stack & Runtime:/i, 'Stack & Runtime:')
    .replace(/^Layers:/i, 'Camadas:')
    .replace(/^API & Packaging:/i, 'API & Empacotamento:')
    .replace(/^Formats included:/i, 'Formatos incluídos:')
    .replace(/^Baseline state at (.+)$/i, 'Estado inicial em $1')
    .replace(/^Current maturity reflected in (.+)$/i, 'Maturidade atual refletida em $1')
    .replace(/Root source layout/gi, 'Estrutura raiz do código')
    .replace(/Service entrypoint/gi, 'Ponto de entrada do serviço')
    .replace(/\((\d+) items\)/gi, '($1 itens)')
    .replace(/^(\d{4}-\d{2}-\d{2}) · /, '$1 · ');
}
