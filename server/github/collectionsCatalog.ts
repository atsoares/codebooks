/**
 * Separated, Data-Driven Collections Catalog for Codebooks (/collections).
 *
 * Strictly separates TWO distinct discovery worlds:
 * 1. CAREER_TRACK_COLLECTIONS (`kind: 'career'`):
 *    Dynamic tech career study roadmaps (2026–2027) designed as living study guides
 *    where each repository includes why-to-study notes and a progression stage.
 *    Update this array anytime a landmark repository emerges.
 * 2. GITHUB_OFFICIAL_COLLECTIONS (`kind: 'github'`):
 *    Official GitHub Collections (https://github.com/collections/<slug>) fetched live
 *    via `parseGitHubCollectionHtml`, categorized for instant filtering & Load More.
 */

export type CollectionKind = 'career' | 'github';

export type GitHubCollectionCategory =
  | 'engineering'
  | 'ai-data'
  | 'learning'
  | 'games-creative'
  | 'made-in-world';

export interface CollectionRepoEntry {
  rank: number;
  owner: string;
  repo: string;
  fullName: string;
  title: string;
  description: string;
  descriptionPt?: string;
  studyStage?: 'foundation' | 'production' | 'frontier';
  language: string;
  stars: number;
  url: string;
  motif: 'constellation' | 'blueprint-grid' | 'waveform' | 'editorial-lines' | 'monolith';
}

export interface CollectionCatalogItem {
  slug: string;
  kind: CollectionKind;
  category?: GitHubCollectionCategory;
  title: string;
  titlePt: string;
  kicker: string;
  description: string;
  descriptionPt: string;
  accentColor: string;
  sourceUrl: string;
  updatedTag?: string;
  curatedItems?: CollectionRepoEntry[];
}

function repoEntry(
  rank: number,
  fullName: string,
  language: string,
  stars: number,
  description: string,
  descriptionPt: string,
  studyStage: 'foundation' | 'production' | 'frontier',
  motif: CollectionRepoEntry['motif']
): CollectionRepoEntry {
  const [owner, repo] = fullName.split('/');
  return {
    rank,
    owner: owner ?? '',
    repo: repo ?? fullName,
    fullName,
    title: (repo ?? fullName)
      .replace(/[-_]+/g, ' ')
      .replace(/\b\w/g, (ch) => ch.toUpperCase()),
    description,
    descriptionPt,
    studyStage,
    language,
    stars,
    url: `https://github.com/${fullName}`,
    motif,
  };
}

/**
 * 1. CAREER STUDY ROADMAPS (Living, Evolving Tech Career Tracks)
 */
