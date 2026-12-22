/**
 * Live GitHub Trending (https://github.com/trending) Top 25 parser
 * + Curated GitHub Collections (e.g. Made in Brazil) fetcher.
 * Uses 30-minute in-memory TTL cache + deterministic fallback so the Home showcase
 * NEVER breaks offline or under upstream HTML changes.
 */

export interface TrendingRepoItem {
  rank: number;
  owner: string;
  repo: string;
  fullName: string;
  title: string;
  description: string;
  language: string;
  stars: number;
  starsToday?: number;
  url: string;
  motif: 'constellation' | 'blueprint-grid' | 'waveform' | 'editorial-lines' | 'monolith';
}

export interface GitHubCollectionSummary {
  slug: string;
  title: string;
  titlePt: string;
  kicker: string;
  description: string;
  descriptionPt: string;
  accentColor: string;
  sourceUrl: string;
}

export interface GitHubCollectionDetail extends GitHubCollectionSummary {
  items: TrendingRepoItem[];
}

const MOTIFS: TrendingRepoItem['motif'][] = [
  'constellation',
  'blueprint-grid',
  'monolith',
  'waveform',
  'editorial-lines',
];

function prettyRepoTitle(repo: string): string {
  return repo
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function decodeHtmlEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseIntLoose(raw: string | undefined): number {
  if (!raw) return 0;
  const digits = raw.replace(/[^0-9]/g, '');
  return digits ? Number.parseInt(digits, 10) : 0;
}

/**
 * Parses the official https://github.com/trending HTML in exact display order (up to 25 repos).
 */
export function parseGitHubTrendingHtml(html: string): TrendingRepoItem[] {
  const articles = html.match(/<article\b[^>]*class="[^"]*Box-row[^"]*"[\s\S]*?<\/article>/gi) ?? [];
  const items: TrendingRepoItem[] = [];

  for (let idx = 0; idx < articles.length && items.length < 25; idx++) {
    const block = articles[idx]!;
    const hrefMatch = block.match(/<h2[^>]*>[\s\S]*?href="\/([a-zA-Z0-9_.-]+)\/([a-zA-Z0-9_.-]+)"/i);
    if (!hrefMatch?.[1] || !hrefMatch[2]) continue;

    const owner = hrefMatch[1].trim();
    const repo = hrefMatch[2].trim();
    const descMatch = block.match(/<p\b[^>]*>([\s\S]*?)<\/p>/i);
    const langMatch = block.match(/itemprop="programmingLanguage"[^>]*>([\s\S]*?)<\/span>/i);
    const starsMatch = block.match(/href="\/[^"]+\/stargazers"[^>]*>[\s\S]*?([0-9][0-9,]*)\s*<\/a>/i);
    const todayMatch = block.match(/([0-9][0-9,]*)\s+stars\s+today/i);

    const language = langMatch?.[1] ? decodeHtmlEntities(langMatch[1]) : 'Code';
    const description = descMatch?.[1]
      ? decodeHtmlEntities(descMatch[1])
      : `Trending ${language} repository on GitHub today.`;

    items.push({
      rank: items.length + 1,
      owner,
      repo,
      fullName: `${owner}/${repo}`,
      title: prettyRepoTitle(repo),
      description,
      language,
      stars: parseIntLoose(starsMatch?.[1]),
      starsToday: todayMatch?.[1] ? parseIntLoose(todayMatch[1]) : undefined,
      url: `https://github.com/${owner}/${repo}`,
      motif: MOTIFS[items.length % MOTIFS.length]!,
    });
  }

  return items;
}

/**
 * Parses a GitHub Collection page (e.g. https://github.com/collections/made-in-brazil).
 */
export function parseGitHubCollectionHtml(html: string): TrendingRepoItem[] {
  const articles = html.match(/<article\b[\s\S]*?<\/article>/gi) ?? [];
  const seen = new Set<string>();
  const items: TrendingRepoItem[] = [];

  for (const block of articles) {
    if (items.length >= 25) break;
    const hrefMatch = block.match(/<h1[^>]*>[\s\S]*?href="\/([a-zA-Z0-9_.-]+)\/([a-zA-Z0-9_.-]+)"/i)
      ?? block.match(/<h2[^>]*>[\s\S]*?href="\/([a-zA-Z0-9_.-]+)\/([a-zA-Z0-9_.-]+)"/i);
    if (!hrefMatch?.[1] || !hrefMatch[2]) continue;

    const owner = hrefMatch[1].trim();
    const repo = hrefMatch[2].trim();
    const key = `${owner}/${repo}`.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const descMatch = block.match(/<div[^>]*class="[^"]*color-fg-muted[^"]*"[^>]*>([\s\S]*?)<\/div>/i)
      ?? block.match(/<p\b[^>]*>([\s\S]*?)<\/p>/i);
    const langMatch = block.match(/itemprop="programmingLanguage"[^>]*>([\s\S]*?)<\/span>/i);
    const starsMatch = block.match(/href="\/[^"]+\/stargazers"[^>]*>[\s\S]*?([0-9][0-9.,kKmM]*)\s*<\/a>/i);

    const language = langMatch?.[1] ? decodeHtmlEntities(langMatch[1]) : 'Code';
    const description = descMatch?.[1]
      ? decodeHtmlEntities(descMatch[1])
      : `Featured ${language} open-source project.`;

    items.push({
      rank: items.length + 1,
      owner,
      repo,
      fullName: `${owner}/${repo}`,
      title: prettyRepoTitle(repo),
      description,
      language,
      stars: parseIntLoose(starsMatch?.[1]),
      url: `https://github.com/${owner}/${repo}`,
      motif: MOTIFS[items.length % MOTIFS.length]!,
    });
  }

  return items;
}

const FALLBACK_TRENDING_REPOS: TrendingRepoItem[] = [
  {
    rank: 1,
    owner: 'NVIDIA',
    repo: 'NOCA',
    fullName: 'NVIDIA/NOCA',
    title: 'NOCA',
    description: 'NVIDIA Open Computer Agent: computer-use agent and CLI for desktop, browser, and terminal workflows.',
    language: 'Python',
    stars: 7867,
    starsToday: 2494,
    url: 'https://github.com/NVIDIA/NOCA',
    motif: 'constellation',
  },
  {
    rank: 2,
    owner: 'google',
    repo: 'GNM',
    fullName: 'google/GNM',
    title: 'GNM',
    description: 'An open ecosystem of parametric human models and perception stacks, starting with GNM Head.',
    language: 'Python',
    stars: 7959,
    starsToday: 2300,
    url: 'https://github.com/google/GNM',
    motif: 'blueprint-grid',
  },
  {
    rank: 3,
    owner: 'deepseek-ai',
    repo: '3FS',
    fullName: 'deepseek-ai/3FS',
    title: '3FS',
    description: 'A high-performance distributed file system designed for AI training and inference workloads.',
    language: 'C++',
    stars: 12001,
    starsToday: 568,
    url: 'https://github.com/deepseek-ai/3FS',
    motif: 'monolith',
  },
  {
    rank: 4,
    owner: 'kalil0321',
    repo: 'reverse-api-engineer',
    fullName: 'kalil0321/reverse-api-engineer',
    title: 'Reverse Api Engineer',
    description: 'Reverse engineer any website into a typed API client. Works with Claude Code, Codex, Cursor and OpenCode.',
    language: 'Python',
    stars: 7288,
    starsToday: 457,
    url: 'https://github.com/kalil0321/reverse-api-engineer',
    motif: 'waveform',
  },
  {
    rank: 5,
    owner: 'microsoft',
    repo: 'vscode',
    fullName: 'microsoft/vscode',
    title: 'Inside the Editor',
    description: 'Workbench isolation, extension hosts, and a decade of TypeScript scale.',
    language: 'TypeScript',
    stars: 168000,
    starsToday: 120,
    url: 'https://github.com/microsoft/vscode',
    motif: 'editorial-lines',
  },
  {
    rank: 6,
    owner: 'astral-sh',
    repo: 'ruff',
    fullName: 'astral-sh/ruff',
    title: 'Ruff',
    description: 'An extremely fast Python linter and code formatter written in Rust.',
    language: 'Rust',
    stars: 37000,
    starsToday: 95,
    url: 'https://github.com/astral-sh/ruff',
    motif: 'monolith',
  },
  {
    rank: 7,
    owner: 'basecamp',
    repo: 'fizzy',
    fullName: 'basecamp/fizzy',
    title: 'Fizzy',
    description: 'Domain modeling, Rails craftsmanship, and pragmatic product architecture.',
    language: 'Ruby',
    stars: 4100,
    starsToday: 62,
    url: 'https://github.com/basecamp/fizzy',
    motif: 'waveform',
  },
];

export const CURATED_COLLECTIONS: GitHubCollectionSummary[] = [
  {
    slug: 'made-in-brazil',
    title: 'Made in Brazil',
    titlePt: 'Made in Brazil',
    kicker: 'COLLECTION · MADE IN BRAZIL',
    description: 'Open-source projects created by Brazilian developers (github.com/collections/made-in-brazil).',
    descriptionPt: 'Projetos open-source criados por desenvolvedores brasileiros (github.com/collections/made-in-brazil).',
    accentColor: '#10B981',
    sourceUrl: 'https://github.com/collections/made-in-brazil',
  },
  {
    slug: 'agentic-mcp',
    title: 'Agentic & MCP Tooling',
    titlePt: 'Agentes & Ferramentas MCP',
    kicker: 'COLLECTION · AI AGENTS',
    description: 'Coding agents, Model Context Protocol servers, and deterministic developer tools.',
    descriptionPt: 'Agentes de código, servidores MCP e ferramentas determinísticas para engenharia.',
    accentColor: '#60A5FA',
    sourceUrl: 'https://github.com/trending',
  },
  {
    slug: 'systems-infra',
    title: 'Systems & Distributed Infra',
    titlePt: 'Sistemas & Infra Distribuída',
    kicker: 'COLLECTION · SYSTEMS',
    description: 'High-performance filesystems, databases, compilers, and runtime engines.',
    descriptionPt: 'Sistemas de arquivos de alta performance, bancos de dados, compiladores e runtimes.',
    accentColor: '#F97316',
    sourceUrl: 'https://github.com/collections/programming-languages',
  },
];

const COLLECTION_FALLBACKS: Record<string, TrendingRepoItem[]> = {
  'made-in-brazil': [
    {
      rank: 1,
      owner: 'elixir-lang',
      repo: 'elixir',
      fullName: 'elixir-lang/elixir',
      title: 'Elixir',
      description: 'Dynamic, functional language for building scalable and maintainable applications.',
      language: 'Elixir',
      stars: 25000,
      url: 'https://github.com/elixir-lang/elixir',
      motif: 'constellation',
    },
    {
      rank: 2,
      owner: 'zenorocha',
      repo: 'clipboard.js',
      fullName: 'zenorocha/clipboard.js',
      title: 'Clipboard.js',
      description: 'Modern copy to clipboard. No Flash. Just 3kb gzipped.',
      language: 'JavaScript',
      stars: 34000,
      url: 'https://github.com/zenorocha/clipboard.js',
      motif: 'blueprint-grid',
    },
    {
      rank: 3,
      owner: 'filipedeschamps',
      repo: 'tabnews.com.br',
      fullName: 'filipedeschamps/tabnews.com.br',
      title: 'TabNews',
      description: 'Conteúdos para quem trabalha com Programação e Tecnologia.',
      language: 'JavaScript',
      stars: 6800,
      url: 'https://github.com/filipedeschamps/tabnews.com.br',
      motif: 'waveform',
    },
    {
      rank: 4,
      owner: 'zanfranceschi',
      repo: 'rinha-de-backend-2024-q1',
      fullName: 'zanfranceschi/rinha-de-backend-2024-q1',
      title: 'Rinha de Backend',
      description: 'Desafio brasileiro de performance e arquitetura de sistemas sob restrições.',
      language: 'Shell',
      stars: 4200,
      url: 'https://github.com/zanfranceschi/rinha-de-backend-2024-q1',
      motif: 'monolith',
    },
  ],
  'agentic-mcp': [
    FALLBACK_TRENDING_REPOS[0]!,
    FALLBACK_TRENDING_REPOS[3]!,
    {
      rank: 3,
      owner: 'modelcontextprotocol',
      repo: 'servers',
      fullName: 'modelcontextprotocol/servers',
      title: 'MCP Servers',
      description: 'Model Context Protocol reference servers.',
      language: 'TypeScript',
      stars: 41000,
      url: 'https://github.com/modelcontextprotocol/servers',
      motif: 'blueprint-grid',
    },
  ],
  'systems-infra': [
    FALLBACK_TRENDING_REPOS[2]!,
    FALLBACK_TRENDING_REPOS[5]!,
    {
      rank: 3,
      owner: 'redis',
      repo: 'redis',
      fullName: 'redis/redis',
      title: 'Redis',
      description: 'In-memory database that persists on disk.',
      language: 'C',
      stars: 68000,
      url: 'https://github.com/redis/redis',
      motif: 'monolith',
    },
  ],
};

let cachedTrending: { items: TrendingRepoItem[]; fetchedAt: number } | null = null;
const cachedCollections = new Map<string, { items: TrendingRepoItem[]; fetchedAt: number }>();
const TRENDING_TTL_MS = 30 * 60 * 1000;
const COLLECTION_TTL_MS = 60 * 60 * 1000;

export async function fetchTrendingGitHubRepos(options?: {
  authToken?: string;
  fetchImpl?: typeof fetch;
}): Promise<TrendingRepoItem[]> {
  const now = Date.now();
  if (cachedTrending && now - cachedTrending.fetchedAt < TRENDING_TTL_MS) {
    return cachedTrending.items;
  }

  const fetchFn = options?.fetchImpl ?? fetch;
  try {
    // 1. Primary: Official https://github.com/trending page in exact live ranking order
    const htmlRes = await fetchFn('https://github.com/trending?since=daily', {
      headers: {
        Accept: 'text/html',
        'User-Agent': 'codebooks-trending-client/2.0',
      },
    });
    if (htmlRes.ok) {
      const html = await htmlRes.text();
      const parsed = parseGitHubTrendingHtml(html);
      if (parsed.length >= 3) {
        cachedTrending = { items: parsed, fetchedAt: now };
        return parsed;
      }
    }

    // 2. Secondary: GitHub Search API fallback
    const sevenDaysAgo = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const url = `https://api.github.com/search/repositories?q=created:>${sevenDaysAgo}+stars:>50&sort=stars&order=desc&per_page=15`;
    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'codebooks-trending-client/2.0',
    };
    if (options?.authToken) {
      headers.Authorization = `Bearer ${options.authToken}`;
    }

    const res = await fetchFn(url, { headers });
    if (!res.ok) {
      return FALLBACK_TRENDING_REPOS;
    }

    const json = (await res.json()) as {
      items?: Array<{
        name: string;
        full_name: string;
        owner?: { login?: string };
        description?: string | null;
        language?: string | null;
        stargazers_count?: number;
        html_url: string;
      }>;
    };

    const parsed: TrendingRepoItem[] = (json.items ?? [])
      .filter((item) => Boolean(item.owner?.login && item.name))
      .slice(0, 25)
      .map((item, idx) => ({
        rank: idx + 1,
        owner: item.owner!.login!,
        repo: item.name,
        fullName: item.full_name,
        title: prettyRepoTitle(item.name),
        description:
          item.description?.trim() ||
          `Trending ${item.language ?? 'open-source'} repository on GitHub today.`,
        language: item.language ?? 'Code',
        stars: item.stargazers_count ?? 0,
        url: item.html_url,
        motif: MOTIFS[idx % MOTIFS.length]!,
      }));

    const items = parsed.length >= 3 ? parsed : FALLBACK_TRENDING_REPOS;
    cachedTrending = { items, fetchedAt: now };
    return items;
  } catch {
    return FALLBACK_TRENDING_REPOS;
  }
}

