import { bilingual } from '../../src/lib/i18n';
import type {
  BookContributor,
  MyFootprintData,
  StoryBook,
  StoryChapter,
  StoryPage,
} from '../../src/types/storybook';

const bi = bilingual;

function buildReactRfcsDemo(): StoryBook {
  const contributors: BookContributor[] = [
    {
      login: 'react-core-maintainers',
      profileUrl: 'https://github.com/reactjs/rfcs/graphs/contributors',
      roleLabel: bi('RFC Maintainers & Reviewers', 'Mantenedores & Revisores de RFCs'),
      isIllustrative: true,
    },
    {
      login: 'ecosystem-authors',
      profileUrl: 'https://github.com/reactjs/rfcs/pulls',
      roleLabel: bi('Community RFC Authors', 'Autores de RFCs da Comunidade'),
      isIllustrative: true,
    },
  ];

  const devChapters: StoryChapter[] = [
    {
      id: 'ch-01-ideas',
      number: '01',
      title: bi('The Ideas That Changed React', 'As Ideias que Transformaram o React'),
      introduction: bi(
        'How RFC proposals introduced formal design review for major architecture shifts.',
        'Como as propostas RFC introduziram revisão formal de design para grandes mudanças arquiteturais.'
      ),
      period: '2018–2021',
      category: 'origin',
      evidenceCount: 2,
    },
    {
      id: 'ch-02-debates',
      number: '02',
      title: bi('The Great API Debates', 'Os Grandes Debates de API'),
      introduction: bi(
        'Evaluating ergonomics, mental models, and long-term compatibility in public.',
        'Avaliando ergonomia, modelos mentais e compatibilidade de longo prazo em público.'
      ),
      period: '2018–2023',
      category: 'decisions',
      evidenceCount: 2,
    },
    {
      id: 'ch-03-unshipped',
      number: '03',
      title: bi('The Proposals That Never Shipped', 'As Propostas que Nunca Foram Lançadas'),
      introduction: bi(
        'Why rejected or superseded RFCs remain essential institutional memory.',
        'Por que RFCs rejeitadas ou substituídas seguem sendo memória institucional essencial.'
      ),
      period: '2019–2024',
      category: 'unshipped',
      evidenceCount: 1,
    },
    {
      id: 'ch-04-people',
      number: '04',
      title: bi('The People Behind the Decisions', 'As Pessoas por Trás das Decisões'),
      introduction: bi(
        'Collaborative stewardship across maintainers, library authors, and community members.',
        'Curadoria colaborativa entre mantenedores, autores de bibliotecas e membros da comunidade.'
      ),
      period: '2018–2026',
      category: 'people',
      evidenceCount: 1,
    },
  ];

  const devPages: StoryPage[] = [
    {
      id: 'react-dev-1',
      pageNumber: 1,
      layout: 'opening',
      eyebrow: bi(
        'reactjs/rfcs · Illustrative Prototype Edition',
        'reactjs/rfcs · Edição Ilustrativa'
      ),
      headline: bi('The Evolution of React', 'A Evolução do React'),
      lead: bi('Every major change begins with an idea.', 'Toda grande mudança começa com uma ideia.'),
      body: [
        bi(
          'The reactjs/rfcs repository serves as the public design forum where substantial changes to React are proposed, scrutinized, refined, or declined before entering the core codebase.',
          'O repositório reactjs/rfcs funciona como o fórum público de design onde mudanças substanciais no React são propostas, analisadas, refinadas ou recusadas antes de entrarem no núcleo do projeto.'
        ),
        bi(
          'Illustrative Demo Notice: Use "Analyze Live from GitHub" to replace this curated prototype preview with real-time evidence from the GitHub REST API.',
          'Aviso de Demo Ilustrativa: Clique em "Atualizar do GitHub" na capa para substituir esta prévia curada por evidências em tempo real da API do GitHub.'
        ),
      ],
      evidence: [
        {
          id: 'ev-react-repo',
          kind: 'repository',
          label: 'reactjs/rfcs',
          url: 'https://github.com/reactjs/rfcs',
          classification: 'verified_fact',
        },
      ],
      classification: 'illustrative_demo',
    },
    {
      id: 'react-dev-2',
      pageNumber: 2,
      layout: 'table-of-contents',
      eyebrow: bi(
        'Developer Perspective · Illustrative Structure',
        'Perspectiva Developer · Estrutura Ilustrativa'
      ),
      headline: bi('Table of Contents', 'Sumário'),
      lead: bi(
        'Four editorial chapters tracing architecture, API debates, unshipped ideas, and stewardship.',
        'Quatro capítulos editoriais percorrendo arquitetura, debates de API, ideias descartadas e curadoria.'
      ),
      tocEntries: [
        { chapterId: 'ch-01-ideas', chapterNumber: '01', title: devChapters[0].title, period: '2018–2021', startPageNumber: 3, category: 'origin' },
        { chapterId: 'ch-02-debates', chapterNumber: '02', title: devChapters[1].title, period: '2018–2023', startPageNumber: 5, category: 'decisions' },
        { chapterId: 'ch-03-unshipped', chapterNumber: '03', title: devChapters[2].title, period: '2019–2024', startPageNumber: 7, category: 'unshipped' },
        { chapterId: 'ch-04-people', chapterNumber: '04', title: devChapters[3].title, period: '2018–2026', startPageNumber: 9, category: 'people' },
      ],
      evidence: [],
      classification: 'illustrative_demo',
    },
    {
      id: 'react-dev-3',
      pageNumber: 3,
      layout: 'chapter-opening',
      chapterId: 'ch-01-ideas',
      chapterNumber: '01',
      eyebrow: bi('Chapter 01 · 2018–2021', 'Capítulo 01 · 2018–2021'),
      headline: bi('The Ideas That Changed React', 'As Ideias que Transformaram o React'),
      lead: bi(
        'Before code lands in facebook/react, design trade-offs are tested in prose.',
        'Antes que o código chegue em facebook/react, os trade-offs de design são testados em texto.'
      ),
      evidence: [
        {
          id: 'ev-react-pulls',
          kind: 'pull_request',
          label: 'reactjs/rfcs Pull Requests',
          url: 'https://github.com/reactjs/rfcs/pulls',
          classification: 'verified_fact',
        },
      ],
      classification: 'illustrative_demo',
    },
    {
      id: 'react-dev-4',
      pageNumber: 4,
      layout: 'timeline',
      chapterId: 'ch-01-ideas',
      chapterNumber: '01',
      eyebrow: bi('Illustrative Architecture Arc', 'Arco Arquitetural Ilustrativo'),
      headline: bi('From Proposal Process to Modern React', 'Do Processo de Propostas ao React Moderno'),
      timelineEvents: [
        {
          date: '2018',
          title: bi('Formal RFC Process Introduced', 'Introdução do Processo Formal de RFC'),
          detail: bi(
            'Established a structured Markdown proposal lifecycle for substantial API changes.',
            'Estabeleceu um ciclo de vida estruturado em Markdown para mudanças substanciais de API.'
          ),
          classification: 'illustrative_demo',
        },
        {
          date: '2018–2019',
          title: bi('React Hooks RFC Discussions', 'Discussões da RFC de React Hooks'),
          detail: bi(
            'Explored composing stateful logic without class hierarchies or wrapper hell.',
            'Explorou a composição de lógica com estado sem hierarquias de classes ou aninhamento excessivo.'
          ),
          classification: 'illustrative_demo',
        },
        {
          date: '2020–2023',
          title: bi('Server Components & Actions Era', 'Era de Server Components & Actions'),
          detail: bi(
            'Reframed the boundary between server data loading and client interactivity.',
            'Redefiniu a fronteira entre carregamento de dados no servidor e interatividade no cliente.'
          ),
          classification: 'illustrative_demo',
        },
      ],
      evidence: [
        {
          id: 'ev-react-text',
          kind: 'repository',
          label: 'reactjs/rfcs/text',
          url: 'https://github.com/reactjs/rfcs/tree/main/text',
          classification: 'verified_fact',
        },
      ],
      classification: 'illustrative_demo',
    },
    {
      id: 'react-dev-5',
      pageNumber: 5,
      layout: 'decision',
      chapterId: 'ch-02-debates',
      chapterNumber: '02',
      eyebrow: bi('Chapter 02 · API Design Decision', 'Capítulo 02 · Decisão de Design de API'),
      headline: bi(
        'Balancing Expressiveness With Predictable Semantics',
        'Equilibrando Expressividade com Semântica Previsível'
      ),
      decision: {
        question: bi(
          'How should React evolve stateful primitives without fragmenting the ecosystem?',
          'Como o React deve evoluir primitivas de estado sem fragmentar o ecossistema?'
        ),
        context: bi(
          'Proposals must account for millions of existing components, library authors, and concurrent rendering invariants.',
          'As propostas precisam considerar milhões de componentes existentes, autores de bibliotecas e invariantes de renderização concorrente.'
        ),
        alternatives: [
          bi(
            'Keep extending class lifecycle methods incrementally.',
            'Continuar estendendo incrementalmente os métodos de ciclo de vida em classes.'
          ),
          bi(
            'Introduce composable function primitives validated through public RFC review.',
            'Introduzir primitivas funcionais componíveis validadas por revisão pública de RFC.'
          ),
        ],
        outcome: bi(
          'Public RFC threads allowed edge cases in TypeScript, testing, and library ergonomics to surface before stabilization.',
          'Threads públicas de RFC permitiram que casos de borda em TypeScript, testes e ergonomia de bibliotecas surgissem antes da estabilização.'
        ),
        classification: 'illustrative_demo',
      },
      evidence: [
        {
          id: 'ev-react-issues',
          kind: 'issue',
          label: 'reactjs/rfcs Discussions & PRs',
          url: 'https://github.com/reactjs/rfcs/pulls?q=is%3Apr',
          classification: 'verified_fact',
        },
      ],
      classification: 'illustrative_demo',
    },
    {
      id: 'react-dev-6',
      pageNumber: 6,
      layout: 'technical',
      chapterId: 'ch-02-debates',
      chapterNumber: '02',
      eyebrow: bi('RFC Lifecycle Architecture', 'Arquitetura do Ciclo de Vida de RFC'),
      headline: bi(
        'How a Proposal Moves From Draft to Accepted',
        'Como uma Proposta Avança de Rascunho até Aceita'
      ),
      body: [
        bi(
          'Each RFC captures motivation, detailed design, drawbacks, alternatives, and adoption strategy in a versioned document.',
          'Cada RFC registra motivação, design detalhado, desvantagens, alternativas e estratégia de adoção em um documento versionado.'
        ),
      ],
      codeSnippet: {
        caption: bi(
          'Standard RFC document lifecycle (illustrative summary)',
          'Ciclo de vida padrão de uma RFC (resumo ilustrativo)'
        ),
        language: 'text',
        code: 'Draft PR  -->  Public Review  -->  Final Comment Period  -->  Merged (text/)  -->  Implementation',
      },
      evidence: [
        {
          id: 'ev-react-readme',
          kind: 'repository',
          label: 'reactjs/rfcs README',
          url: 'https://github.com/reactjs/rfcs#readme',
          classification: 'verified_fact',
        },
      ],
      classification: 'illustrative_demo',
    },
    {
      id: 'react-dev-7',
      pageNumber: 7,
      layout: 'evolution',
      chapterId: 'ch-03-unshipped',
      chapterNumber: '03',
      eyebrow: bi(
        'Chapter 03 · Proposals That Never Shipped',
        'Capítulo 03 · Propostas que Nunca Foram Lançadas'
      ),
      headline: bi('Why Closed Proposals Still Matter', 'Por que Propostas Fechadas Ainda Importam'),
      evolution: {
        beforeLabel: bi('Initial Proposal Hypothesis', 'Hipótese Inicial da Proposta'),
        beforeText: bi(
          'An early API idea addresses a real developer pain point but introduces hidden complexity or edge-case ambiguity.',
          'Uma ideia inicial de API resolve uma dor real de desenvolvimento, mas introduz complexidade oculta ou ambiguidade em casos de borda.'
        ),
        afterLabel: bi('Superseded or Declined Outcome', 'Desfecho Substituído ou Recusado'),
        afterText: bi(
          'Closing an RFC preserves the reasoning so future contributors do not rediscover the same dead ends.',
          'Fechar uma RFC preserva o raciocínio para que futuros contribuidores não redescubram os mesmos becos sem saída.'
        ),
        whyItChanged: bi(
          'Illustrative editorial synthesis — analyze live from GitHub to inspect exact closed unmerged PR numbers.',
          'Síntese editorial ilustrativa — atualize ao vivo do GitHub para inspecionar os números exatos de PRs fechados sem merge.'
        ),
      },
      evidence: [
        {
          id: 'ev-react-closed',
          kind: 'pull_request',
          label: 'Closed RFC Pull Requests',
          url: 'https://github.com/reactjs/rfcs/pulls?q=is%3Apr+is%3Aclosed',
          classification: 'verified_fact',
        },
      ],
      classification: 'illustrative_demo',
    },
    {
      id: 'react-dev-8',
      pageNumber: 8,
      layout: 'people',
      chapterId: 'ch-04-people',
      chapterNumber: '04',
      eyebrow: bi('Chapter 04 · Collective Stewardship', 'Capítulo 04 · Curadoria Coletiva'),
      headline: bi('The People Behind the Decisions', 'As Pessoas por Trás das Decisões'),
      lead: bi(
        'Software ecosystems are shaped by thousands of careful reviews, questions, and counter-examples.',
        'Ecossistemas de software são moldados por milhares de revisões cuidadosas, perguntas e contraexemplos.'
      ),
      contributors,
      evidence: [
        {
          id: 'ev-react-contrib',
          kind: 'contributor',
          label: 'reactjs/rfcs Contributors',
          url: 'https://github.com/reactjs/rfcs/graphs/contributors',
          classification: 'verified_fact',
        },
      ],
      classification: 'illustrative_demo',
    },
    {
      id: 'react-dev-9',
      pageNumber: 9,
      layout: 'closing',
      eyebrow: bi('Closing Reflection', 'Reflexão Final'),
      headline: bi('An Ecosystem That Keeps Evolving', 'Um Ecossistema em Evolução Constante'),
      lead: bi(
        'Collaborative decision-making leaves behind more than code — it leaves behind shared judgment.',
        'Decisões colaborativas deixam mais do que código — deixam critério técnico compartilhado.'
      ),
      body: [
        bi(
          'Trigger "Analyze Live from GitHub" at any time to fetch current pull requests, issues, commits, and contributors directly from reactjs/rfcs.',
          'Acione "Atualizar do GitHub" a qualquer momento para buscar pull requests, issues, commits e contribuidores reais diretamente de reactjs/rfcs.'
        ),
      ],
      evidence: [
        {
          id: 'ev-react-home',
          kind: 'repository',
          label: 'Explore reactjs/rfcs on GitHub',
          url: 'https://github.com/reactjs/rfcs',
          classification: 'verified_fact',
        },
      ],
      classification: 'illustrative_demo',
    },
  ];

  const productPages: StoryPage[] = devPages.map((page, idx) => {
    if (idx === 0) {
      return {
        ...page,
        id: 'react-prod-1',
        eyebrow: bi(
          'Product & Ecosystem Perspective · Illustrative Edition',
          'Perspectiva Produto & Ecossistema · Edição Ilustrativa'
        ),
        body: [
          bi(
            'Seen through a product lens, reactjs/rfcs is a record of how a widely adopted platform negotiates backward compatibility, developer ergonomics, and long-term ecosystem trust.',
            'Visto pela lente de produto, reactjs/rfcs registra como uma plataforma amplamente adotada negocia retrocompatibilidade, ergonomia e confiança de longo prazo.'
          ),
          bi(
            'Every RFC balances user-facing capabilities against migration cost for thousands of product teams.',
            'Cada RFC equilibra novas capacidades contra o custo de migração para milhares de times de produto.'
          ),
        ],
      };
    }
    if (page.layout === 'decision') {
      return {
        ...page,
        id: 'react-prod-5',
        eyebrow: bi('Product Trade-Off · Ecosystem Trust', 'Trade-Off de Produto · Confiança do Ecossistema'),
        headline: bi(
          'Minimizing Migration Pain While Unlocking New Capabilities',
          'Minimizando a Dor de Migração ao Desbloquear Novas Capacidades'
        ),
        decision: {
          question: bi(
            'How do you ship transformative capabilities without breaking existing product teams?',
            'Como entregar capacidades transformadoras sem quebrar os times de produto existentes?'
          ),
          context: bi(
            'Adoption depends on incremental migration paths and transparent communication with the broader community.',
            'A adoção depende de caminhos de migração incrementais e comunicação transparente com a comunidade.'
          ),
          alternatives: [
            bi(
              'Ship breaking changes rapidly and require full rewrites.',
              'Lançar mudanças incompatíveis rapidamente exigindo reescritas completas.'
            ),
            bi(
              'Co-design incremental adoption strategies publicly via RFCs.',
              'Co-projetar estratégias de adoção incremental publicamente via RFCs.'
            ),
          ],
          outcome: bi(
            'Incremental adoption became a defining product principle across React releases.',
            'A adoção incremental tornou-se um princípio definidor de produto ao longo das releases do React.'
          ),
          classification: 'illustrative_demo',
        },
      };
    }
    return { ...page, id: `react-prod-${idx + 1}` };
  });

  const footprint: MyFootprintData = {
    username: 'demo-contributor',
    relationshipSummary: bi(
      'Illustrative Footprint Preview — showing how your personal pull requests, reviews, and discussions fit inside a collective project book once GitHub OAuth is connected.',
      'Prévia Ilustrativa de Pegada — mostra como seus pull requests, revisões e discussões pessoais se encaixam no livro coletivo do projeto após conectar o GitHub OAuth.'
    ),
    period: '2021–2024',
    isIllustrative: true,
    items: [
      {
        id: 'fp-react-1',
        date: '2022-04-12',
        type: 'discussion',
        title: 'Feedback on incremental adoption ergonomics (Illustrative)',
        description: bi(
          'Shared edge-case observations from migrating a production component library.',
          'Compartilhou observações de casos de borda ao migrar uma biblioteca de componentes em produção.'
        ),
        milestoneConnection: bi(
          'Connected to Chapter 02 — The Great API Debates (illustrative example).',
          'Conectado ao Capítulo 02 — Os Grandes Debates de API (exemplo ilustrativo).'
        ),
        collaborators: ['react-core-maintainers', 'ecosystem-authors'],
        evidenceUrl: 'https://github.com/reactjs/rfcs/pulls',
        evidenceLabel: 'reactjs/rfcs/pulls',
        classification: 'illustrative_demo',
      },
      {
        id: 'fp-react-2',
        date: '2023-09-18',
        type: 'documentation',
        title: 'Clarified migration notes in RFC text (Illustrative)',
        description: bi(
          'Improved readability of adoption trade-offs for teams onboarding to new APIs.',
          'Melhorou a clareza dos trade-offs de adoção para times migrando para novas APIs.'
        ),
        collaborators: ['ecosystem-authors'],
        evidenceUrl: 'https://github.com/reactjs/rfcs/tree/main/text',
        evidenceLabel: 'reactjs/rfcs/text',
        classification: 'illustrative_demo',
      },
    ],
  };

  return {
    id: 'reactjs-rfcs',
    owner: 'reactjs',
    repo: 'rfcs',
    repoUrl: 'https://github.com/reactjs/rfcs',
    title: bi('The Evolution of React', 'A Evolução do React'),
    subtitle: bi(
      'The ideas, debates and decisions that shaped the React ecosystem.',
      'As ideias, debates e decisões que moldaram o ecossistema React.'
    ),
    description: bi(
      'A curated editorial book exploring how public RFC proposals, debates, and trade-offs shaped React.',
      'Um livro editorial curado explorando como propostas RFC públicas, debates e trade-offs moldaram o React.'
    ),
    period: '2018–2026',
    createdAt: '2018-01-19T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    primaryLanguage: 'Markdown',
    languages: ['Markdown'],
    topics: ['react', 'rfc', 'architecture', 'design-process'],
    contributorsCount: 180,
    sourceLanguage: 'en',
    bookLanguage: 'en',
    availableReadingLanguages: ['en', 'pt-BR'],
    provenance: 'illustrative_demo',
    provenanceNote: bi(
      'Curated Illustrative Demo — click "Analyze Live from GitHub" to fetch real-time repository evidence.',
      'Demo Ilustrativa Curada — clique em "Atualizar do GitHub" para buscar evidências em tempo real.'
    ),
    limitations: [
      bi(
        'Currently displaying curated illustrative prototype content until live GitHub analysis is triggered.',
        'Exibindo conteúdo ilustrativo curado até que a análise ao vivo do GitHub seja acionada.'
      ),
    ],
    evidenceSummary: {
      commitsAnalyzed: 0,
      pullRequestsAnalyzed: 0,
      issuesAnalyzed: 0,
      releasesAnalyzed: 0,
      contributorsObserved: 2,
    },
    visual: {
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
    contributors,
    userRelationship: bi('Illustrative Demo · Community Reviewer', 'Demo Ilustrativa · Revisor da Comunidade'),
    userContributionsLabel: 'Illustrative preview',
    editions: {
      developer: {
        perspective: 'developer',
        subtitle: bi(
          'Architecture, RFC semantics, and API design trade-offs',
          'Arquitetura, semântica de RFCs e trade-offs de design de API'
        ),
        editorialNote: bi(
          'Illustrative Developer edition of reactjs/rfcs.',
          'Edição Developer ilustrativa de reactjs/rfcs.'
        ),
        chapters: devChapters,
        pages: devPages,
      },
      product: {
        perspective: 'product',
        subtitle: bi(
          'Ecosystem adoption, developer experience, and product direction',
          'Adoção do ecossistema, experiência de desenvolvimento e direção de produto'
        ),
        editorialNote: bi(
          'Illustrative Product & Business edition of reactjs/rfcs.',
          'Edição Produto & Negócios ilustrativa de reactjs/rfcs.'
        ),
        chapters: devChapters,
        pages: productPages,
      },
    },
    footprint,
  };
}

function buildVsCodeDemo(): StoryBook {
  const chapters: StoryChapter[] = [
    {
      id: 'vs-01',
      number: '01',
      title: bi('Designing an Extensible Workbench', 'Projetando um Workbench Extensível'),
      introduction: bi(
        'How modular extension hosts and language protocols enabled an ecosystem.',
        'Como hosts de extensões modulares e protocolos de linguagem viabilizaram um ecossistema.'
      ),
      period: '2015–2026',
      category: 'origin',
      evidenceCount: 1,
    },
    {
      id: 'vs-02',
      number: '02',
      title: bi('Performance at Editor Scale', 'Performance em Escala de Editor'),
      introduction: bi(
        'Continuous engineering investment in startup speed, rendering, and reliability.',
        'Investimento contínuo de engenharia em tempo de inicialização, renderização e confiabilidade.'
      ),
      period: '2017–2026',
      category: 'decisions',
      evidenceCount: 1,
    },
  ];

  const devPages: StoryPage[] = [
    {
      id: 'vs-dev-1',
      pageNumber: 1,
      layout: 'opening',
      eyebrow: bi(
        'microsoft/vscode · Illustrative Prototype Edition',
        'microsoft/vscode · Edição Ilustrativa'
      ),
      headline: bi('Inside the Editor', 'Por Dentro do Editor'),
      lead: bi(
        'Architecture, extensibility and craft behind Visual Studio Code.',
        'Arquitetura, extensibilidade e rigor de engenharia por trás do Visual Studio Code.'
      ),
      body: [
        bi(
          'Visual Studio Code demonstrates how a disciplined TypeScript core and an open extension model can scale to millions of developers.',
          'O Visual Studio Code demonstra como um núcleo disciplinado em TypeScript e um modelo aberto de extensões escalam para milhões de desenvolvedores.'
        ),
        bi(
          'Illustrative Demo Notice: Click "Analyze Live from GitHub" to generate a live edition directly from microsoft/vscode.',
          'Aviso de Demo Ilustrativa: Clique em "Atualizar do GitHub" para gerar uma edição ao vivo diretamente de microsoft/vscode.'
        ),
      ],
      evidence: [
        {
          id: 'ev-vs-repo',
          kind: 'repository',
          label: 'microsoft/vscode',
          url: 'https://github.com/microsoft/vscode',
          classification: 'verified_fact',
        },
      ],
      classification: 'illustrative_demo',
    },
    {
      id: 'vs-dev-2',
      pageNumber: 2,
      layout: 'table-of-contents',
      eyebrow: bi('Illustrative Structure', 'Estrutura Ilustrativa'),
      headline: bi('Table of Contents', 'Sumário'),
      tocEntries: [
        { chapterId: 'vs-01', chapterNumber: '01', title: chapters[0].title, period: '2015–2026', startPageNumber: 3, category: 'origin' },
        { chapterId: 'vs-02', chapterNumber: '02', title: chapters[1].title, period: '2017–2026', startPageNumber: 4, category: 'decisions' },
      ],
      evidence: [],
      classification: 'illustrative_demo',
    },
    {
      id: 'vs-dev-3',
      pageNumber: 3,
      layout: 'technical',
      chapterId: 'vs-01',
      chapterNumber: '01',
      eyebrow: bi('Chapter 01 · Architecture', 'Capítulo 01 · Arquitetura'),
      headline: bi(
        'Isolating Extensions From the Core Editor',
        'Isolando Extensões do Núcleo do Editor'
      ),
      body: [
        bi(
          'Running extensions out-of-process protects editor responsiveness while exposing a clean, versioned API surface.',
          'Executar extensões em processo isolado protege a fluidez do editor enquanto expõe uma superfície de API limpa e versionada.'
        ),
      ],
      codeSnippet: {
        caption: bi(
          'Conceptual workbench separation (illustrative)',
          'Separação conceitual do workbench (ilustrativo)'
        ),
        language: 'text',
        code: 'Workbench UI  <-- IPC -->  Extension Host  <-- LSP -->  Language Servers',
      },
      evidence: [
        {
          id: 'ev-vs-releases',
          kind: 'release',
          label: 'VS Code Releases',
          url: 'https://github.com/microsoft/vscode/releases',
          classification: 'verified_fact',
        },
      ],
      classification: 'illustrative_demo',
    },
    {
      id: 'vs-dev-4',
      pageNumber: 4,
      layout: 'closing',
      eyebrow: bi('Closing Reflection', 'Reflexão Final'),
      headline: bi('Crafted for Everyday Engineering', 'Feito para a Engenharia do Dia a Dia'),
      lead: bi(
        'Analyze live from GitHub to inspect recent commits, issues, releases, and contributors from microsoft/vscode.',
        'Atualize ao vivo do GitHub para inspecionar commits recentes, issues, releases e contribuidores de microsoft/vscode.'
      ),
      evidence: [
        {
          id: 'ev-vs-gh',
          kind: 'repository',
          label: 'microsoft/vscode on GitHub',
          url: 'https://github.com/microsoft/vscode',
          classification: 'verified_fact',
        },
      ],
      classification: 'illustrative_demo',
    },
  ];

  const productPages: StoryPage[] = devPages.map((p, idx) =>
    idx === 2
      ? {
          ...p,
          id: 'vs-prod-3',
          layout: 'narrative',
          eyebrow: bi('Product Strategy · Ecosystem Flywheel', 'Estratégia de Produto · Volante do Ecossistema'),
          headline: bi(
            'Turning an Editor Into a Developer Platform',
            'Transformando um Editor em uma Plataforma de Desenvolvimento'
          ),
          body: [
            bi(
              'By decoupling language intelligence via open protocols and an extension marketplace, VS Code grew with every new language and framework community.',
              'Ao desacoplar a inteligência de linguagens via protocolos abertos e um marketplace de extensões, o VS Code cresceu junto com cada nova comunidade.'
            ),
          ],
          codeSnippet: undefined,
        }
      : { ...p, id: `vs-prod-${idx + 1}` }
  );

  return {
    id: 'microsoft-vscode',
    owner: 'microsoft',
    repo: 'vscode',
    repoUrl: 'https://github.com/microsoft/vscode',
    title: bi('Inside the Editor', 'Por Dentro do Editor'),
    subtitle: bi(
      'Architecture, extensibility and craft behind Visual Studio Code.',
      'Arquitetura, extensibilidade e rigor de engenharia por trás do Visual Studio Code.'
    ),
    description: bi(
      'A structured engineering storybook exploring the workbench architecture and ecosystem of VS Code.',
      'Um livro estruturado de engenharia explorando a arquitetura do workbench e o ecossistema do VS Code.'
    ),
    period: '2015–2026',
    createdAt: '2015-09-03T00:00:00Z',
    updatedAt: '2026-12-10T00:00:00Z',
    primaryLanguage: 'TypeScript',
    languages: ['TypeScript', 'CSS', 'JavaScript'],
    topics: ['editor', 'typescript', 'electron', 'developer-tools'],
    contributorsCount: 2000,
    sourceLanguage: 'en',
    bookLanguage: 'en',
    availableReadingLanguages: ['en', 'pt-BR'],
    provenance: 'illustrative_demo',
    provenanceNote: bi(
      'Curated Illustrative Demo — click "Analyze Live from GitHub" to fetch live repository evidence.',
      'Demo Ilustrativa Curada — clique em "Atualizar do GitHub" para buscar evidências ao vivo.'
    ),
    limitations: [
      bi(
        'Currently displaying curated illustrative prototype content until live GitHub analysis is triggered.',
        'Exibindo conteúdo ilustrativo curado até que a análise ao vivo do GitHub seja acionada.'
      ),
    ],
    evidenceSummary: {
      commitsAnalyzed: 0,
      pullRequestsAnalyzed: 0,
      issuesAnalyzed: 0,
      releasesAnalyzed: 0,
      contributorsObserved: 0,
    },
    visual: {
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
    contributors: [
      {
        login: 'vscode-team',
        profileUrl: 'https://github.com/microsoft/vscode/graphs/contributors',
        roleLabel: bi('Core Maintainers & Community', 'Mantenedores Principais & Comunidade'),
        isIllustrative: true,
      },
    ],
    userRelationship: bi('Illustrative Demo · Extension Author', 'Demo Ilustrativa · Autor de Extensões'),
    userContributionsLabel: 'Illustrative preview',
    editions: {
      developer: {
        perspective: 'developer',
        subtitle: bi(
          'Workbench architecture, IPC boundaries, and editor performance',
          'Arquitetura do workbench, fronteiras IPC e performance do editor'
        ),
        editorialNote: bi(
          'Illustrative Developer edition of microsoft/vscode.',
          'Edição Developer ilustrativa de microsoft/vscode.'
        ),
        chapters,
        pages: devPages,
      },
      product: {
        perspective: 'product',
        subtitle: bi(
          'Platform extensibility, user workflows, and monthly release cadence',
          'Extensibilidade da plataforma, fluxos de uso e cadência mensal de releases'
        ),
        editorialNote: bi(
          'Illustrative Product & Business edition of microsoft/vscode.',
          'Edição Produto & Negócios ilustrativa de microsoft/vscode.'
        ),
        chapters,
        pages: productPages,
      },
    },
    footprint: {
      username: 'demo-contributor',
      relationshipSummary: bi(
        'Illustrative Footprint Preview — connect GitHub OAuth in a future release to inspect your real VS Code issues and PRs.',
        'Prévia Ilustrativa de Pegada — conecte o GitHub OAuth para inspecionar suas issues e PRs reais no VS Code.'
      ),
      period: '2020–2025',
      isIllustrative: true,
      items: [
        {
          id: 'fp-vs-1',
          date: '2023-03-04',
          type: 'issue',
          title: 'Reported keyboard accessibility edge case in panel focus (Illustrative)',
          description: bi(
            'Documented reproduction steps for keyboard navigation in split editors.',
            'Documentou passos de reprodução para navegação por teclado em editores divididos.'
          ),
          evidenceUrl: 'https://github.com/microsoft/vscode/issues',
          evidenceLabel: 'microsoft/vscode/issues',
          classification: 'illustrative_demo',
        },
      ],
    },
  };
}

function buildAudacityDemo(): StoryBook {
  const chapters: StoryChapter[] = [
    {
      id: 'aud-01',
      number: '01',
      title: bi('Open Audio for Everyone', 'Áudio Aberto para Todos'),
      introduction: bi(
        'How an open-source audio editor became a creative staple across generations.',
        'Como um editor de áudio open-source se tornou referência criativa através de gerações.'
      ),
      period: '2000–2026',
      category: 'origin',
      evidenceCount: 1,
    },
    {
      id: 'aud-02',
      number: '02',
      title: bi('Modernizing a Beloved Creative Tool', 'Modernizando uma Ferramenta Criativa Clássica'),
      introduction: bi(
        'Balancing decades of muscle memory with modern non-destructive editing workflows.',
        'Equilibrando décadas de memória muscular com fluxos modernos de edição não destrutiva.'
      ),
      period: '2021–2026',
      category: 'evolution',
      evidenceCount: 1,
    },
  ];

  const devPages: StoryPage[] = [
    {
      id: 'aud-dev-1',
      pageNumber: 1,
      layout: 'opening',
      eyebrow: bi(
        'audacity/audacity · Illustrative Prototype Edition',
        'audacity/audacity · Edição Ilustrativa'
      ),
      headline: bi('Sound, Open Source & Community', 'Som, Código Aberto & Comunidade'),
      lead: bi(
        'Two decades of audio engineering, open collaboration and creative tools.',
        'Duas décadas de engenharia de áudio, colaboração aberta e ferramentas criativas.'
      ),
      body: [
        bi(
          'Audacity represents a very different kind of repository story: long-lived C++ desktop audio engineering shaped closely by musicians, podcasters, educators, and open-source contributors.',
          'O Audacity representa um tipo diferente de história de repositório: engenharia de áudio desktop em C++ de longa duração moldada por músicos, podcasters, educadores e contribuidores open-source.'
        ),
        bi(
          'Illustrative Demo Notice: Click "Analyze Live from GitHub" to generate a live edition directly from audacity/audacity.',
          'Aviso de Demo Ilustrativa: Clique em "Atualizar do GitHub" para gerar uma edição ao vivo diretamente de audacity/audacity.'
        ),
      ],
      evidence: [
        {
          id: 'ev-aud-repo',
          kind: 'repository',
          label: 'audacity/audacity',
          url: 'https://github.com/audacity/audacity',
          classification: 'verified_fact',
        },
      ],
      classification: 'illustrative_demo',
    },
    {
      id: 'aud-dev-2',
      pageNumber: 2,
      layout: 'table-of-contents',
      eyebrow: bi('Illustrative Structure', 'Estrutura Ilustrativa'),
      headline: bi('Table of Contents', 'Sumário'),
      tocEntries: [
        { chapterId: 'aud-01', chapterNumber: '01', title: chapters[0].title, period: '2000–2026', startPageNumber: 3, category: 'origin' },
        { chapterId: 'aud-02', chapterNumber: '02', title: chapters[1].title, period: '2021–2026', startPageNumber: 4, category: 'evolution' },
      ],
      evidence: [],
      classification: 'illustrative_demo',
    },
    {
      id: 'aud-dev-3',
      pageNumber: 3,
      layout: 'evolution',
      chapterId: 'aud-02',
      chapterNumber: '02',
      eyebrow: bi('Chapter 02 · Audio Engine Evolution', 'Capítulo 02 · Evolução do Motor de Áudio'),
      headline: bi(
        'From Destructive Edits to Modern Audio Workflows',
        'De Edições Destrutivas a Fluxos Modernos de Áudio'
      ),
      evolution: {
        beforeLabel: bi('Classic Workflow', 'Fluxo Clássico'),
        beforeText: bi(
          'Direct waveform mutations prized for simplicity and low hardware overhead.',
          'Mutações diretas na forma de onda valorizadas pela simplicidade e baixo consumo de hardware.'
        ),
        afterLabel: bi('Modernizing Architecture', 'Arquitetura em Modernização'),
        afterText: bi(
          'Real-time effects, project database formats, and refreshed cross-platform UI architecture.',
          'Efeitos em tempo real, formatos de banco de dados de projeto e arquitetura de UI multiplataforma renovada.'
        ),
        whyItChanged: bi(
          'Illustrative summary — analyze live from GitHub to inspect exact releases and pull requests.',
          'Resumo ilustrativo — atualize ao vivo do GitHub para inspecionar releases e pull requests exatos.'
        ),
      },
      evidence: [
        {
          id: 'ev-aud-rel',
          kind: 'release',
          label: 'Audacity Releases',
          url: 'https://github.com/audacity/audacity/releases',
          classification: 'verified_fact',
        },
      ],
      classification: 'illustrative_demo',
    },
    {
      id: 'aud-dev-4',
      pageNumber: 4,
      layout: 'closing',
      eyebrow: bi('Closing Reflection', 'Reflexão Final'),
      headline: bi('Built With Listeners and Creators', 'Construído com Ouvintes e Criadores'),
      lead: bi(
        'Trigger "Analyze Live from GitHub" to inspect live commits, releases, and contributors from audacity/audacity.',
        'Acione "Atualizar do GitHub" para inspecionar commits, releases e contribuidores reais de audacity/audacity.'
      ),
      evidence: [
        {
          id: 'ev-aud-gh',
          kind: 'repository',
          label: 'audacity/audacity on GitHub',
          url: 'https://github.com/audacity/audacity',
          classification: 'verified_fact',
        },
      ],
      classification: 'illustrative_demo',
    },
  ];

  const productPages: StoryPage[] = devPages.map((p, idx) =>
    idx === 2
      ? {
          ...p,
          id: 'aud-prod-3',
          eyebrow: bi('Product Evolution · Creator Experience', 'Evolução de Produto · Experiência do Criador'),
          headline: bi(
            'Respecting Longtime Users While Welcoming New Creators',
            'Respeitando Usuários Veteranos ao Acolher Novos Criadores'
          ),
        }
      : { ...p, id: `aud-prod-${idx + 1}` }
  );

  return {
    id: 'audacity-audacity',
    owner: 'audacity',
    repo: 'audacity',
    repoUrl: 'https://github.com/audacity/audacity',
    title: bi('Sound, Open Source & Community', 'Som, Código Aberto & Comunidade'),
    subtitle: bi(
      'Two decades of audio engineering, open collaboration and creative tools.',
      'Duas décadas de engenharia de áudio, colaboração aberta e ferramentas criativas.'
    ),
    description: bi(
      'An expressive storybook documenting the open-source audio community and evolution of Audacity.',
      'Um livro expressivo documentando a comunidade de áudio open-source e a evolução do Audacity.'
    ),
    period: '2000–2026',
    createdAt: '2015-05-12T00:00:00Z',
    updatedAt: '2026-12-08T00:00:00Z',
    primaryLanguage: 'C++',
    languages: ['C++', 'C', 'CMake'],
    topics: ['audio', 'recording', 'open-source', 'creative-tools'],
    contributorsCount: 450,
    sourceLanguage: 'en',
    bookLanguage: 'en',
    availableReadingLanguages: ['en', 'pt-BR'],
    provenance: 'illustrative_demo',
    provenanceNote: bi(
      'Curated Illustrative Demo — click "Analyze Live from GitHub" to fetch live repository evidence.',
      'Demo Ilustrativa Curada — clique em "Atualizar do GitHub" para buscar evidências ao vivo.'
    ),
    limitations: [
      bi(
        'Currently displaying curated illustrative prototype content until live GitHub analysis is triggered.',
        'Exibindo conteúdo ilustrativo curado até que a análise ao vivo do GitHub seja acionada.'
      ),
    ],
    evidenceSummary: {
      commitsAnalyzed: 0,
      pullRequestsAnalyzed: 0,
      issuesAnalyzed: 0,
      releasesAnalyzed: 0,
      contributorsObserved: 0,
    },
    visual: {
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
    contributors: [
      {
        login: 'audacity-contributors',
        profileUrl: 'https://github.com/audacity/audacity/graphs/contributors',
        roleLabel: bi('Audio Engineers & Community Translators', 'Engenheiros de Áudio & Tradutores da Comunidade'),
        isIllustrative: true,
      },
    ],
    userRelationship: bi('Illustrative Demo · Audio Contributor', 'Demo Ilustrativa · Contribuidor de Áudio'),
    userContributionsLabel: 'Illustrative preview',
    editions: {
      developer: {
        perspective: 'developer',
        subtitle: bi(
          'C++ audio architecture, real-time effects, and desktop engineering',
          'Arquitetura de áudio em C++, efeitos em tempo real e engenharia desktop'
        ),
        editorialNote: bi(
          'Illustrative Developer edition of audacity/audacity.',
          'Edição Developer ilustrativa de audacity/audacity.'
        ),
        chapters,
        pages: devPages,
      },
      product: {
        perspective: 'product',
        subtitle: bi(
          'Creator workflows, accessibility, and open-source stewardship',
          'Fluxos criativos, acessibilidade e curadoria open-source'
        ),
        editorialNote: bi(
          'Illustrative Product & Business edition of audacity/audacity.',
          'Edição Produto & Negócios ilustrativa de audacity/audacity.'
        ),
        chapters,
        pages: productPages,
      },
    },
    footprint: {
      username: 'demo-contributor',
      relationshipSummary: bi(
        'Illustrative Footprint Preview — connect GitHub OAuth in a future release to map your Audacity PRs and translations.',
        'Prévia Ilustrativa de Pegada — conecte o GitHub OAuth para mapear seus PRs e traduções no Audacity.'
      ),
      period: '2022–2025',
      isIllustrative: true,
      items: [
        {
          id: 'fp-aud-1',
          date: '2024-02-11',
          type: 'documentation',
          title: 'Contributed Portuguese localization notes (Illustrative)',
          description: bi(
            'Refined terminology for audio export dialogs.',
            'Refinou a terminologia das caixas de diálogo de exportação de áudio.'
          ),
          evidenceUrl: 'https://github.com/audacity/audacity/pulls',
          evidenceLabel: 'audacity/audacity/pulls',
          classification: 'illustrative_demo',
        },
      ],
    },
  };
}

const CURATED_LIST: StoryBook[] = [
  buildReactRfcsDemo(),
  buildVsCodeDemo(),
  buildAudacityDemo(),
];

export function listCuratedFallbackBooks(): StoryBook[] {
  return CURATED_LIST;
}

export function getCuratedFallbackBook(owner: string, repo: string): StoryBook | null {
  const id = `${owner.toLowerCase()}-${repo.toLowerCase()}`;
  return CURATED_LIST.find((b) => b.id === id) ?? null;
}
