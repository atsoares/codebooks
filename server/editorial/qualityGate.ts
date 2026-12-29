import type {
  BookQualityCheckItem,
  BookQualityReport,
  EditorialDiscoveryCatalog,
} from '../../src/types/editorial';
import { resolveLocalizedText, type PerspectiveEdition } from '../../src/types/storybook';
import { isTestOrFixturePath } from './codeIntelligence';
import { validateArchitectureDiagramIR } from './diagramCompiler';

const GENERIC_FILLER_PATTERNS = [
  /has attracted significant community interest/i,
  /the project has evolved over time/i,
  /the community has played an important role/i,
  /has received many contributions/i,
  /edifício bem setorizado/i,
];

const GENERIC_CHAPTER_BOILERPLATE_REGEX =
  /^(The Problem Space & Structural Identity of|O Espaço do Problema & Identidade Estrutural de|Release Milestones & Product Turning Points|Marcos de Release & Pontos de Virada do Produto)/i;

/**
 * Deterministic Book Quality Gate (Prompt 1 §18).
 * Evaluates a composed PerspectiveEdition + EditorialDiscoveryCatalog across 5 dimensions:
 * Research, Technical, Educational, Editorial, and Traceability — 100% deterministic, zero LLM calls.
 */
export function evaluateBookQuality(
  edition: PerspectiveEdition,
  catalog: EditorialDiscoveryCatalog
): BookQualityReport {
  const checks: BookQualityCheckItem[] = [];
  const warnings: string[] = [];

  // 1. Research Quality: grounded discoveries + explicit limitations + temporal concentration check
  const verifiedDiscoveries = catalog.discoveries.filter(
    (d) => d.scores.evidenceStrength >= 3 && d.status !== 'rejected'
  );
  const hasLimitations = catalog.understanding.researchLimitations.length > 0;

  // Check if dated PR/issue/release evidence is overly concentrated into a single 30-day window
  const datedEvidenceMs = edition.pages
    .filter((p) => Boolean(p.chapterId) && p.layout !== 'chapter-opening')
    .flatMap((p) => p.evidence)
    .filter((ev) => ev.kind !== 'repository' && Boolean(ev.date))
    .map((ev) => Date.parse(ev.date!))
    .filter((ms) => Number.isFinite(ms))
    .sort((a, b) => a - b);

  let temporalConcentrationWarning: string | null = null;
  if (datedEvidenceMs.length >= 4) {
    const spanDays =
      (datedEvidenceMs[datedEvidenceMs.length - 1] - datedEvidenceMs[0]) / (1000 * 60 * 60 * 24);
    const repoYearsMatch = catalog.understanding.historicalCoverage.match(/(\d{4})–(\d{4})/);
    const repoSpanYears = repoYearsMatch
      ? Number(repoYearsMatch[2]) - Number(repoYearsMatch[1])
      : 0;
    if (repoSpanYears >= 1 && spanDays <= 30) {
      temporalConcentrationWarning = `Temporal concentration warning: all ${datedEvidenceMs.length} dated chapter citations fall within ${Math.max(1, Math.round(spanDays))} days of a ${repoSpanYears}+ year repository.`;
      warnings.push(temporalConcentrationWarning);
    }
  }

  const researchPassed = verifiedDiscoveries.length >= 1 && hasLimitations;
  checks.push({
    dimension: 'research',
    passed: researchPassed,
    summary: temporalConcentrationWarning
      ? temporalConcentrationWarning
      : researchPassed
        ? `${verifiedDiscoveries.length} evidence-backed discoveries with ${catalog.understanding.researchLimitations.length} documented research limitations.`
        : 'Insufficient verified discoveries or undocumented research limitations.',
  });
  if (!researchPassed) {
    warnings.push('Book has fewer than 1 strong/verified discovery or lacks explicit research limitations.');
  }

  // 2. Technical Accuracy & Mechanism Depth:
  // Grounded in concrete modules, manifest, docs, PRs, commits, releases, and Stage 4 Knowledge Units.
  const sourcesInvestigated = catalog.understanding.researchCoverage?.sourcesInvestigated ?? [];
  const technicalEvidenceCount = catalog.discoveries.reduce(
    (acc, d) =>
      acc +
      d.evidence.filter((e) =>
        ['manifest', 'doc', 'directory', 'pull_request', 'commit', 'release'].includes(e.sourceType)
      ).length,
    0
  );
  const knowledgeDiscoveries = catalog.discoveries.filter((d) => Boolean(d.knowledgeUnitMeta));
  const distinctQuestionsCovered = new Set(
    knowledgeDiscoveries.map((d) => d.knowledgeUnitMeta!.benchmarkQuestion)
  ).size;

  // P0 Grounding & Diagram Hygiene Checks:
  // 1. Flag runtime architectureFlow steps that leak test/fixture paths (e.g., `test/app.js`).
  const leakedTestFlowStep = edition.pages
    .filter((p) => Boolean(p.chapterId))
    .flatMap((p) => p.architectureFlow ?? [])
    .find((step) => isTestOrFixturePath(step.replace(/[`'"]/g, '').trim()));

  // 2. Validate any compiled ArchitectureDiagramIR attached to pages.
  const diagramPages = edition.pages.filter((p) => Boolean(p.diagram));
  const invalidDiagramError = diagramPages
    .map((p) => validateArchitectureDiagramIR(p.diagram!))
    .find((res) => !res.valid)?.errors[0];

  // 3. Catch overly shallow books (e.g., <=2 chapters, <650 words, 0 diagrams, 0 internal file citations)
  // so a superficial README-only summary cannot score 100/100.
  const chapterContentPages = edition.pages.filter(
    (p) => Boolean(p.chapterId) && p.layout !== 'chapter-opening'
  );
  const chapterWordCount = chapterContentPages
    .flatMap((p) => [
      resolveLocalizedText(p.headline),
      resolveLocalizedText(p.lead),
      ...(p.body ?? []).map((b) => resolveLocalizedText(b)),
    ])
    .join(' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  const distinctInternalChapterFiles = new Set(
    chapterContentPages
      .flatMap((p) => p.evidence)
      .filter((ev) => /\/blob\/[^/]+\/.+/.test(ev.url) && !/readme\.md/i.test(ev.url))
      .map((ev) => ev.url.replace(/#L\d+(?:-L\d+)?$/, ''))
  ).size;

  const isSuperficialShallowBook =
    edition.chapters.length <= 2 &&
    chapterWordCount < 650 &&
    diagramPages.length === 0 &&
    distinctInternalChapterFiles === 0;

  if (knowledgeDiscoveries.length > 0 && diagramPages.length === 0) {
    warnings.push(
      'Source modules were analyzed into Knowledge Units, but no compiled ArchitectureDiagramIR was attached.'
    );
  }

  const baseTechnicalPassed =
    knowledgeDiscoveries.length > 0
      ? distinctQuestionsCovered >= 2 && technicalEvidenceCount >= 2
      : technicalEvidenceCount >= 2;

  const technicalPassed =
    baseTechnicalPassed &&
    !leakedTestFlowStep &&
    !invalidDiagramError &&
    !isSuperficialShallowBook;

  checks.push({
    dimension: 'technical',
    passed: technicalPassed,
    summary: leakedTestFlowStep
      ? `Runtime architecture flow leaked a test/fixture path ("${leakedTestFlowStep}").`
      : invalidDiagramError
        ? `Compiled architecture diagram failed deterministic validation: ${invalidDiagramError}`
        : isSuperficialShallowBook
          ? `Book is too shallow for full technical approval (${edition.chapters.length} chapter(s), ${chapterWordCount} words, 0 diagrams, 0 internal source file citations).`
          : technicalPassed
            ? knowledgeDiscoveries.length > 0
              ? `${distinctQuestionsCovered}/7 comprehension benchmark questions backed by ${technicalEvidenceCount} verified technical artifacts${diagramPages.length > 0 ? ` and ${diagramPages.length} validated diagram(s)` : ''}.`
              : `${technicalEvidenceCount} technical artifacts cited across ${sourcesInvestigated.length || 'multiple'} investigated sources${diagramPages.length > 0 ? ` with ${diagramPages.length} validated diagram(s)` : ''}.`
            : 'Limited technical mechanism grounding; relies mostly on high-level metadata.',
  });
  if (!technicalPassed) {
    warnings.push(
      leakedTestFlowStep
        ? `Technical check flagged test/fixture path "${leakedTestFlowStep}" inside a runtime flow.`
        : invalidDiagramError
          ? `Technical check flagged invalid compiled diagram: ${invalidDiagramError}`
          : isSuperficialShallowBook
            ? 'Technical check flagged superficial book depth (<=2 chapters, <650 words, 0 diagrams, 0 internal file links).'
            : 'Technical grounding is thin — insufficient verified mechanisms or technical artifacts.'
    );
  }

  // 3. Educational & Didactic Quality:
  // Reader Orientation + TOC + structured chapters + zero hollow stub chapters + zero boilerplate titles.
  const hasOrientation = edition.pages.some((p) => p.layout === 'reader-orientation');
  const hasToc = edition.pages.some((p) => p.layout === 'table-of-contents');
  const hasChapters = edition.chapters.length >= 1;

  const hollowChapters = edition.chapters.filter((ch) => {
    const chPages = edition.pages.filter(
      (p) => p.chapterId === ch.id && p.layout !== 'chapter-opening'
    );
    const proseLen = chPages
      .flatMap((p) => [
        resolveLocalizedText(p.lead),
        ...(p.body ?? []).map((b) => resolveLocalizedText(b)),
        ...(p.timelineEvents ?? []).map((t) => resolveLocalizedText(t.detail)),
        ...(p.discussions ?? []).map((d) => d.originalQuote),
        p.decision ? resolveLocalizedText(p.decision.context) : '',
        p.decision ? resolveLocalizedText(p.decision.outcome) : '',
        p.evolution ? resolveLocalizedText(p.evolution.beforeText) : '',
        p.evolution ? resolveLocalizedText(p.evolution.afterText) : '',
        p.evolution ? resolveLocalizedText(p.evolution.whyItChanged) : '',
      ])
      .join(' ')
      .trim().length;
    return chPages.length === 0 || proseLen < 90;
  });

  const boilerplateChapter = edition.chapters.find((ch) =>
    GENERIC_CHAPTER_BOILERPLATE_REGEX.test(resolveLocalizedText(ch.title).trim())
  );

  const educationalPassed =
    hasOrientation &&
    hasToc &&
    hasChapters &&
    hollowChapters.length === 0 &&
    !boilerplateChapter;
  checks.push({
    dimension: 'educational',
    passed: educationalPassed,
    summary: educationalPassed
      ? `Includes Reader Orientation, TOC, and ${edition.chapters.length} substantive, non-boilerplate chapters.`
      : hollowChapters.length > 0
        ? `${hollowChapters.length} chapter(s) lack substantive technical prose (< 90 chars).`
        : boilerplateChapter
          ? `Generic boilerplate chapter title detected: "${resolveLocalizedText(boilerplateChapter.title)}".`
          : 'Missing Reader Orientation, Table of Contents, or structured chapters.',
  });
  if (!educationalPassed) {
    warnings.push(
      hollowChapters.length > 0
        ? `Educational check flagged ${hollowChapters.length} hollow/under-explained chapter(s).`
        : boilerplateChapter
          ? `Educational check flagged boilerplate chapter title "${resolveLocalizedText(boilerplateChapter.title)}".`
          : 'Educational check flagged missing Orientation, TOC, or chapters.'
    );
  }

  // 4. Editorial Quality: distinct chapter titles + zero generic filler + zero >40% evidence overlap across chapters
  const chapterTitles = edition.chapters.map((c) => resolveLocalizedText(c.title).trim().toLowerCase());
  const uniqueTitles = new Set(chapterTitles);
  const allProse = edition.pages
    .flatMap((p) => [
      resolveLocalizedText(p.headline),
      resolveLocalizedText(p.lead),
      ...(p.body ?? []).map((b) => resolveLocalizedText(b)),
    ])
    .join(' ');
  const matchedFiller = GENERIC_FILLER_PATTERNS.find((rx) => rx.test(allProse));

  // Domain coherence check: flag Compiler/Rendering chapter titles when repo has no UI/compiler signals
  const hasUiOrCompilerContext =
    /react|vue|svelte|angular|next\.js|compiler|renderer|dom|tsx|jsx|css|html/i.test(
      `${(catalog.understanding.topLevelModules ?? []).join(' ')} ${catalog.understanding.documentedPurpose ?? ''} ${catalog.discoveries.map((d) => d.discoverySummary).join(' ')}`
    );
  const domainMismatchTitle = !hasUiOrCompilerContext
    ? edition.chapters.find((c) =>
        /compiler & rendering|compilador & renderiza/i.test(resolveLocalizedText(c.title))
      )
    : undefined;

  // Truncated headlines check (>= 3 chapter pages truncated with ellipsis)
  const truncatedHeadlinesCount = edition.pages.filter(
    (p) => Boolean(p.chapterId) && /…$|\.\.\.$/.test(resolveLocalizedText(p.headline).trim())
  ).length;

  // PT-BR engine glue leak check (ANTI-03 parity inside Quality Gate)
  const ptBrGlueLeakRegex =
    /\b(What Remains Unknown:|Direct Evidence:|followed commit [a-f0-9]+|chronological sequence, not proven direct causation|Static inspection of \d+ core file|Extracted \d+ architectural section)\b/i;
  const ptBrProse = edition.pages
    .flatMap((p) => [
      resolveLocalizedText(p.headline, 'pt-BR'),
      resolveLocalizedText(p.lead, 'pt-BR'),
      ...(p.body ?? []).map((b) => resolveLocalizedText(b, 'pt-BR')),
    ])
    .join(' ');
  const hasPtBrGlueLeak = ptBrGlueLeakRegex.test(ptBrProse);

  // Cross-chapter evidence overlap check (prevents 1 PR wave from spawning 4 redundant chapters;
  // distinct KnowledgeUnit chapters answering different Q1..Q7 questions may legitimately cite the same entrypoint).
  const knowledgeChapterIds = new Set(
    catalog.discoveries
      .filter((d) => Boolean(d.knowledgeUnitMeta))
      .map((d) => `ch-${d.id.toLowerCase()}`)
  );
  const chapterEvidenceSets = edition.chapters.map((ch) => {
    const urls = new Set(
      edition.pages
        .filter((p) => p.chapterId === ch.id && p.layout !== 'chapter-opening')
        .flatMap((p) => p.evidence)
        .filter((ev) => ev.kind !== 'repository')
        .map((ev) => ev.url)
    );
    return { chapterId: ch.id, chapterNumber: ch.number, urls };
  });

  let overlappingPair: string | null = null;
  for (let i = 0; i < chapterEvidenceSets.length; i++) {
    for (let j = i + 1; j < chapterEvidenceSets.length; j++) {
      const a = chapterEvidenceSets[i];
      const b = chapterEvidenceSets[j];
      if (knowledgeChapterIds.has(a.chapterId) && knowledgeChapterIds.has(b.chapterId)) continue;
      const minSize = Math.min(a.urls.size, b.urls.size);
      if (minSize === 0) continue;
      let shared = 0;
      for (const u of a.urls) {
        if (b.urls.has(u)) shared += 1;
      }
      if (shared / minSize > 0.4) {
        overlappingPair = `Ch.${a.chapterNumber} & Ch.${b.chapterNumber} (${shared}/${minSize} shared sources)`;
        break;
      }
    }
    if (overlappingPair) break;
  }

  const editorialPassed =
    uniqueTitles.size === chapterTitles.length &&
    !matchedFiller &&
    !overlappingPair &&
    !domainMismatchTitle &&
    !hasPtBrGlueLeak &&
    truncatedHeadlinesCount < 3;
  checks.push({
    dimension: 'editorial',
    passed: editorialPassed,
    summary: editorialPassed
      ? `${edition.chapters.length} distinct, domain-coherent, non-overlapping chapters with zero generic filler or PT-BR glue leaks.`
      : domainMismatchTitle
        ? `Domain coherence mismatch: "${resolveLocalizedText(domainMismatchTitle.title)}" lacks UI/compiler evidence in repository.`
        : hasPtBrGlueLeak
          ? 'Detected untranslated English engine glue leaking into PT-BR reading pages (ANTI-03).'
          : truncatedHeadlinesCount >= 3
            ? `${truncatedHeadlinesCount} chapter page headlines were truncated with ellipsis.`
            : overlappingPair
              ? `Cross-chapter evidence overlap detected: ${overlappingPair}.`
              : matchedFiller
                ? 'Detected generic metadata filler language that should be replaced with specific evidence.'
                : 'Duplicate chapter titles detected.',
  });
  if (!editorialPassed) {
    warnings.push(
      domainMismatchTitle
        ? `Editorial check flagged domain mismatch on chapter "${resolveLocalizedText(domainMismatchTitle.title)}".`
        : hasPtBrGlueLeak
          ? 'Editorial check flagged English engine glue leaking into PT-BR prose.'
          : truncatedHeadlinesCount >= 3
            ? `Editorial check flagged ${truncatedHeadlinesCount} truncated page headlines.`
            : overlappingPair
              ? `Editorial check flagged redundant chapter evidence overlap (${overlappingPair}).`
              : 'Editorial check flagged duplicate chapter titles or generic filler text.'
    );
  }

  // 5. Traceability: valid HTTPS source URLs + Reference Index page
  const allRefs = edition.pages.flatMap((p) => p.evidence);
  const invalidRefs = allRefs.filter((ref) => !/^https:\/\/github\.com\//i.test(ref.url));
  const hasReferenceIndex = edition.pages.some((p) => p.layout === 'reference-index');
  const traceabilityPassed = allRefs.length > 0 && invalidRefs.length === 0 && hasReferenceIndex;
  checks.push({
    dimension: 'traceability',
    passed: traceabilityPassed,
    summary: traceabilityPassed
      ? `${allRefs.length} verified GitHub source references indexed with valid URLs.`
      : `${invalidRefs.length} non-GitHub or invalid references found, or Reference Index missing.`,
  });

  const passedCount = checks.filter((c) => c.passed).length;
  const score = Math.round((passedCount / checks.length) * 100);

  return {
    passed: passedCount === checks.length,
    score,
    evaluatedAt: new Date().toISOString(),
    latestEvidenceDate: catalog.understanding.researchCoverage?.latestEvidenceDate,
    checks,
    warnings,
  };
}