export async function fetchGitHubCollection(
  slug: string,
  options?: { fetchImpl?: typeof fetch }
): Promise<GitHubCollectionDetail | null> {
  const meta = CURATED_COLLECTIONS.find((c) => c.slug === slug);
  if (!meta) return null;

  const now = Date.now();
  const cached = cachedCollections.get(slug);
  if (cached && now - cached.fetchedAt < COLLECTION_TTL_MS) {
    return { ...meta, items: cached.items };
  }

  const fetchFn = options?.fetchImpl ?? fetch;
  if (meta.sourceUrl.includes('github.com/collections/')) {
    try {
      const res = await fetchFn(meta.sourceUrl, {
        headers: {
          Accept: 'text/html',
          'User-Agent': 'codebooks-collections-client/2.0',
        },
      });
      if (res.ok) {
        const html = await res.text();
        const parsed = parseGitHubCollectionHtml(html);
        if (parsed.length >= 3) {
          cachedCollections.set(slug, { items: parsed, fetchedAt: now });
          return { ...meta, items: parsed };
        }
      }
    } catch {
      // Fallback below
    }
  }

  const fallbackItems = (COLLECTION_FALLBACKS[slug] ?? FALLBACK_TRENDING_REPOS.slice(0, 4)).map(
    (item, idx) => ({ ...item, rank: idx + 1 })
  );
  return {
    ...meta,
    items: fallbackItems,
  };
}

export function getFallbackTrendingRepos(): TrendingRepoItem[] {
  return FALLBACK_TRENDING_REPOS;
}

export function resetTrendingCacheForTests(): void {
  cachedTrending = null;
  cachedCollections.clear();
}
