import { bilingual } from '../../src/lib/i18n';
import type { LocalizedText } from '../../src/types/storybook';
import { TYPED_PHRASE_PAIRS } from './editorialI18nCatalog';

const TYPED_EXACT_MAP: Record<string, string> = Object.fromEntries(
  TYPED_PHRASE_PAIRS.map((entry) => [entry.en, entry.ptBr])
);

const EXACT_PHRASES: Record<string, string> = {
  // Known curated titles & subtitles
  'The Evolution of React': 'A Evolução do React',
  'The ideas, debates and decisions that shaped the React ecosystem.':
    'As ideias, debates e decisões que moldaram o ecossistema React.',
  'Inside React': 'Por Dentro do React',
  'Reconciliation, concurrent rendering and the architecture of declarative UI.':
    'Reconciliação, renderização concorrente e a arquitetura de UI declarativa.',
  'Inside the Editor': 'Por Dentro do Editor',
  'Architecture, extensibility and craft behind Visual Studio Code.':
    'Arquitetura, extensibilidade e rigor de engenharia por trás do Visual Studio Code.',
  'In Memory, On Disk': 'Em Memória, Em Disco',
  'Data structures, persistence, latency and systems engineering in Redis.':
    'Estruturas de dados, persistência, latência e engenharia de sistemas no Redis.',
  'Sound, Open Source & Community': 'Som, Código Aberto & Comunidade',
  'Two decades of audio engineering, open collaboration and creative tools.':
    'Duas décadas de engenharia de áudio, colaboração aberta e ferramentas criativas.',

  // Classification labels
  Strong: 'Forte',
  Exceptional: 'Excepcional',
  Moderate: 'Moderada',
  Weak: 'Fraca',

  // Perspective angles & takeaways
  'The documented user/developer problem the project exists to solve.':
    'O problema documentado de usuário/desenvolvedor que o projeto existe para resolver.',
  'Anchoring a project in its documented problem space prevents reading later architectural complexity out of context.':
    'Ancorar um projeto no seu problema documentado evita interpretar a complexidade arquitetural posterior fora de contexto.',
  'Open-source software is shaped as much by public review and disagreement as by individual commits.':
    'Software open-source é moldado tanto por revisões públicas e divergências quanto por commits individuais.',
  'Technical review dynamics and how complex edge cases surface in public threads.':
    'Dinâmica de revisão técnica e como casos de borda complexos emergem em threads públicas.',
  'How user feedback and community requests influence product direction.':
    'Como o feedback dos usuários e pedidos da comunidade influenciam a direção do produto.',
  'Incremental migration boundaries, dual-running compatibility layers, and rewrite trade-offs over time.':
    'Fronteiras de migração incremental, camadas de compatibilidade paralela e trade-offs de reescrita ao longo do tempo.',
  'How major technical transitions were sequenced without breaking active users.':
    'Como grandes transições técnicas foram sequenciadas sem quebrar usuários ativos.',
  'Multi-Phase Migration Trail': 'Trilha de Migração Multi-Fase',
  'Platform Transition Milestones': 'Marcos de Transição de Plataforma',
  'Longitudinal Architecture Trail': 'Trilha Arquitetural Longitudinal',
  'Product Evolution Across Eras': 'Evolução do Produto Através das Eras',
  'Verified Release & Milestone Trail': 'Trilha Verificada de Releases & Marcos',
  'Product Evolution Milestones': 'Marcos de Evolução do Produto',
  'Vocabulary & Domain Shifts': 'Mudanças de Vocabulário & Domínio',
  'Verified Evidence vs. Unknowns': 'Evidências Verificadas vs. Lacunas',
  'Observed Domain & Concept Renames': 'Renomeações de Domínio & Conceitos Observadas',
  'Observed Closed / Alternative Proposals': 'Propostas Fechadas / Alternativas Observadas',
  'Architectural Interpretation': 'Interpretação Arquitetural',
  'Product Scope Interpretation': 'Interpretação de Escopo de Produto',
  'Public Threads & Stewardship': 'Threads Públicas & Curadoria',
  'Understanding module boundaries, workspace layout, and core dependencies gives readers a concrete mental model before diving into individual PRs or issues.':
    'Compreender fronteiras de módulos, estrutura de diretórios e dependências centrais oferece um modelo mental sólido antes de mergulhar em PRs ou issues individuais.',
  'Root manifest and top-level docs establish module/dependency boundaries, not function-level execution traces.':
    'O manifesto raiz e a documentação principal estabelecem fronteiras de módulos e dependências, não rastreamentos de execução por função.',
  'No formal GitHub Releases were published for this repository.':
    'Nenhuma Release formal no GitHub foi publicada para este repositório.',
  'Reading only the most recent pull requests hides how a product actually took shape; era-stratified milestones reveal how core decisions compounded over time.':
    'Ler apenas os pull requests mais recentes esconde como o produto realmente ganhou forma; marcos por era revelam como decisões centrais se acumularam ao longo do tempo.',
  'Understanding the exact stack, HTTP client choice, and layered boundaries explains how requests flow end-to-end from API contract to external dependencies.':
    'Compreender a stack exata, a escolha do client HTTP e as fronteiras entre camadas explica como as requisições fluem ponta a ponta do contrato da API até as dependências externas.',
  'Even in solo or interview repositories with zero pull requests, the commit sequence reveals the engineer’s problem-solving order and iteration priorities.':
    'Mesmo em repositórios solo ou desafios técnicos sem pull requests, a sequência de commits revela a ordem de resolução de problemas e as prioridades de iteração do engenheiro.',
  'Reviewing resilience (timeouts, caching, parallel upstream calls), error handling, and test coverage turns a finished challenge or solo service into a concrete engineering growth roadmap.':
    'Revisar resiliência (timeouts, cache, chamadas paralelas), tratamento de erros e cobertura de testes transforma um desafio ou serviço solo em um roteiro concreto de evolução técnica.',
  'Step-by-step engineering progression from project skeleton to working service and tests.':
    'Progressão passo a passo da engenharia: do esqueleto inicial até o serviço funcional e testes.',
  'Delivery cadence and how core requirements were prioritized over time.':
    'Cadência de entrega e como os requisitos centrais foram priorizados ao longo do desenvolvimento.',
  'Reliability, latency, and operational readiness gaps that impact real users or technical evaluations.':
    'Lacunas de confiabilidade, latência e prontidão operacional que impactam usuários reais ou avaliações técnicas.',
  'Deterministic static review inspects repository structure and sampled source files; dynamic load tests and business-specific SLAs are outside static scope.':
    'A revisão estática determinística inspeciona a estrutura do repositório e os arquivos-chave de código; testes de carga em execução e SLAs de negócio ficam fora do escopo estático.',
  'Commit messages reflect checkpoints chosen by the author and may omit intermediate local refactors.':
    'As mensagens de commit refletem os marcos escolhidos pelo autor e podem omitir refatorações intermediárias feitas localmente.',
  // Evidence & Investigation outline steps (previously leaked in English)
  'Documented purpose and problem space': 'Propósito documentado e espaço do problema',
  'How the repository structure organizes its core responsibilities':
    'Como a estrutura do repositório organiza suas responsabilidades centrais',
  'How the repository structure organizes its core modules':
    'Como a estrutura do repositório organiza seus módulos centrais',
  'What remains undocumented about day-one origins':
    'O que permanece não documentado sobre as origens do primeiro dia',
  'Core module topology and workspace boundaries':
    'Topologia central de módulos e fronteiras de workspace',
  'Key external dependencies and toolchain scripts':
    'Dependências externas principais e scripts da toolchain',
  'Documented architectural conventions and unknowns':
    'Convenções arquiteturais documentadas e lacunas',
  'README reflects the repository as currently documented; earliest commits would be needed to verify original day-one framing.':
    'O README reflete o repositório como documentado atualmente; os primeiros commits seriam necessários para verificar o enquadramento original do primeiro dia.',
  'Curated Catalog & Thematic Organization': 'Catálogo Curado & Organização Temática',
  'Study Roadmap & How to Navigate This Collection':
    'Roteiro de Estudos & Como Navegar Nesta Coleção',
  'Curated study repositories organize high-signal reading material so learners can follow a structured path instead of searching from scratch.':
    'Repositórios de estudo curados organizam material de leitura de alto valor para que estudantes sigam uma trilha estruturada em vez de pesquisar do zero.',
  'Catalog metadata reflects file names and directory structure in the repository; contents inside binary PDFs/eBooks are not parsed server-side.':
    'Os metadados do catálogo refletem nomes de arquivos e estrutura de pastas do repositório; o conteúdo interno de PDFs/eBooks binários não é extraído no servidor.',
  'Well-structured skill registries turn ad-hoc prompts into versioned, composable engineering capabilities shared across teams and agents.':
    'Catálogos bem estruturados de skills transformam prompts avulsos em capacidades versionadas e reutilizáveis entre times e agentes.',
  'Static registry inspection verifies directory topology and manifest files without executing agent sessions.':
    'A inspeção estática verifica a topologia de diretórios e manifestos sem executar sessões de agentes.',
  'Registry Taxonomy & Directory Conventions': 'Taxonomia do Catálogo & Convenções de Diretórios',
  'Anatomy of a Reusable Skill / Plugin Manifest': 'Anatomia de um Manifesto de Skill / Plugin',
  'Internal execution model, compiler/runtime boundaries, and invariants governing state and rendering.':
    'Modelo interno de execução, fronteiras de compilador/runtime e invariantes de estado e renderização.',
  'Changes to core runtime semantics ripple through every downstream application and library.':
    'Mudanças na semântica do runtime central reverberam por todas as aplicações e bibliotecas dependentes.',
  'How modular packaging and documented architecture enable contributors and ecosystem integrations.':
    'Como o empacotamento modular e a arquitetura documentada viabilizam contribuidores e integrações do ecossistema.',
  'Agent Compatibility & Composition Patterns': 'Compatibilidade entre Agentes & Padrões de Composição',
};