export const CAREER_TRACK_COLLECTIONS: CollectionCatalogItem[] = [
  {
    slug: 'ai-systems-infra',
    kind: 'career',
    title: 'AI Systems & Inference Infrastructure',
    titlePt: 'Engenharia de Sistemas & Infraestrutura de IA',
    kicker: 'CAREER ROADMAP · AI SYSTEMS & INFRA',
    description:
      'Learn how to serve LLMs at scale, cut GPU inference latency and costs, run vector search, and observe agents in production.',
    descriptionPt:
      'Entenda como servir modelos em escala, reduzir custos de inferência em GPU, operar busca vetorial e monitorar agentes em produção.',
    accentColor: '#314A68',
    sourceUrl: 'https://codebooks.dev/collections/ai-systems-infra',
    updatedTag: '2026–2027',
    curatedItems: [
      repoEntry(
        1,
        'vllm-project/vllm',
        'Python',
        45000,
        'Industry standard for high-throughput LLM serving. Study PagedAttention, GPU memory management, and continuous batching.',
        'Padrão da indústria para inferência rápida e barata de LLMs em produção. Essencial para entender PagedAttention, memória de GPU e latência.',
        'production',
        'monolith'
      ),
      repoEntry(
        2,
        'GokuMohandas/Made-With-ML',
        'Python',
        38000,
        'End-to-end engineering playbook for taking ML systems from notebook experiments to tested, monitored production pipelines.',
        'Guia prático completo para tirar modelos do ambiente de testes e colocá-los em produção com testes automatizados, monitoramento de drift e CI/CD.',
        'foundation',
        'editorial-lines'
      ),
      repoEntry(
        3,
        'langfuse/langfuse',
        'TypeScript',
        11000,
        'Open-source LLM engineering & observability platform: trace token costs, latency, prompt versions, and production evals.',
        'Plataforma open-source de observabilidade e engenharia de LLM. Mostra na prática como rastrear custos, latência, prompts e avaliações em escala.',
        'production',
        'blueprint-grid'
      ),
      repoEntry(
        4,
        'qdrant/qdrant',
        'Rust',
        23000,
        'High-performance vector similarity search engine written in Rust for large-scale RAG and semantic retrieval.',
        'Motor de busca vetorial de alta performance em Rust, fundamental para arquitetura de dados e RAG em escala.',
        'production',
        'constellation'
      ),
      repoEntry(
        5,
        'pgvector/pgvector',
        'C',
        15000,
        'Open-source vector similarity search inside PostgreSQL — learn HNSW/IVFFlat indexing without adding a separate database.',
        'Busca vetorial open-source direto no PostgreSQL — ideal para estudar índices HNSW/IVFFlat mantendo arquitetura enxuta.',
        'foundation',
        'waveform'
      ),
    ],
  },
  {
    slug: 'ai-security-governance',
    kind: 'career',
    title: 'AI Security, Governance & Reliability',
    titlePt: 'Segurança, Governança & Confiabilidade de IA',
    kicker: 'CAREER ROADMAP · AI SECURITY & EVALS',
    description:
      'Build runtime guardrails, red-team LLMs against prompt injection and data leaks, and automate unit tests for non-deterministic systems.',
    descriptionPt:
      'Crie barreiras (guardrails), teste vulnerabilidades contra prompt injection e vazamento de dados, e audite agentes com evals automatizados.',
    accentColor: '#5E2C36',
    sourceUrl: 'https://codebooks.dev/collections/ai-security-governance',
    updatedTag: '2026–2027',
    curatedItems: [
      repoEntry(
        1,
        'guardrails-ai/guardrails',
        'Python',
        5200,
        'Validate LLM inputs and outputs with structured schemas to block PII leaks, hallucinations, and policy violations.',
        'Valide entradas e saídas de LLMs garantindo que a IA não vaze dados sensíveis (PII), não alucine fora do escopo e siga regras de negócio.',
        'foundation',
        'blueprint-grid'
      ),
      repoEntry(
        2,
        'NVIDIA/garak',
        'Python',
        4600,
        'LLM vulnerability scanner (like Nmap for AI) to probe models for prompt injection, jailbreaks, and data exfiltration.',
        'Scanner de vulnerabilidades para LLMs (semelhante ao Nmap para IA). Permite testar modelos contra prompt injection, jailbreaks e vazamentos.',
        'production',
        'monolith'
      ),
      repoEntry(
        3,
        'confident-ai/deepeval',
        'Python',
        6800,
        'Unit testing framework for LLMs: audit hallucination, faithfulness, toxicity, and regression metrics in CI before deploy.',
        'Framework de testes unitários para LLMs. Indispensável para auditar alucinação, fidelidade e precisão antes de subir qualquer mudança.',
        'production',
        'editorial-lines'
      ),
      repoEntry(
        4,
        'OWASP/www-project-top-10-for-large-language-model-applications',
        'Markdown',
        4200,
        'Canonical threat taxonomy and mitigation reference for LLM and agentic applications.',
        'Referência canônica de ameaças e mitigações de segurança para aplicações com LLMs e agentes autônomos.',
        'foundation',
        'constellation'
      ),
    ],
  },
  {
    slug: 'agentic-product-ux',
    kind: 'career',
    title: 'Agentic Product, Memory & Human Interface',
    titlePt: 'Produto, Agentes & Interface Humana',
    kicker: 'CAREER ROADMAP · PRODUCT & AGENT UX',
    description:
      'For PMs, Designers, and Solutions Engineers: study stateful agent graphs, MCP tool standards, persistent memory, and human-in-the-loop UX.',
    descriptionPt:
      'Para PMs, Designers e Engenheiros de Soluções: estude agentes com estado, protocolo MCP, memória persistente e UX com aprovação humana.',
    accentColor: '#5C3A2E',
    sourceUrl: 'https://codebooks.dev/collections/agentic-product-ux',
    updatedTag: '2026–2027',
    curatedItems: [
      repoEntry(
        1,
        'langchain-ai/langgraph',
        'Python',
        12500,
        'Stateful, cyclic multi-agent orchestration with built-in checkpoints and human-in-the-loop approval interrupts.',
        'Arquitetura para agentes com estado e fluxos cíclicos, incluindo pontos de aprovação humana (human-in-the-loop) — conceito central de UX para IA.',
        'foundation',
        'constellation'
      ),
      repoEntry(
        2,
        'modelcontextprotocol/servers',
        'TypeScript',
        42000,
        'Official Model Context Protocol (MCP) reference servers defining how AI agents securely connect to tools, APIs, and databases.',
        'Repositório oficial do MCP (Model Context Protocol). Define o padrão aberto de como agentes se conectam com segurança a bancos, APIs e ferramentas.',
        'foundation',
        'blueprint-grid'
      ),
      repoEntry(
        3,
        'mem0ai/mem0',
        'Python',
        28000,
        'Persistent memory layer for AI assistants that retains user preferences across sessions without blowing up context windows.',
        'Camada de memória persistente para agentes. Crucial para desenhar produtos que lembram preferências do usuário sem estourar o contexto.',
        'production',
        'waveform'
      ),
      repoEntry(
        4,
        'browser-use/browser-use',
        'Python',
        56000,
        'Shows how agents perceive and operate live web interfaces like humans — essential study for adaptive UI design.',
        'Mostra como agentes navegam e operam interfaces web como humanos, excelente para estudar o futuro de interfaces adaptativas.',
        'frontier',
        'editorial-lines'
      ),
    ],
  },
  {
    slug: 'physical-ai-robotics',
    kind: 'career',
    title: 'Physical AI, Edge Inference & Robotics',
    titlePt: 'Fronteira Física, Edge AI & Robótica',
    kicker: 'CAREER ROADMAP · EMBODIED & EDGE AI',
    description:
      'Dive into robotics foundation models, high-precision physics simulation, quantized on-device inference, and ROS 2 autonomy.',
    descriptionPt:
      'Para quem mira robótica, sistemas embarcados e Embodied AI: modelos pré-treinados para robôs, simulação física e inferência local em hardware.',
    accentColor: '#4E5B4C',
    sourceUrl: 'https://codebooks.dev/collections/physical-ai-robotics',
    updatedTag: '2026–2027',
    curatedItems: [
      repoEntry(
        1,
        'huggingface/lerobot',
        'Python',
        14000,
        'End-to-end open robotics toolkit with pretrained policies, datasets, and real-world + simulated robot control.',
        'O repositório referência para democratizar robótica com IA: modelos pré-treinados, datasets e controle para robôs reais e simulados.',
        'foundation',
        'constellation'
      ),
      repoEntry(
        2,
        'isaac-sim/IsaacLab',
        'Python',
        4500,
        'NVIDIA unified framework for robot reinforcement learning inside high-precision GPU physics simulations.',
        'Framework unificado da NVIDIA para treinamento de robôs via aprendizado por reforço em ambientes físicos simulados de alta precisão.',
        'frontier',
        'monolith'
      ),
      repoEntry(
        3,
        'ggml-org/llama.cpp',
        'C++',
        78000,
        'Pure C/C++ LLM inference with extreme CPU/GPU optimization and quantization — the backbone of local and Edge AI.',
        'Essencial para hardware e sistemas embarcados (Edge AI), permitindo rodar modelos localmente com otimização extrema de CPU/GPU e quantização.',
        'production',
        'blueprint-grid'
      ),
      repoEntry(
        4,
        'ros-wg-embodied-ai/awesome-embodied-ai-ros',
        'Markdown',
        1800,
        'Curated bridge connecting ROS 2 (the robotics OS standard) with vision, speech, and autonomous navigation foundation models.',
        'Lista curada conectando o ROS 2 (sistema operacional padrão da robótica) com modelos fundacionais de visão, fala e navegação autônoma.',
        'foundation',
        'editorial-lines'
      ),
    ],
  },
  {
    slug: 'backend-apis',
    kind: 'career',
    title: 'Backend, APIs & Distributed Systems',
    titlePt: 'Backend, APIs & Sistemas Distribuídos',
    kicker: 'CAREER ROADMAP · BACKEND & SYSTEMS',
    description:
      'Master HTTP engines, typed APIs, consensus algorithms, reverse proxies, and high-throughput messaging architectures.',
    descriptionPt:
      'Domine motores HTTP, APIs tipadas, consenso distribuído, proxies reversos e mensageria de alta vazão.',
    accentColor: '#252C38',
    sourceUrl: 'https://codebooks.dev/collections/backend-apis',
    updatedTag: 'Core Track',
    curatedItems: [
      repoEntry(
        1,
        'honojs/hono',
        'TypeScript',
        23500,
        'Ultrafast Web-Standards HTTP router running on Workers, Bun, Deno, and Node — a masterclass in zero-dependency API design.',
        'Roteador HTTP ultrarrápido baseado em Web Standards — aula prática de arquitetura limpa e zero dependências.',
        'foundation',
        'blueprint-grid'
      ),
      repoEntry(
        2,
        'fastapi/fastapi',
        'Python',
        84000,
        'Type-driven async Python API framework combining Starlette, Pydantic, and automatic OpenAPI generation.',
        'Framework Python assíncrono guiado por tipos com validação Pydantic e OpenAPI automático.',
        'foundation',
        'editorial-lines'
      ),
      repoEntry(
        3,
        'caddyserver/caddy',
        'Go',
        63000,
        'Extensible Go web server with automatic HTTPS — study modular plugin architecture and TLS lifecycle automation.',
        'Servidor web extensível em Go com HTTPS automático — referência em arquitetura modular e automação TLS.',
        'production',
        'monolith'
      ),
      repoEntry(
        4,
        'etcd-io/etcd',
        'Go',
        49000,
        'Distributed key-value store backing Kubernetes. Essential reading to understand Raft consensus and linearizable reads.',
        'Key-value distribuído que sustenta o Kubernetes. Leitura essencial para entender consenso Raft e consistência forte.',
        'frontier',
        'constellation'
      ),
      repoEntry(
        5,
        'nats-io/nats-server',
        'Go',
        16800,
        'Cloud-native distributed messaging system showcasing lightweight pub/sub, JetStream persistence, and leaf-node topologies.',
        'Sistema de mensageria distribuída cloud-native focado em baixa latência, JetStream e topologias resilientes.',
        'production',
        'waveform'
      ),
    ],
  },
  {
    slug: 'frontend-ui-architecture',
    kind: 'career',
    title: 'Frontend, UI Architecture & Compilers',
    titlePt: 'Frontend, Arquitetura de UI & Compiladores',
    kicker: 'CAREER ROADMAP · FRONTEND & DESIGN SYSTEMS',
    description:
      'Go beyond components: study RFC governance, bundler internals, reactive compilers, and accessible design-system primitives.',
    descriptionPt:
      'Vá além de componentes: estude governança via RFCs, internos de bundlers, compiladores reativos e primitivas acessíveis de Design System.',
    accentColor: '#46384E',
    sourceUrl: 'https://codebooks.dev/collections/frontend-ui-architecture',
    updatedTag: 'Core Track',
    curatedItems: [
      repoEntry(
        1,
        'reactjs/rfcs',
        'Markdown',
        8400,
        'The public design records behind Hooks, Concurrent Rendering, and Server Components.',
        'Os registros públicos de design por trás de Hooks, Concurrent Rendering e Server Components.',
        'foundation',
        'editorial-lines'
      ),
      repoEntry(
        2,
        'vitejs/vite',
        'TypeScript',
        72000,
        'Next-generation frontend build tool — study native ESM dev servers, HMR module graphs, and Rollup/Rolldown pipelines.',
        'Ferramenta moderna de build frontend — estude servidores ESM nativos, grafos de HMR e pipelines de empacotamento.',
        'production',
        'blueprint-grid'
      ),
      repoEntry(
        3,
        'sveltejs/svelte',
        'JavaScript',
        82000,
        'Compiler-first UI framework that turns declarative components into surgical DOM updates with fine-grained runes.',
        'Framework orientado a compilador que transforma componentes declarativos em atualizações cirúrgicas no DOM.',
        'frontier',
        'waveform'
      ),
      repoEntry(
        4,
        'tailwindlabs/tailwindcss',
        'TypeScript',
        87000,
        'Utility-first CSS engine (Oxide) illustrating high-speed static class extraction and token-driven design systems.',
        'Motor CSS utility-first ilustrando extração estática ultrarrápida e design systems guiados por tokens.',
        'production',
        'monolith'
      ),
      repoEntry(
        5,
        'shadcn-ui/ui',
        'TypeScript',
        84000,
        'Copy-paste accessible component architecture that reshaped how teams own and customize UI primitives.',
        'Arquitetura de componentes acessíveis que redefiniu como times adotam e personalizam Design Systems.',
        'foundation',
        'constellation'
      ),
    ],
  },
  {
    slug: 'devops-cloud-native',
    kind: 'career',
    title: 'DevOps, Cloud Native & Observability',
    titlePt: 'DevOps, Cloud Native & Observabilidade',
    kicker: 'CAREER ROADMAP · SRE & CLOUD NATIVE',
    description:
      'Learn orchestration control planes, time-series metrics, distributed tracing, and resilient infrastructure automation.',
    descriptionPt:
      'Estude control planes de orquestração, métricas em séries temporais, tracing distribuído e automação de infraestrutura resiliente.',
    accentColor: '#36383C',
    sourceUrl: 'https://codebooks.dev/collections/devops-cloud-native',
    updatedTag: 'Core Track',
    curatedItems: [
      repoEntry(
        1,
        'kubernetes/kubernetes',
        'Go',
        114000,
        'Production-grade container orchestration: study reconciliation loops, controllers, and declarative cluster state.',
        'Orquestração de containers em escala: estude loops de reconciliação, controllers e estado declarativo.',
        'frontier',
        'constellation'
      ),
      repoEntry(
        2,
        'prometheus/prometheus',
        'Go',
        58000,
        'Time-series monitoring engine and PromQL — essential study for alerting, scraping, and storage compaction.',
        'Motor de monitoramento em séries temporais e PromQL — referência em alertas, scraping e compactação.',
        'production',
        'monolith'
      ),
      repoEntry(
        3,
        'open-telemetry/opentelemetry-collector',
        'Go',
        5200,
        'Vendor-agnostic telemetry pipeline for collecting, transforming, and exporting traces, metrics, and logs.',
        'Pipeline agnóstico de telemetria para coletar, transformar e exportar traces, métricas e logs.',
        'production',
        'blueprint-grid'
      ),
      repoEntry(
        4,
        'grafana/grafana',
        'TypeScript',
        67000,
        'Open observability visualization platform unifying metrics, logs, traces, and incident dashboards.',
        'Plataforma aberta de visualização de observabilidade unificando métricas, logs, traces e dashboards.',
        'foundation',
        'waveform'
      ),
    ],
  },
  {
    slug: 'data-engineering-analytics',
    kind: 'career',
    title: 'Data Engineering & Modern Analytics',
    titlePt: 'Engenharia de Dados & Analytics Moderno',
    kicker: 'CAREER ROADMAP · DATA & LAKEHOUSE',
    description:
      'Explore vectorized analytical engines, open table formats (Iceberg), columnar DataFrames, and software-engineered SQL transformations.',
    descriptionPt:
      'Explore motores analíticos vetorizados, formatos abertos de tabela (Iceberg), DataFrames colunares e transformações SQL versionadas.',
    accentColor: '#2F453B',
    sourceUrl: 'https://codebooks.dev/collections/data-engineering-analytics',
    updatedTag: 'Core Track',
    curatedItems: [
      repoEntry(
        1,
        'duckdb/duckdb',
        'C++',
        28000,
        'In-process analytical SQL database with vectorized execution — study how single-node OLAP rivals distributed clusters.',
        'Banco SQL analítico in-process com execução vetorizada — estude como OLAP local rivaliza com clusters distribuídos.',
        'foundation',
        'monolith'
      ),
      repoEntry(
        2,
        'pola-rs/polars',
        'Rust',
        33000,
        'Lightning-fast DataFrame library in Rust built on Apache Arrow and lazy query optimization.',
        'Biblioteca de DataFrames ultrarrápida em Rust construída sobre Apache Arrow e otimização lazy.',
        'production',
        'blueprint-grid'
      ),
      repoEntry(
        3,
        'apache/iceberg',
        'Java',
        7200,
        'Open table format for huge analytic datasets bringing ACID snapshots, schema evolution, and time travel to object storage.',
        'Formato aberto de tabelas para grandes volumes analíticos com snapshots ACID, evolução de schema e time travel.',
        'frontier',
        'constellation'
      ),
      repoEntry(
        4,
        'dbt-labs/dbt-core',
        'Python',
        10600,
        'Brings version control, modular DAGs, and automated data quality tests to SQL analytics engineering.',
        'Traz versionamento, DAGs modulares e testes automatizados de qualidade de dados para a engenharia analítica.',
        'foundation',
        'editorial-lines'
      ),
    ],
  },
];

