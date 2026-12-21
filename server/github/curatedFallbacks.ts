import type {
  BookContributor,
  LocalizedText,
  MyFootprintData,
  StoryBook,
  StoryChapter,
  StoryPage,
} from '../../src/types/storybook';

const lt = (text: string): LocalizedText => ({ default: text });

function buildReactRfcsDemo(): StoryBook {
  const contributors: BookContributor[] = [
    {
      login: 'react-core-maintainers',
      profileUrl: 'https://github.com/reactjs/rfcs/graphs/contributors',
      roleLabel: lt('RFC Maintainers & Reviewers'),
      isIllustrative: true,
    },
    {
      login: 'ecosystem-authors',
      profileUrl: 'https://github.com/reactjs/rfcs/pulls',
      roleLabel: lt('Community RFC Authors'),
      isIllustrative: true,
    },
  ];

  const devChapters: StoryChapter[] = [
    {
      id: 'ch-01-ideas',
      number: '01',
      title: lt('The Ideas That Changed React'),
      introduction: lt('How RFC proposals introduced formal design review for major architecture shifts.'),
      period: '2018–2021',
      category: 'origin',
      evidenceCount: 2,
    },
    {
      id: 'ch-02-debates',
      number: '02',
      title: lt('The Great API Debates'),
      introduction: lt('Evaluating ergonomics, mental models, and long-term compatibility in public.'),
      period: '2018–2023',
      category: 'decisions',
      evidenceCount: 2,
    },
    {
      id: 'ch-03-unshipped',
      number: '03',
      title: lt('The Proposals That Never Shipped'),
      introduction: lt('Why rejected or superseded RFCs remain essential institutional memory.'),
      period: '2019–2024',
      category: 'unshipped',
      evidenceCount: 1,
    },
    {
      id: 'ch-04-people',
      number: '04',
      title: lt('The People Behind the Decisions'),
      introduction: lt('Collaborative stewardship across maintainers, library authors, and community members.'),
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
      eyebrow: lt('reactjs/rfcs · Illustrative Prototype Edition'),
      headline: lt('The Evolution of React'),
      lead: lt('Every major change begins with an idea.'),
      body: [
        lt(
          'The reactjs/rfcs repository serves as the public design forum where substantial changes to React are proposed, scrutinized, refined, or declined before entering the core codebase.'
        ),
        lt(
          'Illustrative Demo Notice: Use "Analyze Live from GitHub" to replace this curated prototype preview with real-time evidence from the GitHub REST API.'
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
      eyebrow: lt('Developer Perspective · Illustrative Structure'),
      headline: lt('Table of Contents'),
      lead: lt('Four editorial chapters tracing architecture, API debates, unshipped ideas, and stewardship.'),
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
      eyebrow: lt('Chapter 01 · 2018–2021'),
      headline: lt('The Ideas That Changed React'),
      lead: lt('Before code lands in facebook/react, design trade-offs are tested in prose.'),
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
      eyebrow: lt('Illustrative Architecture Arc'),
      headline: lt('From Proposal Process to Modern React'),
      timelineEvents: [
        {
          date: '2018',
          title: lt('Formal RFC Process Introduced'),
          detail: lt('Established a structured Markdown proposal lifecycle for substantial API changes.'),
          classification: 'illustrative_demo',
        },
        {
          date: '2018–2019',
          title: lt('React Hooks RFC Discussions'),
          detail: lt('Explored composing stateful logic without class hierarchies or wrapper hell.'),
          classification: 'illustrative_demo',
        },
        {
          date: '2020–2023',
          title: lt('Server Components & Actions Era'),
          detail: lt('Reframed the boundary between server data loading and client interactivity.'),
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
      eyebrow: lt('Chapter 02 · API Design Decision'),
      headline: lt('Balancing Expressiveness With Predictable Semantics'),
      decision: {
        question: lt('How should React evolve stateful primitives without fragmenting the ecosystem?'),
        context: lt('Proposals must account for millions of existing components, library authors, and concurrent rendering invariants.'),
        alternatives: [
          lt('Keep extending class lifecycle methods incrementally.'),
          lt('Introduce composable function primitives validated through public RFC review.'),
        ],
        outcome: lt('Public RFC threads allowed edge cases in TypeScript, testing, and library ergonomics to surface before stabilization.'),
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
      eyebrow: lt('RFC Lifecycle Architecture'),
      headline: lt('How a Proposal Moves From Draft to Accepted'),
      body: [
        lt('Each RFC captures motivation, detailed design, drawbacks, alternatives, and adoption strategy in a versioned document.'),
      ],
      codeSnippet: {
        caption: lt('Standard RFC document lifecycle (illustrative summary)'),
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
      eyebrow: lt('Chapter 03 · Proposals That Never Shipped'),
      headline: lt('Why Closed Proposals Still Matter'),
      evolution: {
        beforeLabel: lt('Initial Proposal Hypothesis'),
        beforeText: lt('An early API idea addresses a real developer pain point but introduces hidden complexity or edge-case ambiguity.'),
        afterLabel: lt('Superseded or Declined Outcome'),
        afterText: lt('Closing an RFC preserves the reasoning so future contributors do not rediscover the same dead ends.'),
        whyItChanged: lt('Illustrative editorial synthesis — analyze live from GitHub to inspect exact closed unmerged PR numbers.'),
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
      eyebrow: lt('Chapter 04 · Collective Stewardship'),
      headline: lt('The People Behind the Decisions'),
      lead: lt('Software ecosystems are shaped by thousands of careful reviews, questions, and counter-examples.'),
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
      eyebrow: lt('Closing Reflection'),
      headline: lt('An Ecosystem That Keeps Evolving'),
      lead: lt('Collaborative decision-making leaves behind more than code — it leaves behind shared judgment.'),
      body: [
        lt('Trigger "Analyze Live from GitHub" at any time to fetch current pull requests, issues, commits, and contributors directly from reactjs/rfcs.'),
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
        eyebrow: lt('Product & Ecosystem Perspective · Illustrative Edition'),
        body: [
          lt(
            'Seen through a product lens, reactjs/rfcs is a record of how a widely adopted platform negotiates backward compatibility, developer ergonomics, and long-term ecosystem trust.'
          ),
          lt(
            'Every RFC balances user-facing capabilities against migration cost for thousands of product teams.'
          ),
        ],
      };
    }
    if (page.layout === 'decision') {
      return {
        ...page,
        id: 'react-prod-5',
        eyebrow: lt('Product Trade-Off · Ecosystem Trust'),
        headline: lt('Minimizing Migration Pain While Unlocking New Capabilities'),
        decision: {
          question: lt('How do you ship transformative capabilities without breaking existing product teams?'),
          context: lt('Adoption depends on incremental migration paths and transparent communication with the broader community.'),
          alternatives: [
            lt('Ship breaking changes rapidly and require full rewrites.'),
            lt('Co-design incremental adoption strategies publicly via RFCs.'),
          ],
          outcome: lt('Incremental adoption became a defining product principle across React releases.'),
          classification: 'illustrative_demo',
        },
      };
    }
    return { ...page, id: `react-prod-${idx + 1}` };
  });

  const footprint: MyFootprintData = {
    username: 'demo-contributor',
    relationshipSummary: lt(
      'Illustrative Footprint Preview — showing how your personal pull requests, reviews, and discussions fit inside a collective project book once GitHub OAuth is connected.'
    ),
    period: '2021–2024',
    isIllustrative: true,
    items: [
      {
        id: 'fp-react-1',
        date: '2022-04-12',
        type: 'discussion',
        title: 'Feedback on incremental adoption ergonomics (Illustrative)',
        description: lt('Shared edge-case observations from migrating a production component library.'),
        milestoneConnection: lt('Connected to Chapter 02 — The Great API Debates (illustrative example).'),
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
        description: lt('Improved readability of adoption trade-offs for teams onboarding to new APIs.'),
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
    title: lt('The Evolution of React'),
    subtitle: lt('The ideas, debates and decisions that shaped the React ecosystem.'),
    description: lt(
      'A curated editorial book exploring how public RFC proposals, debates, and trade-offs shaped React.'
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
    availableReadingLanguages: ['en'],
    provenance: 'illustrative_demo',
    provenanceNote: lt(
      'Curated Illustrative Demo — click "Analyze Live from GitHub" to fetch real-time repository evidence.'
    ),
    limitations: [
      lt('Currently displaying curated illustrative prototype content until live GitHub analysis is triggered.'),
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
    userRelationship: lt('Illustrative Demo · Community Reviewer'),
    userContributionsLabel: 'Illustrative preview',
    editions: {
      developer: {
        perspective: 'developer',
        subtitle: lt('Architecture, RFC semantics, and API design trade-offs'),
        editorialNote: lt('Illustrative Developer edition of reactjs/rfcs.'),
        chapters: devChapters,
        pages: devPages,
      },
      product: {
        perspective: 'product',
        subtitle: lt('Ecosystem adoption, developer experience, and product direction'),
        editorialNote: lt('Illustrative Product & Business edition of reactjs/rfcs.'),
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
      title: lt('Designing an Extensible Workbench'),
      introduction: lt('How modular extension hosts and language protocols enabled an ecosystem.'),
      period: '2015–2026',
      category: 'origin',
      evidenceCount: 1,
    },
    {
      id: 'vs-02',
      number: '02',
      title: lt('Performance at Editor Scale'),
      introduction: lt('Continuous engineering investment in startup speed, rendering, and reliability.'),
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
      eyebrow: lt('microsoft/vscode · Illustrative Prototype Edition'),
      headline: lt('Inside the Editor'),
      lead: lt('Architecture, extensibility and craft behind Visual Studio Code.'),
      body: [
        lt('Visual Studio Code demonstrates how a disciplined TypeScript core and an open extension model can scale to millions of developers.'),
        lt('Illustrative Demo Notice: Click "Analyze Live from GitHub" to generate a live edition directly from microsoft/vscode.'),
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
      eyebrow: lt('Illustrative Structure'),
      headline: lt('Table of Contents'),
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
      eyebrow: lt('Chapter 01 · Architecture'),
      headline: lt('Isolating Extensions From the Core Editor'),
      body: [
        lt('Running extensions out-of-process protects editor responsiveness while exposing a clean, versioned API surface.'),
      ],
      codeSnippet: {
        caption: lt('Conceptual workbench separation (illustrative)'),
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
      eyebrow: lt('Closing Reflection'),
      headline: lt('Crafted for Everyday Engineering'),
      lead: lt('Analyze live from GitHub to inspect recent commits, issues, releases, and contributors from microsoft/vscode.'),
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
          eyebrow: lt('Product Strategy · Ecosystem Flywheel'),
          headline: lt('Turning an Editor Into a Developer Platform'),
          body: [
            lt('By decoupling language intelligence via open protocols and an extension marketplace, VS Code grew with every new language and framework community.'),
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
    title: lt('Inside the Editor'),
    subtitle: lt('Architecture, extensibility and craft behind Visual Studio Code.'),
    description: lt('A structured engineering storybook exploring the workbench architecture and ecosystem of VS Code.'),
    period: '2015–2026',
    createdAt: '2015-09-03T00:00:00Z',
    updatedAt: '2026-12-10T00:00:00Z',
    primaryLanguage: 'TypeScript',
    languages: ['TypeScript', 'CSS', 'JavaScript'],
    topics: ['editor', 'typescript', 'electron', 'developer-tools'],
    contributorsCount: 2000,
    sourceLanguage: 'en',
    bookLanguage: 'en',
    availableReadingLanguages: ['en'],
    provenance: 'illustrative_demo',
    provenanceNote: lt('Curated Illustrative Demo — click "Analyze Live from GitHub" to fetch live repository evidence.'),
    limitations: [
      lt('Currently displaying curated illustrative prototype content until live GitHub analysis is triggered.'),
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
        roleLabel: lt('Core Maintainers & Community'),
        isIllustrative: true,
      },
    ],
    userRelationship: lt('Illustrative Demo · Extension Author'),
    userContributionsLabel: 'Illustrative preview',
    editions: {
      developer: {
        perspective: 'developer',
        subtitle: lt('Workbench architecture, IPC boundaries, and editor performance'),
        editorialNote: lt('Illustrative Developer edition of microsoft/vscode.'),
        chapters,
        pages: devPages,
      },
      product: {
        perspective: 'product',
        subtitle: lt('Platform extensibility, user workflows, and monthly release cadence'),
        editorialNote: lt('Illustrative Product & Business edition of microsoft/vscode.'),
        chapters,
        pages: productPages,
      },
    },
    footprint: {
      username: 'demo-contributor',
      relationshipSummary: lt('Illustrative Footprint Preview — connect GitHub OAuth in a future release to inspect your real VS Code issues and PRs.'),
      period: '2020–2025',
      isIllustrative: true,
      items: [
        {
          id: 'fp-vs-1',
          date: '2023-03-04',
          type: 'issue',
          title: 'Reported keyboard accessibility edge case in panel focus (Illustrative)',
          description: lt('Documented reproduction steps for keyboard navigation in split editors.'),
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
      title: lt('Open Audio for Everyone'),
      introduction: lt('How an open-source audio editor became a creative staple across generations.'),
      period: '2000–2026',
      category: 'origin',
      evidenceCount: 1,
    },
    {
      id: 'aud-02',
      number: '02',
      title: lt('Modernizing a Beloved Creative Tool'),
      introduction: lt('Balancing decades of muscle memory with modern non-destructive editing workflows.'),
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
      eyebrow: lt('audacity/audacity · Illustrative Prototype Edition'),
      headline: lt('Sound, Open Source & Community'),
      lead: lt('Two decades of audio engineering, open collaboration and creative tools.'),
      body: [
        lt('Audacity represents a very different kind of repository story: long-lived C++ desktop audio engineering shaped closely by musicians, podcasters, educators, and open-source contributors.'),
        lt('Illustrative Demo Notice: Click "Analyze Live from GitHub" to generate a live edition directly from audacity/audacity.'),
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
      eyebrow: lt('Illustrative Structure'),
      headline: lt('Table of Contents'),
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
      eyebrow: lt('Chapter 02 · Audio Engine Evolution'),
      headline: lt('From Destructive Edits to Modern Audio Workflows'),
      evolution: {
        beforeLabel: lt('Classic Workflow'),
        beforeText: lt('Direct waveform mutations prized for simplicity and low hardware overhead.'),
        afterLabel: lt('Modernizing Architecture'),
        afterText: lt('Real-time effects, project database formats, and refreshed cross-platform UI architecture.'),
        whyItChanged: lt('Illustrative summary — analyze live from GitHub to inspect exact releases and pull requests.'),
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
      eyebrow: lt('Closing Reflection'),
      headline: lt('Built With Listeners and Creators'),
      lead: lt('Trigger "Analyze Live from GitHub" to inspect live commits, releases, and contributors from audacity/audacity.'),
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
          eyebrow: lt('Product Evolution · Creator Experience'),
          headline: lt('Respecting Longtime Users While Welcoming New Creators'),
        }
      : { ...p, id: `aud-prod-${idx + 1}` }
  );

  return {
    id: 'audacity-audacity',
    owner: 'audacity',
    repo: 'audacity',
    repoUrl: 'https://github.com/audacity/audacity',
    title: lt('Sound, Open Source & Community'),
    subtitle: lt('Two decades of audio engineering, open collaboration and creative tools.'),
    description: lt('An expressive storybook documenting the open-source audio community and evolution of Audacity.'),
    period: '2000–2026',
    createdAt: '2015-05-12T00:00:00Z',
    updatedAt: '2026-12-08T00:00:00Z',
    primaryLanguage: 'C++',
    languages: ['C++', 'C', 'CMake'],
    topics: ['audio', 'recording', 'open-source', 'creative-tools'],
    contributorsCount: 450,
    sourceLanguage: 'en',
    bookLanguage: 'en',
    availableReadingLanguages: ['en'],
    provenance: 'illustrative_demo',
    provenanceNote: lt('Curated Illustrative Demo — click "Analyze Live from GitHub" to fetch live repository evidence.'),
    limitations: [
      lt('Currently displaying curated illustrative prototype content until live GitHub analysis is triggered.'),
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
        roleLabel: lt('Audio Engineers & Community Translators'),
        isIllustrative: true,
      },
    ],
    userRelationship: lt('Illustrative Demo · Audio Contributor'),
    userContributionsLabel: 'Illustrative preview',
    editions: {
      developer: {
        perspective: 'developer',
        subtitle: lt('C++ audio architecture, real-time effects, and desktop engineering'),
        editorialNote: lt('Illustrative Developer edition of audacity/audacity.'),
        chapters,
        pages: devPages,
      },
      product: {
        perspective: 'product',
        subtitle: lt('Creator workflows, accessibility, and open-source stewardship'),
        editorialNote: lt('Illustrative Product & Business edition of audacity/audacity.'),
        chapters,
        pages: productPages,
      },
    },
    footprint: {
      username: 'demo-contributor',
      relationshipSummary: lt('Illustrative Footprint Preview — connect GitHub OAuth in a future release to map your Audacity PRs and translations.'),
      period: '2022–2025',
      isIllustrative: true,
      items: [
        {
          id: 'fp-aud-1',
          date: '2024-02-11',
          type: 'documentation',
          title: 'Contributed Portuguese localization notes (Illustrative)',
          description: lt('Refined terminology for audio export dialogs.'),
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