const PATTERN_RULES: Array<[RegExp, (...args: string[]) => string]> = [
  // Chapter titles (v3 concrete + legacy v2 patterns)
  [/^(.+?): Core Mission & (.+?) Architecture$/, (_, name, lang) => `${name}: Missão Central & Arquitetura em ${lang}`],
  [/^([A-Z0-9]+ )?Dependencies & Module Boundaries in (.+)$/, (_, eco, name) => `Dependências ${eco ? `(${eco.trim()}) ` : ''}& Fronteiras de Módulos em ${name}`],
  [/^How (.+?) Evolved \((.+?)\)$/, (_, name, span) => `Como ${name} Evoluiu (${span})`],
  [/^Engineering Debates & Maintainer Decisions in (.+)$/, (_, name) => `Debates de Engenharia & Decisões dos Mantenedores em ${name}`],
  [/^Rejected Proposals & Scope Boundaries in (.+)$/, (_, name) => `Propostas Recusadas & Limites de Escopo em ${name}`],
  [/^The Problem Space & Structural Identity of (.+)$/, (_, name) => `O Espaço do Problema & Identidade Estrutural de ${name}`],
  [/^Long-Running Migrations & Architectural Rewrites(.*)$/, (_, rest) => `Migrações de Longa Duração & Reescritas Arquiteturais${rest}`],
  [/^Domain & Concept Renames: How (.+?)'s Vocabulary Evolved(.*)$/, (_, name, rest) => `Renomeações de Domínio & Conceitos: Como o Vocabulário de ${name} Evoluiu${rest}`],
  [/^Deletion as a Feature: Capabilities Deliberately Removed(.*)$/, (_, rest) => `Deleção como Feature: Capacidades Removidas Deliberadamente${rest}`],
  [/^Longitudinal Evolution Across Eras(.*)$/, (_, rest) => `Evolução Longitudinal Através das Eras${rest}`],
  [/^Extensibility, Plugins & Isolation Boundaries in (.+)$/, (_, name) => `Extensibilidade, Plugins & Fronteiras de Isolamento em ${name}`],
  [/^Retrieval, Hybrid Search & Evaluation Pipelines in (.+)$/, (_, name) => `RAG, Busca Híbrida & Pipelines de Eval em ${name}`],
  [/^State Sync, Queues & Concurrency Control in (.+)$/, (_, name) => `Sincronização de Estado, Filas & Controle de Concorrência em ${name}`],
  [/^Observability, Audit Trail & Self-Hosting in (.+)$/, (_, name) => `Observabilidade, Auditoria & Self-Hosting em ${name}`],
  [/^Ingestion, Editorial Pipeline & Reader Experience in (.+)$/, (_, name) => `Ingestão, Pipeline Editorial & Experiência de Leitura em ${name}`],
  [/^Security, Auth & Platform Constraints in (.+)$/, (_, name) => `Segurança, Autenticação & Restrições de Plataforma em ${name}`],
  [/^Subsystem Architecture & Dependency Map in (.+)$/, (_, name) => `Arquitetura de Subsistemas & Mapa de Dependências em ${name}`],
  [/^ADR-Driven Architecture Evolution in (.+?) \((.+)\)$/, (_, name, span) => `Evolução Arquitetural Guiada por ADRs em ${name} (${span})`],
  [/^Deletion as a Feature: Capabilities Deliberately Removed$/, () => `Remoção Como Recurso: Capacidades Deliberadamente Retiradas`],
  [/^Execution Pipeline in (.+?) \((.+)\)$/, (_, fn, file) => `Pipeline de Execução em ${fn} (${file})`],
  [/^Inside (.+?)\/: Modules, Contracts & Responsibilities$/, (_, sub) => `Por Dentro de ${sub}/: Módulos, Contratos & Responsabilidades`],
  [/^Documented System Design & Invariants \((.+)\)$/, (_, doc) => `Arquitetura Documentada & Invariantes do Sistema (${doc})`],
  [/^HTTP Request Surface & Entrypoints in (.+)$/, (_, name) => `Superfície HTTP & Entrypoints em ${name}`],
  [/^MCP Protocol Surface & Tool Dispatch in (.+)$/, (_, name) => `Superfície MCP & Despacho de Tools em ${name}`],
  [/^Verified Execution Flows & Orchestration in (.+)$/, (_, name) => `Fluxos de Execução Verificados & Orquestração em ${name}`],
  [/^Validation Contracts, Guards & Invariants in (.+)$/, (_, name) => `Contratos de Validação, Guardas & Invariantes em ${name}`],
  [/^Data Transformations & Type Contracts in (.+)$/, (_, name) => `Transformações de Dados & Contratos de Tipo em ${name}`],
  [/^What Automated Tests Explicitly Guarantee in (.+)$/, (_, name) => `O Que os Testes Automatizados Garantem em ${name}`],
  [/^Verifiable Architectural Decisions & Design Boundaries in (.+)$/, (_, name) => `Decisões Arquiteturais Verificáveis & Fronteiras em ${name}`],
  [/^Runtime Configuration & Limits of Static Analysis in (.+)$/, (_, name) => `Configuração de Runtime & Limites da Análise Estática em ${name}`],
  [/^Verified from (\d+) concrete code\/test\/doc fact\(s\) answering (Q\d)\.$/, (_, n, q) => `Verificado a partir de ${n} fato(s) concreto(s) de código/testes/docs respondendo ${q}.`],
  [/^Static route\/tool extraction verifies registered handlers, not runtime middleware ordering or external proxy\/WAF rules\.$/, () => `A extração estática de rotas/tools confirma os handlers registrados, mas não a ordem de middlewares em runtime nem regras externas de proxy/WAF.`],
  [/^AST call flows verify direct static calls inside analyzed functions; dynamic callbacks, event buses, queues, or dependency injection require runtime tracing\.$/, () => `Os fluxos AST confirmam chamadas estáticas diretas dentro das funções analisadas; callbacks dinâmicos, filas, eventos ou injeção de dependência exigem tracing em runtime.`],
  [/^Static inspection captures declared schemas and top-level guards; database constraints, RLS policies, or external IAM rules must be verified separately\.$/, () => `A inspeção estática captura schemas declarados e guardas de código; constraints de banco, políticas RLS e regras externas de IAM precisam ser verificadas separadamente.`],
  [/^Type signatures document compile-time data shapes; runtime serialization\/deserialization edge cases depend on actual payloads\.$/, () => `Assinaturas de tipo documentam o formato dos dados em tempo de compilação; casos de borda de serialização dependem dos payloads reais em runtime.`],
  [/^Documentation and ADR commit subjects express design intent; full rejected-alternative rationale requires reading each individual ADR body or PR review thread\.$/, () => `A documentação e os títulos de commits de ADR expressam a intenção arquitetural; alternativas rejeitadas completas exigem ler cada ADR ou thread de revisão.`],
  [/^Test assertions prove specified behaviors exist in the test suite; actual pass\/fail status requires executing the test runner in CI or locally\.$/, () => `As asserções comprovam quais comportamentos estão especificados na suíte; o status real de aprovação exige executar o test runner em CI ou localmente.`],
  [/^Runtime-configured variables\/bindings observed in code: (.+?)\.$/, (_, list) => `Variáveis e bindings configurados em runtime observados no código: ${list}.`],
  [/^(.+?) partitions its implementation across concrete subsystems — (.+?)\.$/, (_, name, rest) => `${name} divide sua implementação em subsistemas concretos — ${rest}.`],
  [/^Across (.+?), (.+?) reveals concrete changes around (.+?)\.$/, (_, parts, name, rest) => `Ao longo de ${parts}, ${name} revela mudanças concretas em ${rest}.`],
  [/^Building (.+)$/, (_, name) => `Construindo ${name}`],
  [/^Core Runtime, Compiler & Rendering Semantics in (.+)$/, (_, name) => `Runtime Central, Compilador & Semântica de Renderização em ${name}`],
  [/^Compatibility, Security & Platform Constraints in (.+)$/, (_, name) => `Compatibilidade, Segurança & Restrições de Plataforma em ${name}`],
  [/^How (.+?) navigated (.+?) through concrete, traceable engineering compromises\.$/, (_, name, topic) => `Como ${name} conduziu ${topic} através de trade-offs concretos e rastreáveis.`],
  [/^Across (\d+) high-discussion issues, (.+?) reveals how (.+?) shaped recurring engineering decisions and system boundaries\.$/, (_, n, name, topic) => `Em ${n} issues de alta discussão, ${name} revela como ${topic} moldou decisões recorrentes de engenharia e fronteiras do sistema.`],
  [/^Concrete product changes verified in (.+?)\. Broader user adoption impact remains unverified without telemetry\.$/, (_, refs) => `Mudanças concretas de produto verificadas em ${refs}. O impacto mais amplo de adoção permanece não verificado sem telemetria.`],
  [/^Verified technical capabilities enabled by the stack: (.+?)\.$/, (_, list) => `Capacidades técnicas verificadas habilitadas pela stack: ${list}.`],
  [/^Verified scope and architecture pivots recorded across (\d+) ADRs \((.+)\)\.$/, (_, n, span) => `Pivôs de escopo e arquitetura verificados ao longo de ${n} ADRs (${span}).`],
  [/^(\d+) verified removal commits show that (.+?) actively pruned features and experiments rather than letting complexity accumulate\.$/, (_, n, name) => `${n} commits verificados de remoção mostram que ${name} podou ativamente recursos e experimentos em vez de deixar a complexidade acumular.`],
  [/^Reading only HEAD hides everything a team tried and deliberately deleted; removal history reveals scope discipline and abandoned experiments\.$/, () => `Ler apenas o HEAD esconde tudo o que o time tentou e removeu deliberadamente; o histórico de remoções revela disciplina de escopo e experimentos abandonados.`],
  [/^Architecture Decision Records preserve not just what was built, but which earlier approaches were superseded or intentionally removed as real operational constraints emerged\.$/, () => `Architecture Decision Records preservam não apenas o que foi construído, mas quais abordagens anteriores foram substituídas ou removidas diante de restrições reais de operação.`],
  [/^Full commit history \(([^)]+)\) was indexed via blobless git; full PR review comments and GitHub Discussions remain outside this summary\.$/, (_, count) => `Todo o histórico de commits (${count}) foi indexado via git blobless; comentários completos de revisão de PR e GitHub Discussions permanecem fora deste resumo.`],
  [/^API Design Debates & Specification Governance in (.+)$/, (_, name) => `Debates de Design de API & Governança de Especificações em ${name}`],
  [/^System Architecture, Dependencies & Module Map(.*)$/, (_, rest) => `Arquitetura do Sistema, Dependências & Mapa de Módulos${rest}`],
  [/^Release Milestones & Product Turning Points(.*)$/, (_, rest) => `Marcos de Release & Pontos de Virada do Produto${rest}`],
  [/^How (.+?) Evolved Across (\d+) Releases \((.+)\)$/, (_, name, count, span) => `Como ${name} Evoluiu em ${count} Releases (${span})`],
  [/^Scaffolding & Opinionated Defaults in (.+)$/, (_, name) => `Scaffolding & Decisões Opinativas em ${name}`],
  [/^Specification Contract & Design Tokens in (.+)$/, (_, name) => `Contrato de Especificação & Design Tokens em ${name}`],
  [/^Collective Stewardship & High-Engagement Debates(.*)$/, (_, rest) => `Curadoria Coletiva & Debates de Alto Engajamento${rest}`],
  [/^Paths Explored & Proposals That Never Shipped(.*)$/, (_, rest) => `Caminhos Explorados & Propostas que Nunca Foram Lançadas${rest}`],
  [/^Proposals That Never Shipped(.*)$/, (_, rest) => `Propostas que Nunca Foram Lançadas${rest}`],
  [/^Incidents, Regressions & Hard-Won Stability(.*)$/, (_, rest) => `Incidentes, Regressões & Estabilidade Conquistada${rest}`],
  [/^Performance, Concurrency & Scale Engineering in (.+)$/, (_, name) => `Engenharia de Performance, Concorrência & Escala em ${name}`],
  [/^Security, Auth & Trust Boundaries in (.+)$/, (_, name) => `Segurança, Autenticação & Fronteiras de Confiança em ${name}`],
  [/^The Story of (.+)$/, (_, name) => `A História de ${name}`],
  [/^Layered Architecture, Stack & API Contract in (.+)$/, (_, name) => `Arquitetura em Camadas, Stack & Contrato da API em ${name}`],
  [/^Build Journey: How (.+?) Was Constructed$/, (_, name) => `Jornada de Construção: Como ${name} Foi Construído`],
  [/^Engineering Review: Strengths & Improvement Opportunities$/, () => `Revisão de Engenharia: Pontos Fortes & Oportunidades de Melhoria`],
  [/^How (.+?) structures its layers, API contract, and external integration\.$/, (_, name) => `Como ${name} estrutura suas camadas, contrato de API e integração externa.`],
  [/^How (.+?) was built step-by-step across (\d+) verified commits\.$/, (_, name, count) => `Como ${name} foi construído passo a passo ao longo de ${count} commits verificados.`],
  [/^Concrete strengths and high-leverage engineering improvements identified in (.+?)\.$/, (_, name) => `Pontos fortes concretos e melhorias de engenharia de alto impacto identificados em ${name}.`],
  [
    /^Static inspection of (\d+) core file\(s\) in `([^`]+)` exposes (\d+) exported functions\/classes(.*)$/,
    (_, files, sub, exportsCount, rest) =>
      `A inspeção estática de ${files} arquivo(s) central(is) em \`${sub}\` revela ${exportsCount} função(ões)/classe(s) exportada(s)${rest
        .replace(' relying on ', ' apoiada(s) em ')
        .replace(' and verified by ', ' e coberta(s) por ')
        .replace(' paired test suite(s)', ' suíte(s) de teste pareada(s)')}`,
  ],
  [
    /^Extracted (\d+) architectural section\(s\) directly from (.+?) describing system invariants, boundaries, and design intent\.$/,
    (_, count, paths) =>
      `Extraídas ${count} seção(ões) arquitetural(is) diretamente de ${paths} descrevendo invariantes do sistema, fronteiras e intenção de design.`,
  ],
  [
    /^Static inspection of (.+?) verified (\d+) solid engineering practice\(s\) and surfaced (\d+) concrete improvement area\(s\): (.+)\.$/,
    (_, name, sCount, oCount, list) =>
      `A inspeção estática de ${name} verificou ${sCount} boa(s) prática(s) de engenharia e levantou ${oCount} ponto(s) concreto(s) de melhoria: ${list}.`,
  ],
  [
    /^(.+?) implements a (.+?) service structured across (.+?)\.(.*)$/,
    (_, name, fw, layers, rest) =>
      `${name} implementa um serviço ${fw} estruturado em ${layers}.${rest
        .replace(' Exposes ', ' Expõe ')
        .replace(' External integration uses ', ' A integração externa utiliza ')}`,
  ],
  [
    /^Concrete module map \((.+?)\) and integration primitives \((.+?)\)\.$/,
    (_, map, prims) => `Mapa concreto de módulos (${map}) e primitivas de integração (${prims}).`,
  ],
  [
    /^Top actionable upgrades: (.+)\.$/,
    (_, list) => `Principais evoluções recomendadas: ${list}.`,
  ],
  [
    /^Static inspection covered (\d+) key source file\(s\), root manifest, and container config; runtime profiling requires live execution\.$/,
    (_, count) =>
      `A inspeção estática analisou ${count} arquivo(s)-chave de código, o manifesto raiz e a configuração de container; métricas de performance exigem execução ao vivo.`,
  ],
  [
    /^Across (\d+) commits, (.+?) progressed from initial scaffolding to API integration, testing, and container packaging\.$/,
    (_, count, name) =>
      `Ao longo de ${count} commits, ${name} evoluiu da estrutura inicial até a integração com a API externa, testes e empacotamento em container.`,
  ],
  [
    /^Strength: (.+?) — (.+)$/,
    (_, title, detail) => `Ponto forte: ${title} — ${detail}`,
  ],
  [
    /^Opportunity: (.+?) — (.+)$/,
    (_, title, detail) => `Oportunidade de melhoria: ${title} — ${detail}`,
  ],

  // Editorial hypotheses, takeaways, and perspective angles
  [
    /^Created in (\d{4}), (.+?) frames a concrete engineering problem in its README and reflects that scope across its top-level module structure\.$/,
    (_, year, repo) =>
      `Criado em ${year}, ${repo} define um problema concreto de engenharia em seu README e reflete esse escopo na estrutura de módulos principais.`,
  ],
  [
    /^A grounded understanding of what (.+?) exists to solve and how its codebase is partitioned\.$/,
    (_, name) =>
      `Uma compreensão fundamentada do problema que ${name} resolve e de como sua base de código é particionada.`,
  ],
  [
    /^How top-level modules \((.+?)\) map to technical responsibilities\.$/,
    (_, mods) => `Como os módulos principais (${mods}) se mapeiam em responsabilidades técnicas.`,
  ],
  [
    /^Across (\d+) observed migration milestones spanning (.+?), (.+?) executed incremental transitions rather than a single big-bang rewrite\.$/,
    (_, count, span, name) =>
      `Ao longo de ${count} marcos de migração observados em ${span}, ${name} executou transições incrementais em vez de uma única reescrita big-bang.`,
  ],
  [
    /^How (.+?) navigated multi-phase migrations and rewrites across (.+?) using verifiable git evidence\.$/,
    (_, name, span) =>
      `Como ${name} conduziu migrações e reescritas em múltiplas fases durante ${span} segundo evidências verificáveis no git.`,
  ],
  [
    /^Across (\d+) explicit domain rename commits \(starting (.+?)\), (.+?) refined its core vocabulary as product metaphors matured\.$/,
    (_, count, start, name) =>
      `Ao longo de ${count} commits explícitos de renomeação de domínio (desde ${start}), ${name} refinou seu vocabulário central conforme as metáforas do produto amadureceram.`,
  ],
  [
    /^How (.+?)'s core concepts and naming evolved through verifiable git rename milestones\.$/,
    (_, name) =>
      `Como os conceitos centrais e a nomenclatura de ${name} evoluíram através de marcos verificáveis de renomeação no git.`,
  ],
  [
    /^How (.+?) uses public threads to test ideas and negotiate trade-offs\.$/,
    (_, name) => `Como ${name} usa threads públicas para testar ideias e negociar trade-offs.`,
  ],
  [
    /^Public threads with (\d+)\+ comments alongside (\d+)\+ observed contributors illustrate how decisions in (.+?) are negotiated in the open\.$/,
    (_, comments, contribs, name) =>
      `Threads públicas com ${comments}+ comentários ao lado de ${contribs}+ contribuidores observados ilustram como decisões em ${name} são negociadas abertamente.`,
  ],
  [
    /^How (.+?) is organized under the hood — its modules, dependencies, and build structure\.$/,
    (_, name) =>
      `Como ${name} é organizado por baixo dos panos — seus módulos, dependências e estrutura de build.`,
  ],
  [
    /^Core dependency graph and build\/test conventions documented in (.+?)\.$/,
    (_, file) => `Grafo de dependências centrais e convenções de build/testes documentados em ${file}.`,
  ],
  [
    /^Inspecting (.+?) shows how (.+?) partitions its (.+?) modules, manages dependencies, and structures developer workflows\.$/,
    (_, files, name, eco) =>
      `Inspecionar ${files} mostra como ${name} particiona seus módulos ${eco}, gerencia dependências e estrutura o fluxo de desenvolvimento.`,
  ],
  [
    /^Primary language: (.+?)\. Additional languages: (.+?)\. Manifest: (.+?)\. Top-level modules: (.+)$/,
    (_, lang, add, man, mods) =>
      `Linguagem principal: ${lang}. Linguagens adicionais: ${add}. Manifesto: ${man}. Módulos principais: ${mods}`,
  ],
  [
    /^Chronological sequence in (.+?) \((\d+) events, (.+?)\) from (.+?) to (.+?)\.$/,
    (_, sub, count, span, from, to) =>
      `Sequência cronológica em ${sub} (${count} eventos, ${span}) de ${from} até ${to}.`,
  ],
  [
    /^Co-located evolution in (.+?) across (\d+) changes \((.+?)\), progressing from (.+?) to (.+?)\.$/,
    (_, sub, count, span, from, to) =>
      `Evolução concentrada em ${sub} ao longo de ${count} mudanças (${span}), avançando de ${from} até ${to}.`,
  ],
  [
    /^Verbatim discussion excerpts across anchor threads and (\d+)\+ observed contributors illustrate how decisions in (.+?) are negotiated in the open\.$/,
    (_, contribs, name) =>
      `Trechos literais de discussões em threads âncora e ${contribs}+ contribuidores observados ilustram como decisões em ${name} são negociadas abertamente.`,
  ],
  [
    /^How the repository structure organizes its core(.*)$/,
    (_, rest) => `Como a estrutura do repositório organiza seu núcleo${rest}`,
  ],
  [
    /^Curated Library & Reading Catalog in (.+)$/,
    (_, name) => `Biblioteca Curada & Catálogo de Leitura em ${name}`,
  ],
  [
    /^Study Guide & Thematic Map of (.+)$/,
    (_, name) => `Guia de Estudos & Mapa Temático de ${name}`,
  ],
  [
    /^(.+?) curates (\d+) reference item\(s\) \((.+?)\) organized across (.+?)\.$/,
    (_, name, count, formats, groups) =>
      `${name} reúne ${count} item(ns) de referência (${formats}) organizados em ${groups}.`,
  ],
  [
    /^How to navigate the (\d+) curated study resource\(s\) inside (.+?)\.$/,
    (_, count, name) => `Como navegar pelos ${count} recurso(s) de estudo curados em ${name}.`,
  ],
  [
    /^Skills & Plugin Registry Architecture in (.+)$/,
    (_, name) => `Arquitetura do Catálogo de Skills & Plugins em ${name}`,
  ],
  [
    /^(.+?) organizes (\d+) reusable skill\/plugin module\(s\) with structured discovery conventions for AI coding agents\.$/,
    (_, name, count) =>
      `${name} organiza ${count} módulo(s) reutilizável(is) de skills/plugins com convenções estruturadas de descoberta para agentes de código.`,
  ],
  [
    /^How (.+?) structures reusable agent skills and plugin workflows\.$/,
    (_, name) => `Como ${name} estrutura skills reutilizáveis e fluxos de plugins para agentes.`,
  ],
  // Releases, longitudinal, incidents, unshipped, benchmarks, forks, constrained systems, AI harness, systems engine
  [
    /^Comparing (\d+) substantive releases from (.+?) to (.+?) traces how (.+?) paced new capabilities, stabilization cycles, and ecosystem compatibility\.$/,
    (_, count, oldest, newest, name) =>
      `Comparar ${count} releases substantivas de ${oldest} até ${newest} revela como ${name} cadenciou novas capacidades, ciclos de estabilização e compatibilidade do ecossistema.`,
  ],
  [
    /^Sample covers (\d+) substantive GitHub Releases \(automated bot\/deploy-only tags were excluded\)\.$/,
    (_, count) =>
      `A amostra cobre ${count} GitHub Releases substantivas (tags automáticas de bots/deploy foram excluídas).`,
  ],
  [
    /^How (.+?)'s release cadence translated engineering work into concrete product eras\.$/,
    (_, name) =>
      `Como a cadência de releases de ${name} traduziu trabalho de engenharia em eras concretas do produto.`,
  ],
  [
    /^High-signal milestones sampled from (.+?) to (.+?) \((\d+) distinct months\) trace how (.+?) evolved from early foundations to its current architecture\.$/,
    (_, first, last, months, name) =>
      `Marcos de alto sinal amostrados de ${first} a ${last} (${months} meses distintos) traçam como ${name} evoluiu das fundações iniciais até sua arquitetura atual.`,
  ],
  [
    /^How (.+?)'s codebase and abstractions matured across (\d+) sampled eras \((.+?) → (.+?)\)\.$/,
    (_, name, months, first, last) =>
      `Como a base de código e as abstrações de ${name} amadureceram ao longo de ${months} eras amostradas (${first} → ${last}).`,
  ],
  [
    /^How user-facing workflows and capabilities evolved from (.+?) to (.+?)\.$/,
    (_, first, last) =>
      `Como os fluxos de usuário e capacidades evoluíram de ${first} até ${last}.`,
  ],
  [
    /^How (.+?) evolved chronologically from (.+?) to (.+?) across (\d+) verified eras\.$/,
    (_, name, first, last, count) =>
      `Como ${name} evoluiu cronologicamente de ${first} até ${last} em ${count} eras verificadas.`,
  ],
  [
    /^How (.+?) diagnosed failures, reverted risky changes, and hardened reliability under real-world pressure\.$/,
    (_, name) =>
      `Como ${name} diagnosticou falhas, reverteu mudanças arriscadas e fortaleceu a confiabilidade sob pressão real.`,
  ],
  [
    /^Across (\d+) verified (?:incident|regression).*?in (.+?), .*$/,
    (_, count, name) =>
      `Ao longo de ${count} registros verificados de incidentes e regressões em ${name}, o histórico mostra como falhas foram diagnosticadas e mitigadas.`,
  ],
  [
    /^Across (.+?), (.+?) reveals how (.+?) shaped recurring engineering decisions and system boundaries\.$/,
    (_, parts, name, topic) =>
      `Ao longo de ${parts}, ${name} revela como ${topic} moldou decisões recorrentes de engenharia e fronteiras do sistema.`,
  ],
  [
    /^Direct index of (\d+) curated technical reference\(s\) \((.+?)\)\.$/,
    (_, count, formats) =>
      `Índice direto de ${count} referência(s) técnica(s) curada(s) (${formats}).`,
  ],
  [
    /^How (.+?) structures a personal learning library for rapid discovery\.$/,
    (_, name) => `Como ${name} estrutura uma biblioteca pessoal de estudos para descoberta rápida.`,
  ],
  [
    /^Anatomy of (\d+) reusable skill\/plugin entries and how agents load them\.$/,
    (_, count) =>
      `Anatomia de ${count} entradas reutilizáveis de skills/plugins e como agentes as carregam.`,
  ],
  [
    /^How (.+?) packages domain expertise into portable workflows\.$/,
    (_, name) => `Como ${name} empacota conhecimento de domínio em fluxos portáteis.`,
  ],
  [
    /^How (.+?) delivers its API contract(.*?) and local Docker setup\.$/,
    (_, name, openapi) =>
      `Como ${name} entrega seu contrato de API${openapi ? ' com documentação interativa Swagger/OpenAPI' : ''} e ambiente Docker local.`,
  ],
  [
    /^Read full discussion threads on (.+?)\.$/,
    (_, items) => `Ler as threads completas de discussão em ${items}.`,
  ],
  [
    /^Inspect full changelog entries between (.+?) and (.+?)\.$/,
    (_, a, b) => `Inspecionar entradas completas de changelog entre ${a} e ${b}.`,
  ],
  [
    /^Primary language: (.+?)(?:\. Additional languages: (.+?))?(?:\. Manifest: (.+?))?(?:\. Top-level modules: (.+))?$/,
    (_, lang, add, man, mods) =>
      [
        `Linguagem principal: ${lang}`,
        add ? `Linguagens adicionais: ${add}` : null,
        man ? `Manifesto: ${man}` : null,
        mods ? `Módulos principais: ${mods}` : null,
      ]
        .filter(Boolean)
        .join('. '),
  ],
  [
    /^Documentation \/ specification repository(.*)$/,
    (_, rest) =>
      `Repositório de documentação / especificação${rest
        .replace('. Additional languages: ', '. Linguagens adicionais: ')
        .replace('. Manifest: ', '. Manifesto: ')
        .replace('. Top-level modules: ', '. Módulos principais: ')}`,
  ],
  [
    /^Workspace monorepo with (\d+) packages \((.+?)\) declared in (.+?)\.$/,
    (_, count, list, file) =>
      `Monorepo com ${count} workspaces (${list}) declarados em ${file}.`,
  ],
  [
    /^Performance, Memory & Concurrency Engineering in (.+)$/,
    (_, name) => `Engenharia de Performance, Memória & Concorrência em ${name}`,
  ],
  [
    /^Fork (?:Mirror|Lineage|Customization)[\s:&—-]*(.+)$/i,
    (_, rest) => `Linhagem de Fork & Customização — ${rest}`,
  ],
  [
    /^Benchmark & Challenge Hub Architecture in (.+)$/,
    (_, name) => `Arquitetura do Hub de Benchmark & Desafio em ${name}`,
  ],
  [
    /^Constrained Performance System Architecture in (.+)$/,
    (_, name) => `Arquitetura de Sistema Sob Restrição & Performance em ${name}`,
  ],
  [
    /^AI Agent Harness & MCP Runtime in (.+)$/,
    (_, name) => `Harness de Agentes IA & Runtime MCP em ${name}`,
  ],
  [
    /^Systems & High-Performance Engine Architecture in (.+)$/,
    (_, name) => `Arquitetura de Motor de Sistemas & Alta Performance em ${name}`,
  ],
];

export function translateEditorialStringToPtBr(en: string): string {
  const trimmed = en.trim();
  if (!trimmed) return en;
  if (EXACT_PHRASES[trimmed]) return EXACT_PHRASES[trimmed];
  if (TYPED_EXACT_MAP[trimmed]) return TYPED_EXACT_MAP[trimmed];

  for (const [rx, formatter] of PATTERN_RULES) {
    const match = trimmed.match(rx);
    if (match) {
      return formatter(...match);
    }
  }
  return en;
}

export function bilingualEditorial(en: string): LocalizedText {
  const pt = translateEditorialStringToPtBr(en);
  return bilingual(en, pt);
}
