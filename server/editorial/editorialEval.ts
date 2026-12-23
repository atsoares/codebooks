import { resolveLocalizedText, type StoryBook, type StoryPage } from '../../src/types/storybook';

export interface EvalDimensionResult {
  id:
    | 'title_specificity'
    | 'didactic_synthesis'
    | 'zero_bureaucratic_noise'
    | 'architectural_concreteness'
    | 'language_purity'
    | 'cross_book_diversity';
  name: string;
  score: number;
  maxScore: number;
  why: string;
  findings: string[];
}

export interface BookEditorialEvalReport {
  repoFullName: string;
  language: 'en' | 'pt-BR';
  engineMode: 'llm_editorial' | 'deterministic';
  totalScore: number; // 0..90 single-book (or 0..100 with cohort diversity)
  maxScore: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  dimensions: EvalDimensionResult[];
  antiPatternsTriggered: string[];
  goodPatternsObserved: string[];
}

export interface CohortEditorialEvalReport {
  evaluatedAt: string;
  language: 'en' | 'pt-BR';
  bookCount: number;
  averageScore: number;
  crossBookTitleSimilarity: number; // 0..1 (lower is better!)
  crossBookDiversityScore: number; // 0..10
  books: BookEditorialEvalReport[];
}

/**
 * Known interchangeable boilerplate chapter title templates (ANTI-02).
 * Matching these indicates the book feels structurally identical to other books.
 */
const GENERIC_CHAPTER_TITLE_PATTERNS: RegExp[] = [
  /^The Problem Space & Structural Identity of /i,
  /^O Espaço do Problema & Identidade Estrutural de /i,
  /^System Architecture, Dependencies & Module Map/i,
  /^Arquitetura do Sistema, Dependências & Mapa de Módulos/i,
  /^Longitudinal Evolution Across Eras/i,
  /^Evolução Longitudinal Através das Eras/i,
  /^Collective Stewardship & High-Engagement Debates/i,
  /^Curadoria Coletiva & Debates de Alto Engajamento/i,
  /^Paths Explored & Proposals That Never Shipped/i,
  /^Caminhos Explorados & Propostas que Nunca Foram Lançadas/i,
  /^Release Milestones & Product Turning Points/i,
  /^Marcos de Release & Pontos de Virada do Produto/i,
  /^How Structural Changes Unfolded Across the Same Subsystem/i,
  /^Como Mudanças Estruturais se Desdobraram no Mesmo Subsistema/i,
  /^What the Connected Evidence Proves/i,
  /^O Que as Evidências Conectadas Provam/i,
];

/**
 * Bureaucratic log-dump / disclaimer anti-patterns (ANTI-01).
 */