function ghCollection(
  slug: string,
  category: GitHubCollectionCategory,
  title: string,
  titlePt: string,
  description: string,
  descriptionPt: string,
  accentColor: string
): CollectionCatalogItem {
  return {
    slug,
    kind: 'github',
    category,
    title,
    titlePt,
    kicker: `GITHUB COLLECTION · ${slug.toUpperCase()}`,
    description,
    descriptionPt,
    accentColor,
    sourceUrl: `https://github.com/collections/${slug}`,
  };
}

/**
 * 2. OFFICIAL GITHUB COLLECTIONS (https://github.com/collections)
 * Completely separate from Career Tracks. Clicking any item fetches live repos
 * directly from GitHub's official collection page via `parseGitHubCollectionHtml`.
 */
export const GITHUB_OFFICIAL_COLLECTIONS: CollectionCatalogItem[] = [
  // Featured & Community Highlights
  ghCollection(
    'made-in-brazil',
    'made-in-world',
    'Made in Brazil',
    'Made in Brazil',
    'Open source projects built in or receiving significant contributions from Brazil.',
    'Projetos open source criados no Brasil ou com contribuições relevantes da comunidade brasileira.',
    '#4E5B4C'
  ),
  ghCollection(
    'github-copilot-sdk-contest-winners',
    'ai-data',
    'GitHub Copilot SDK Contest Winners',
    'Vencedores do Contest GitHub Copilot SDK',
    'A collection of projects from the winners of the GitHub Copilot SDK weekend contest.',
    'Projetos vencedores do desafio GitHub Copilot SDK.',
    '#314A68'
  ),
  ghCollection(
    'game-engines',
    'games-creative',
    'Game Engines',
    'Motores de Jogos (Game Engines)',
    'Frameworks for building games across multiple platforms.',
    'Frameworks e motores para construir jogos em múltiplas plataformas.',
    '#5C3A2E'
  ),
  ghCollection(
    'choosing-projects',
    'learning',
    'How to choose your first open source project',
    'Como escolher seu primeiro projeto open source',
    'New to open source? Find welcoming projects and start making impactful contributions.',
    'Novo em open source? Descubra projetos acolhedores para fazer suas primeiras contribuições.',
    '#2F453B'
  ),
  ghCollection(
    'clean-code-linters',
    'engineering',
    'Clean code linters',
    'Linters de Código Limpo',
    'Make sure your code matches your style guide with these essential code linters.',
    'Garanta qualidade e padronização de código com os principais linters open source.',
    '#252C38'
  ),
  ghCollection(
    'devops-tools',
    'engineering',
    'DevOps tools',
    'Ferramentas DevOps',
    'Tools to help you manage servers and deploy happier and more often with confidence.',
    'Ferramentas para gerenciar servidores e fazer deploys com segurança e frequência.',
    '#36383C'
  ),
  ghCollection(
    'front-end-javascript-frameworks',
    'engineering',
    'Front-end JavaScript frameworks',
    'Frameworks JavaScript de Front-end',
    'Essential open source frameworks for building modern web applications.',
    'Os principais frameworks open source para construir aplicações web modernas.',
    '#46384E'
  ),
  ghCollection(
    'machine-learning',
    'ai-data',
    'Getting started with machine learning',
    'Começando em Machine Learning',
    'Foundational libraries and resources for data-based predictions and ML.',
    'Bibliotecas e recursos fundamentais para começar em Machine Learning.',
    '#314A68'
  ),
  ghCollection(
    'open-source-mlops',
    'ai-data',
    'Open source MLOps',
    'MLOps Open Source',
    'Open source projects to enhance your MLOps stack.',
    'Projetos open source para estruturar e escalar sua stack de MLOps.',
    '#252C38'
  ),
  ghCollection(
    'ai-model-zoos',
    'ai-data',
    'Model Zoos of ML & Deep Learning',
    'Model Zoos de ML e Deep Learning',
    'How open source frameworks organize pretrained machine and deep learning models.',
    'Repositórios de referência com modelos pré-treinados de machine e deep learning.',
    '#46384E'
  ),
  ghCollection(
    'programming-languages',
    'engineering',
    'Programming languages',
    'Linguagens de Programação',
    'A list of actively developed programming languages found on GitHub.',
    'Linguagens de programação desenvolvidas ativamente em open source no GitHub.',
    '#5E2C36'
  ),
  ghCollection(
    'projects-that-power-github',
    'engineering',
    'Projects that power GitHub',
    'Projetos que movem o GitHub',
    'Great open source projects that GitHub uses to power its own infrastructure.',
    'Projetos open source usados pelo próprio GitHub para sustentar sua infraestrutura.',
    '#1F2733'
  ),
  ghCollection(
    'protect-user-data',
    'engineering',
    'Keeping user data safe',
    'Protegendo Dados de Usuários',
    'Practical security libraries and tools to reduce risk in software projects.',
    'Ferramentas e bibliotecas práticas de segurança para proteger dados em seus projetos.',
    '#5E2C36'
  ),
  ghCollection(
    'design-essentials',
    'learning',
    'Design essentials',
    'Essenciais de Design',
    'Some of the best open source design libraries on the web for building great products.',
    'Bibliotecas open source essenciais de design e UI para construir produtos incríveis.',
    '#5C3A2E'
  ),
  ghCollection(
    'learn-to-code',
    'learning',
    'Learn to Code',
    'Aprenda a Programar',
    'Resources and interactive projects to help people learn to code.',
    'Recursos e projetos abertos para quem está aprendendo a programar.',
    '#4E5B4C'
  ),
  ghCollection(
    'text-editors',
    'engineering',
    'Text editors',
    'Editores de Texto',
    'A showcase of beloved open source code and text editors.',
    'Vitrine dos editores de código e texto open source mais marcantes.',
    '#36383C'
  ),
  ghCollection(
    'web-accessibility',
    'engineering',
    'Web accessibility',
    'Acessibilidade Web',
    'Tools to help you design and develop web projects with accessibility in mind.',
    'Ferramentas para projetar e desenvolver aplicações web acessíveis para todos.',
    '#2F453B'
  ),
  ghCollection(
    'software-development-tools',
    'engineering',
    'Software development tools',
    'Ferramentas de Desenvolvimento',
    'Build apps better, faster, and stronger.',
    'Ferramentas open source para construir software com mais velocidade e qualidade.',
    '#252C38'
  ),
  ghCollection(
    'productivity-tools',
    'engineering',
    'Software productivity tools',
    'Ferramentas de Produtividade Dev',
    'Build software faster with fewer headaches, using these tools and tricks.',
    'Utilitários e ferramentas para programar mais rápido e com menos atrito.',
    '#314A68'
  ),
  ghCollection(
    'tools-for-open-source',
    'engineering',
    'Tools for Open Source',
    'Ferramentas para Manter Open Source',
    'Software to make running and maintaining your open source project easier.',
    'Ferramentas para facilitar a manutenção e governança de projetos open source.',
    '#4E5B4C'
  ),
  ghCollection(
    'static-site-generators',
    'engineering',
    'Static Site Generators',
    'Geradores de Sites Estáticos',
    'Modern static site generators for blogs, docs, and high-speed web publishing.',
    'Geradores de sites estáticos modernos para blogs, documentações e portais.',
    '#46384E'
  ),
  ghCollection(
    'load-testing',
    'engineering',
    'Load testing',
    'Testes de Carga & Benchmark',
    'Load testing, benchmarking, and stress testing tools.',
    'Ferramentas de teste de carga, benchmark e estresse de sistemas.',
    '#5C3A2E'
  ),
  ghCollection(
    'ctf-cybersec-resources',
    'engineering',
    'CTF & Cyber Security Resources',
    'CTF e Recursos de Cibersegurança',
    'Tools, scripts, write-ups, and essentials to level up your Cyber Security skills.',
    'Ferramentas, scripts e guias práticos para evoluir em cibersegurança e desafios CTF.',
    '#5E2C36'
  ),
  ghCollection(
    'opensource-testing',
    'engineering',
    'Open Source Testing Frameworks',
    'Frameworks de Testes & QA',
    'Testing tools and frameworks to automate and deliver high quality software.',
    'Frameworks e ferramentas abertas para automação de testes e QA.',
    '#252C38'
  ),
  ghCollection(
    'react-ui',
    'engineering',
    'React UI',
    'Bibliotecas de UI para React',
    'Curated React component libraries and design systems.',
    'Curadoria de bibliotecas de componentes e sistemas de interface para React.',
    '#314A68'
  ),
  ghCollection(
    'css-frameworks',
    'engineering',
    'CSS Frameworks',
    'Frameworks CSS',
    'CSS frameworks and toolkits to style websites cleanly and consistently.',
    'Frameworks CSS para estilizar interfaces web com consistência.',
    '#46384E'
  ),
  ghCollection(
    'javascript-state-management',
    'engineering',
    'JavaScript State Management',
    'Gerenciamento de Estado em JS',
    'Libraries to manage state cleanly across JavaScript applications.',
    'Bibliotecas para gerenciar estado de forma previsível em aplicações JavaScript.',
    '#36383C'
  ),
  ghCollection(
    'green-software',
    'engineering',
    'Green Software',
    'Green Software (Computação Sustentável)',
    'Projects engineered to reduce energy consumption and carbon footprint.',
    'Projetos focados em eficiência energética e engenharia de software sustentável.',
    '#2F453B'
  ),
  ghCollection(
    'virtual-machines',
    'engineering',
    'Virtual Machines',
    'Máquinas Virtuais (VMs)',
    'Open source virtual machines, emulators, and low-level runtimes.',
    'Máquinas virtuais, emuladores e runtimes de baixo nível open source.',
    '#1F2733'
  ),
  ghCollection(
    'vulnerability-databases',
    'engineering',
    'Vulnerability Databases',
    'Bases de Vulnerabilidades',
    'Critical open databases for tracking known security flaws and advisories.',
    'Bases abertas de vulnerabilidades para monitorar riscos e falhas de segurança.',
    '#5E2C36'
  ),
  ghCollection(
    'riscv-cores',
    'engineering',
    'RISC-V Cores',
    'Processadores & Cores RISC-V',
    'Open specification processor and microcontroller cores built on RISC-V.',
    'Processadores e microcontroladores abertos baseados na arquitetura RISC-V.',
    '#5C3A2E'
  ),
  ghCollection(
    'riscv-brazil',
    'made-in-world',
    'RISC-V Cores Made in Brazil',
    'RISC-V Made in Brazil',
    'RISC-V hardware and core projects built or contributed to in Brazil.',
    'Projetos de hardware e cores RISC-V desenvolvidos no Brasil.',
    '#4E5B4C'
  ),
  ghCollection(
    'cheatsheets',
    'learning',
    'Useful cheatsheets',
    'Cheatsheets Úteis para Devs',
    'Curated cheat sheets for programming languages, CLIs, and workflows.',
    'Guias rápidos e cheatsheets para linguagens de programação e ferramentas.',
    '#314A68'
  ),
  ghCollection(
    'open-data',
    'ai-data',
    'Open data',
    'Dados Abertos (Open Data)',
    'Using GitHub to store, publish, and collaborate on machine-readable datasets.',
    'Exemplos de datasets abertos e legíveis por máquina mantidos no GitHub.',
    '#2F453B'
  ),
  ghCollection(
    'software-in-science',
    'ai-data',
    'Software in science',
    'Software na Ciência',
    'Open source software powering scientific discovery and research worldwide.',
    'Software open source impulsionando pesquisas científicas ao redor do mundo.',
    '#252C38'
  ),
  ghCollection(
    'open-journalism',
    'learning',
    'Open journalism',
    'Jornalismo Aberto & Dados',
    'How newsrooms and data journalists use open source for accurate reporting.',
    'Como redações e jornalistas de dados usam open source para investigações.',
    '#36383C'
  ),
  ghCollection(
    'javascript-game-engines',
    'games-creative',
    'JavaScript Game Engines',
    'Game Engines em JavaScript',
    'HTML5 and JavaScript game engines for web, desktop, and mobile.',
    'Motores HTML5 e JavaScript para criar jogos web, desktop e mobile.',
    '#5C3A2E'
  ),
  ghCollection(
    'web-games',
    'games-creative',
    'Web games',
    'Jogos Web Open Source',
    'Fun open source games you can play and study in the browser.',
    'Jogos open source para jogar e estudar o código direto no navegador.',
    '#46384E'
  ),
  ghCollection(
    'pixel-art-tools',
    'games-creative',
    'Pixel Art Tools',
    'Ferramentas de Pixel Art',
    'Open source apps and sprite editors for pixel artists and game devs.',
    'Aplicativos open source para criar pixel art e sprites animados.',
    '#5E2C36'
  ),
  ghCollection(
    'music',
    'games-creative',
    'Music',
    'Música & Síntese de Áudio',
    'Musically themed open source synthesizers, DAWs, and audio tools.',
    'Sintetizadores, DAWs e ferramentas musicais em código aberto.',
    '#314A68'
  ),
  ghCollection(
    'fantasy-consoles',
    'games-creative',
    'Fantasy Consoles',
    'Consoles de Fantasia (8-bit)',
    'Mini game engines simulating classic 8-bit hardware constraints.',
    'Mini motores de jogos que simulam consoles retrô 8-bit com restrições criativas.',
    '#5C3A2E'
  ),
  ghCollection(
    'hacking-minecraft',
    'games-creative',
    'Hacking Minecraft',
    'Modding & Hacking Minecraft',
    'Mods, servers, and creative developer tools for the Minecraft ecosystem.',
    'Mods, servidores e ferramentas open source para o ecossistema Minecraft.',
    '#4E5B4C'
  ),
  ghCollection(
    'voxel-editors',
    'games-creative',
    'Voxel Editors',
    'Editores de Voxel 3D',
    'Standalone open source software to design and edit 3D voxel worlds.',
    'Softwares abertos para modelar e editar arquivos 3D em voxel.',
    '#36383C'
  ),
  ghCollection(
    'playdate-rust',
    'games-creative',
    'Playdate in Rust',
    'Jogos para Playdate em Rust',
    'Packages, tools, and examples for building Playdate games in Rust.',
    'Pacotes e ferramentas para desenvolver jogos de Playdate em Rust.',
    '#5C3A2E'
  ),
  ghCollection(
    'software-defined-radio',
    'games-creative',
    'Software Defined Radio',
    'Rádio Definido por Software (SDR)',
    'Open source software for wireless communications and radio signals.',
    'Projetos open source para comunicações sem fio e processamento de rádio.',
    '#252C38'
  ),
  ghCollection(
    'open-source-organizations',
    'learning',
    'Open source organizations',
    'Organizações Open Source',
    'A showcase of organizations publishing and supporting open source projects.',
    'Vitrine de organizações que mantêm ecossistemas open source.',
    '#1F2733'
  ),
  ghCollection(
    'social-impact',
    'learning',
    'Social Impact',
    'Impacto Social',
    'Improving our world through open source technology.',
    'Projetos open source criados para gerar impacto social positivo.',
    '#2F453B'
  ),
  ghCollection(
    'government',
    'learning',
    'Government apps',
    'Aplicações de Governo Aberto',
    'Civic sites, apps, and tools built by governments worldwide.',
    'Sites, apps e ferramentas cívicas construídas por governos ao redor do mundo.',
    '#314A68'
  ),
  ghCollection(
    'digital-preservation',
    'learning',
    'Digital Preservation',
    'Preservação Digital',
    'Open source tools and standards for long-term preservation of digital archives.',
    'Ferramentas abertas para preservação de longo prazo de acervos digitais.',
    '#36383C'
  ),
  ghCollection(
    'github-accelerator-2023',
    'learning',
    'GitHub Accelerator Cohort',
    'GitHub Accelerator',
    'Projects from GitHub Accelerator exploring sustainable open source.',
    'Projetos acelerados pelo programa GitHub Accelerator de open source sustentável.',
    '#46384E'
  ),
  ghCollection(
    'nextjs-blog-templates',
    'learning',
    'Next.js Blog Templates',
    'Templates de Blog em Next.js',
    'Open source pre-built blog templates with Next.js, MDX, and Tailwind CSS.',
    'Templates open source de blog com Next.js, MDX e Tailwind CSS.',
    '#252C38'
  ),
  ghCollection(
    'php-frameworks',
    'engineering',
    'PHP Frameworks',
    'Frameworks PHP',
    'Clean, battle-tested PHP frameworks for web applications.',
    'Frameworks PHP consolidados para aplicações web modernas.',
    '#46384E'
  ),
  ghCollection(
    'laravel-libraries',
    'engineering',
    'Laravel Libraries',
    'Bibliotecas Laravel',
    'Collection of useful open source libraries for Laravel applications.',
    'Curadoria de bibliotecas úteis para o ecossistema Laravel.',
    '#5E2C36'
  ),
  ghCollection(
    'ruby-frameworks',
    'engineering',
    'Ruby Frameworks',
    'Frameworks Ruby',
    'Frameworks supporting web applications, services, and APIs in Ruby.',
    'Frameworks Ruby para aplicações web, serviços e APIs.',
    '#5E2C36'
  ),
  ghCollection(
    'clipboard-managers',
    'engineering',
    'Clipboard Managers',
    'Gerenciadores de Área de Transferência',
    'Open source clipboard managers to speed up daily workflows.',
    'Gerenciadores de clipboard open source para produtividade diária.',
    '#36383C'
  ),
  ghCollection(
    'github-browser-extensions',
    'engineering',
    'GitHub Browser Extensions',
    'Extensões de Navegador para GitHub',
    'Browser extensions to personalize and supercharge your GitHub experience.',
    'Extensões para personalizar e turbinar sua experiência no GitHub.',
    '#252C38'
  ),
  // Made in World Highlights
  ghCollection(
    'made-in-africa',
    'made-in-world',
    'Made in Africa',
    'Made in Africa',
    'Open source projects built by developers across the African continent.',
    'Projetos open source construídos por desenvolvedores em toda a África.',
    '#5C3A2E'
  ),
  ghCollection(
    'made-in-india',
    'made-in-world',
    'Made in India',
    'Made in India',
    'Open source projects built in or receiving significant contributions from India.',
    'Projetos open source criados ou mantidos com forte contribuição da Índia.',
    '#314A68'
  ),
  ghCollection(
    'made-in-argentina',
    'made-in-world',
    'Made in Argentina',
    'Made in Argentina',
    'Open source projects built in or receiving significant contributions from Argentina.',
    'Projetos open source criados ou mantidos na Argentina.',
    '#314A68'
  ),
  ghCollection(
    'made-in-colombia',
    'made-in-world',
    'Made in Colombia',
    'Made in Colombia',
    'Open source projects built in or receiving significant contributions from Colombia.',
    'Projetos open source criados ou mantidos na Colômbia.',
    '#4E5B4C'
  ),
  ghCollection(
    'made-in-france',
    'made-in-world',
    'Made in France',
    'Made in France',
    'Open source projects built in or receiving significant contributions from France.',
    'Projetos open source criados ou mantidos na França.',
    '#252C38'
  ),
  ghCollection(
    'made-in-italy',
    'made-in-world',
    'Made in Italy',
    'Made in Italy',
    'Open source projects built in or receiving significant contributions from Italy.',
    'Projetos open source criados ou mantidos na Itália.',
    '#4E5B4C'
  ),
  ghCollection(
    'made-in-spain',
    'made-in-world',
    'Made in Spain',
    'Made in Spain',
    'Open source projects built in or receiving significant contributions from Spain.',
    'Projetos open source criados ou mantidos na Espanha.',
    '#5E2C36'
  ),
  ghCollection(
    'made-in-poland',
    'made-in-world',
    'Made in Poland',
    'Made in Poland',
    'Open source projects built in or receiving significant contributions from Poland.',
    'Projetos open source criados ou mantidos na Polônia.',
    '#5E2C36'
  ),
  ghCollection(
    'made-in-ukraine',
    'made-in-world',
    'Made in Ukraine',
    'Made in Ukraine',
    'Open source projects built in or receiving significant contributions from Ukraine.',
    'Projetos open source criados ou mantidos na Ucrânia.',
    '#314A68'
  ),
  ghCollection(
    'made-in-korea',
    'made-in-world',
    'Made in Korea',
    'Made in Korea',
    'Open source projects built in or receiving significant contributions from Korea.',
    'Projetos open source criados ou mantidos na Coreia do Sul.',
    '#252C38'
  ),
  ghCollection(
    'made-in-singapore',
    'made-in-world',
    'Made in Singapore',
    'Made in Singapore',
    'Open source projects built in or receiving significant contributions from Singapore.',
    'Projetos open source criados ou mantidos em Singapura.',
    '#5E2C36'
  ),
  ghCollection(
    'made-in-switzerland',
    'made-in-world',
    'Made in Switzerland',
    'Made in Switzerland',
    'Open source projects built in or receiving significant contributions from Switzerland.',
    'Projetos open source criados ou mantidos na Suíça.',
    '#5E2C36'
  ),
];

export const ALL_CURATED_COLLECTIONS: CollectionCatalogItem[] = [
  ...CAREER_TRACK_COLLECTIONS,
  ...GITHUB_OFFICIAL_COLLECTIONS,
];

export const LEGACY_COLLECTION_ALIASES: Record<string, string> = {
  'system-design-infra': 'devops-cloud-native',
  'ai-agentic-engineering': 'ai-systems-infra',
  'made-in-brazil-github': 'made-in-brazil',
};