const BUREAUCRATIC_NOISE_PATTERNS: Array<{ label: string; regex: RegExp; weight: number }> = [
  {
    label: 'Repetitive causal-disclaimer glue ("followed commit ... not proven direct causation")',
    regex: /followed commit [a-f0-9]+ in `[^`]+` \(chronological sequence, not proven direct causation\)/i,
    weight: 6,
  },
  {
    label: 'Generic chronological subsystem sequence headline without architectural conclusion',
    regex: /Como Mudanças Estruturais se Desdobraram no Mesmo Subsistema|How Structural Changes Unfolded Across the Same Subsystem/i,
    weight: 5,
  },
  {
    label: 'Chore/build/rename commits promoted as structural milestones',
    regex: /\b(?:chore|build|builld|ci|deps)(?:\([^)]+\))?:\s*(?:rename|bump|tsconfig|lint|format)/i,
    weight: 3,
  },
  {
    label: 'Repetitive "chronological sequence in <dir>" dump',
    regex: /(?:Sequência cronológica em|Chronological sequence in) `[^`]+` \(\d+ eventos|\(\d+ events/i,
    weight: 4,
  },
];

/**
 * English engine glue leaking into PT-BR reading pages (ANTI-03).
 */
const PT_BR_ENGLISH_GLUE_PATTERNS: RegExp[] = [
  /\bfollowed commit\b/i,
  /\bchronological sequence, not proven direct causation\b/i,
  /\bScope & Verification Note\b/i,
  /\bEvidence & Investigation Outline\b/i,
  /\bUnknown \/ Limitation:/i,
  /\bWhat Remains Unknown:/i,
  /\bResearch Limitations:/i,
  /\bRecommended Next Investigations:/i,
  /\bDirect Evidence:/i,
  /\bPublic REST sample captures\b/i,
  /\bClosing comment on PR #/i,
  /\bWhat the Connected Evidence Proves\b/i,
];

function extractAllPageText(page: StoryPage, lang: 'en' | 'pt-BR'): string[] {
  const chunks: string[] = [];
  const push = (t?: string) => {
    if (t && t.trim()) chunks.push(t.trim());
  };
  push(resolveLocalizedText(page.eyebrow, lang));
  push(resolveLocalizedText(page.headline, lang));
  push(resolveLocalizedText(page.lead, lang));
  for (const b of page.body ?? []) push(resolveLocalizedText(b, lang));
  for (const c of page.editorialCallouts ?? []) {
    push(resolveLocalizedText(c.title, lang));
    push(resolveLocalizedText(c.body, lang));
  }
  for (const ev of page.timelineEvents ?? []) {
    push(resolveLocalizedText(ev.title, lang));
    push(resolveLocalizedText(ev.detail, lang));
  }
  if (page.decision) {
    push(resolveLocalizedText(page.decision.question, lang));
    push(resolveLocalizedText(page.decision.context, lang));
    push(resolveLocalizedText(page.decision.outcome, lang));
    for (const a of page.decision.alternatives) push(resolveLocalizedText(a, lang));
  }
  if (page.evolution) {
    push(resolveLocalizedText(page.evolution.beforeText, lang));
    push(resolveLocalizedText(page.evolution.afterText, lang));
    push(resolveLocalizedText(page.evolution.whyItChanged, lang));
  }
  if (page.codeSnippet) {
    push(resolveLocalizedText(page.codeSnippet.caption, lang));
    push(page.codeSnippet.codeTranslations?.[lang] ?? page.codeSnippet.code);
  }
  return chunks;
}

function gradeFromPercent(pct: number): BookEditorialEvalReport['grade'] {
  if (pct >= 88) return 'A';
  if (pct >= 75) return 'B';
  if (pct >= 60) return 'C';
  if (pct >= 45) return 'D';
  return 'F';
}

function normalizeTitleTokens(title: string, repoName: string): Set<string> {
  const stop = new Set([
    'the', 'of', 'in', 'and', 'to', 'for', 'a', 'an', 'how', 'with', 'across', 'from',
    'o', 'a', 'os', 'as', 'de', 'do', 'da', 'dos', 'das', 'em', 'e', 'para', 'como', 'com',
    repoName.toLowerCase(),
  ]);
  return new Set(
    title
      .toLowerCase()
      .replace(/[^a-z0-9\u00C0-\u024F]+/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !stop.has(w))
  );
}

/**
 * Evaluates a single StoryBook across 5 principle-driven didactic dimensions (0..90).
 * Use `evaluateBookCohort()` to add Dimension 6 (Cross-Book Diversity, +10 -> 0..100).
 */
export function evaluateBookEditorialDidactics(
  book: StoryBook,
  lang: 'en' | 'pt-BR' = 'pt-BR'
): BookEditorialEvalReport {
  const edition = book.editions.developer;
  const chapters = edition.chapters;
  const pages = edition.pages;
  const antiPatterns: string[] = [];
  const goodPatterns: string[] = [];

  // -------------------------------------------------------------------------
  // D1: Title Specificity & Book Identity (0..20)
  // -------------------------------------------------------------------------
  const d1Findings: string[] = [];
  let genericTitleCount = 0;
  for (const ch of chapters) {
    const title = resolveLocalizedText(ch.title, lang);
    if (GENERIC_CHAPTER_TITLE_PATTERNS.some((rx) => rx.test(title))) {
      genericTitleCount += 1;
      d1Findings.push(`Generic chapter title: "${title}"`);
    }
  }
  const specificRatio =
    chapters.length > 0 ? (chapters.length - genericTitleCount) / chapters.length : 0;
  const d1Score = Math.round(specificRatio * 20);
  if (genericTitleCount >= Math.max(2, Math.ceil(chapters.length * 0.5))) {
    antiPatterns.push('ANTI-02: Majority of chapter titles are interchangeable boilerplate');
  } else if (specificRatio >= 0.75) {
    goodPatterns.push('GOOD-01: Chapters have repository-specific, mental-model-first titles');
  }

  // -------------------------------------------------------------------------
  // D2: Didactic Synthesis & Conclusions (0..20)
  // -------------------------------------------------------------------------
  const d2Findings: string[] = [];
  const bodyPages = pages.filter(
    (p) =>
      p.layout === 'technical' ||
      p.layout === 'narrative' ||
      p.layout === 'decision' ||
      p.layout === 'timeline' ||
      p.layout === 'evolution'
  );
  let strongSynthesisPages = 0;
  for (const p of bodyPages) {
    const allText = extractAllPageText(p, lang).join(' ');
    const hasProseDepth = allText.length >= 260;
    const hasTradeoffOrConclusion =
      Boolean(p.decision?.outcome) ||
      Boolean(p.editorialCallouts?.some((c) => c.kind === 'tip' || c.kind === 'warning')) ||
      /\b(trade-off|because|therefore|allows|prevents|ensures|consequence|decisão|porque|permite|evita|garante|trade-offs|resultado|conclusão|impacto)\b/i.test(
        allText
      );
    const isRawCommitTimelineOnly =
      p.layout === 'timeline' &&
      (p.timelineEvents?.length ?? 0) > 0 &&
      (p.body?.length ?? 0) === 0 &&
      /chronological sequence|sequência cronológica/i.test(allText);

    if (hasProseDepth && hasTradeoffOrConclusion && !isRawCommitTimelineOnly) {
      strongSynthesisPages += 1;
    } else if (isRawCommitTimelineOnly) {
      d2Findings.push(`Page ${p.pageNumber} (${p.id}) is a raw chronological log without synthesis.`);
    }
  }
  const synthesisRatio = bodyPages.length > 0 ? strongSynthesisPages / bodyPages.length : 0;
  const d2Score = Math.round(synthesisRatio * 20);
  if (synthesisRatio >= 0.75) {
    goodPatterns.push('GOOD-02: Chapters consistently synthesize mechanism, trade-off, and conclusion');
  }

  // -------------------------------------------------------------------------
  // D3: Zero Bureaucratic Noise & Log-Dumps (0..20)
  // -------------------------------------------------------------------------
  const d3Findings: string[] = [];
  let noisePenalty = 0;
  for (const p of pages) {
    const joined = extractAllPageText(p, lang).join('\n');
    for (const pattern of BUREAUCRATIC_NOISE_PATTERNS) {
      const matches = joined.match(new RegExp(pattern.regex.source, 'gi'));
      if (matches && matches.length > 0) {
        noisePenalty += Math.min(10, pattern.weight * matches.length);
        d3Findings.push(`Page ${p.pageNumber} (${p.id}): ${pattern.label} (x${matches.length})`);
      }
    }
  }
  const d3Score = Math.max(0, 20 - noisePenalty);
  if (noisePenalty >= 6) {
    antiPatterns.push('ANTI-01: Bureaucratic log-dump / chore sequence without architectural value');
  } else {
    goodPatterns.push('GOOD-03: Zero bureaucratic log-dumps or trivial chore chains');
  }

  // -------------------------------------------------------------------------
  // D4: Architectural Concreteness (0..15)
  // -------------------------------------------------------------------------
  const d4Findings: string[] = [];
  const fullBookText = pages.flatMap((p) => extractAllPageText(p, lang)).join('\n');
  const concreteSignals = new Set<string>();
  const fileOrSymbolMatches =
    fullBookText.match(
      /(?:`[^`]{2,40}`|\b[a-zA-Z0-9_-]+\.(?:ts|tsx|js|go|rs|py|java|rb|c|cpp|h|json|toml|yml|yaml|md)\b|\b[a-z]+\/[a-z0-9._-]+\b|\b(?:PR|Issue|RFC)\s*#\d+\b)/g
    ) ?? [];
  for (const m of fileOrSymbolMatches) concreteSignals.add(m.toLowerCase());

  const hasArchitectureFlows = pages.some((p) => (p.architectureFlow?.length ?? 0) >= 2);
  const d4Raw =
    Math.min(12, Math.round((concreteSignals.size / 14) * 12)) + (hasArchitectureFlows ? 3 : 0);
  const d4Score = Math.min(15, d4Raw);
  if (concreteSignals.size < 6) {
    d4Findings.push(`Low concrete code/artifact density (${concreteSignals.size} unique references).`);
  }

  // -------------------------------------------------------------------------
  // D5: Target Language Purity (0..15)
  // -------------------------------------------------------------------------
  const d5Findings: string[] = [];
  let langLeaks = 0;
  if (lang === 'pt-BR') {
    for (const p of pages) {
      const joined = extractAllPageText(p, 'pt-BR').join('\n');
      for (const rx of PT_BR_ENGLISH_GLUE_PATTERNS) {
        if (rx.test(joined)) {
          langLeaks += 1;
          d5Findings.push(`Page ${p.pageNumber} (${p.id}) leaked English glue matching ${rx}`);
        }
      }
    }
  }
  const d5Score = Math.max(0, 15 - langLeaks * 4);
  if (langLeaks > 0) {
    antiPatterns.push(`ANTI-03: ${langLeaks} English engine-glue leak(s) in PT-BR edition`);
  }

  const dimensions: EvalDimensionResult[] = [
    {
      id: 'title_specificity',
      name: 'Title Specificity & Book Identity',
      score: d1Score,
      maxScore: 20,
      why: `${chapters.length - genericTitleCount}/${chapters.length} chapter titles are specific to ${book.owner}/${book.repo}.`,
      findings: d1Findings,
    },
    {
      id: 'didactic_synthesis',
      name: 'Didactic Synthesis & Conclusions',
      score: d2Score,
      maxScore: 20,
      why: `${strongSynthesisPages}/${bodyPages.length} content pages combine mechanism, trade-off, and conclusion.`,
      findings: d2Findings,
    },
    {
      id: 'zero_bureaucratic_noise',
      name: 'Zero Bureaucratic Noise & Log-Dumps',
      score: d3Score,
      maxScore: 20,
      why:
        noisePenalty === 0
          ? 'No bureaucratic causal disclaimers or chore-commit dumps detected.'
          : `Detected ${d3Findings.length} bureaucratic noise/log-dump signal(s).`,
      findings: d3Findings,
    },
    {
      id: 'architectural_concreteness',
      name: 'Architectural Concreteness',
      score: d4Score,
      maxScore: 15,
      why: `Grounded in ${concreteSignals.size} distinct files/modules/PRs/symbols${hasArchitectureFlows ? ' + architecture flow diagrams' : ''}.`,
      findings: d4Findings,
    },
    {
      id: 'language_purity',
      name: 'Target Language Purity',
      score: d5Score,
      maxScore: 15,
      why:
        langLeaks === 0
          ? `Clean ${lang} editorial prose with zero engine-glue leakage.`
          : `${langLeaks} English engine-glue leak(s) detected in ${lang}.`,
      findings: d5Findings,
    },
  ];

  const totalScore = dimensions.reduce((sum, d) => sum + d.score, 0);
  const maxScore = 90;

  return {
    repoFullName: `${book.owner}/${book.repo}`,
    language: lang,
    engineMode: book.editorialEngine?.mode ?? 'deterministic',
    totalScore,
    maxScore,
    grade: gradeFromPercent((totalScore / maxScore) * 100),
    dimensions,
    antiPatternsTriggered: antiPatterns,
    goodPatternsObserved: goodPatterns,
  };
}

/**
 * Evaluates a cohort of books AND scores Dimension 6 (Cross-Book Structural Diversity, 0..10)
 * by measuring pairwise Jaccard similarity of chapter titles across different repositories.
 */
export function evaluateBookCohort(
  books: StoryBook[],
  lang: 'en' | 'pt-BR' = 'pt-BR'
): CohortEditorialEvalReport {
  const singleReports = books.map((b) => evaluateBookEditorialDidactics(b, lang));

  // Pairwise chapter title Jaccard similarity across distinct repositories
  const tokenSets = books.map((b) => {
    const union = new Set<string>();
    for (const ch of b.editions.developer.chapters) {
      for (const tok of normalizeTitleTokens(resolveLocalizedText(ch.title, lang), b.repo)) {
        union.add(tok);
      }
    }
    return union;
  });

  let pairCount = 0;
  let simSum = 0;
  for (let i = 0; i < tokenSets.length; i++) {
    for (let j = i + 1; j < tokenSets.length; j++) {
      const a = tokenSets[i]!;
      const b = tokenSets[j]!;
      const inter = [...a].filter((x) => b.has(x)).length;
      const union = new Set([...a, ...b]).size;
      if (union > 0) {
        simSum += inter / union;
        pairCount += 1;
      }
    }
  }

  const avgSimilarity = pairCount > 0 ? Number((simSum / pairCount).toFixed(3)) : 0;
  // Similarity <= 0.15 -> 10/10; similarity >= 0.65 -> 0/10
  const diversityScore = Math.max(
    0,
    Math.min(10, Math.round((1 - Math.max(0, avgSimilarity - 0.15) / 0.5) * 10))
  );

  const enrichedBooks: BookEditorialEvalReport[] = singleReports.map((rep) => {
    const d6: EvalDimensionResult = {
      id: 'cross_book_diversity',
      name: 'Cross-Book Structural Diversity',
      score: diversityScore,
      maxScore: 10,
      why: `Average chapter-title token overlap across cohort is ${Math.round(avgSimilarity * 100)}% (target < 25%).`,
      findings:
        avgSimilarity >= 0.35
          ? [`Books across cohort share ${Math.round(avgSimilarity * 100)}% chapter vocabulary — feels repetitive.`]
          : [],
    };
    const total = rep.totalScore + diversityScore;
    return {
      ...rep,
      totalScore: total,
      maxScore: 100,
      grade: gradeFromPercent(total),
      dimensions: [...rep.dimensions, d6],
    };
  });

  const averageScore =
    enrichedBooks.length > 0
      ? Number(
          (
            enrichedBooks.reduce((s, r) => s + r.totalScore, 0) / enrichedBooks.length
          ).toFixed(1)
        )
      : 0;

  return {
    evaluatedAt: new Date().toISOString(),
    language: lang,
    bookCount: books.length,
    averageScore,
    crossBookTitleSimilarity: avgSimilarity,
    crossBookDiversityScore: diversityScore,
    books: enrichedBooks,
  };
}
