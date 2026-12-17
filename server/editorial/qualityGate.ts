import type {
  BookQualityCheckItem,
  BookQualityReport,
  EditorialDiscoveryCatalog,
} from '../../src/types/editorial';
import { resolveLocalizedText, type PerspectiveEdition } from '../../src/types/storybook';

const GENERIC_FILLER_PATTERNS = [
  /has attracted significant community interest/i,
  /the project has evolved over time/i,
  /the community has played an important role/i,
  /has received many contributions/i,
];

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

  // 1. Research Quality: grounded discoveries + explicit limitations
  const verifiedDiscoveries = catalog.discoveries.filter(
    (d) => d.scores.evidenceStrength >= 3 && d.status !== 'rejected'
  );
  const hasLimitations = catalog.understanding.researchLimitations.length > 0;
  const researchPassed = verifiedDiscoveries.length >= 1 && hasLimitations;
  checks.push({
    dimension: 'research',
    passed: researchPassed,
    summary: researchPassed
      ? `${verifiedDiscoveries.length} evidence-backed discoveries with ${catalog.understanding.researchLimitations.length} documented research limitations.`
      : 'Insufficient verified discoveries or undocumented research limitations.',
  });
  if (!researchPassed) {
    warnings.push('Book has fewer than 1 strong/verified discovery or lacks explicit research limitations.');
  }

  // 2. Technical Accuracy: grounded in concrete modules, manifest, docs, PRs, commits, or releases
  const sourcesInvestigated = catalog.understanding.researchCoverage?.sourcesInvestigated ?? [];
  const technicalEvidenceCount = catalog.discoveries.reduce(
    (acc, d) =>
      acc +
      d.evidence.filter((e) =>
        ['manifest', 'doc', 'directory', 'pull_request', 'commit', 'release'].includes(e.sourceType)
      ).length,
    0
  );
  const technicalPassed = technicalEvidenceCount >= 2;
  checks.push({
    dimension: 'technical',
    passed: technicalPassed,
    summary: technicalPassed
      ? `${technicalEvidenceCount} technical artifacts cited across ${sourcesInvestigated.length || 'multiple'} investigated sources.`
      : 'Limited technical source grounding; relies mostly on high-level metadata.',
  });
  if (!technicalPassed) {
    warnings.push('Technical grounding is thin — consider adding a GITHUB_TOKEN or inspecting a repo with docs/PRs.');
  }

  // 3. Educational Quality: Reader Orientation + Table of Contents + structured chapters
  const hasOrientation = edition.pages.some((p) => p.layout === 'reader-orientation');
  const hasToc = edition.pages.some((p) => p.layout === 'table-of-contents');
  const hasChapters = edition.chapters.length >= 1;
  const educationalPassed = hasOrientation && hasToc && hasChapters;
  checks.push({
    dimension: 'educational',
    passed: educationalPassed,
    summary: educationalPassed
      ? `Includes Reader Orientation, Table of Contents, and ${edition.chapters.length} structured chapters.`
      : 'Missing Reader Orientation, Table of Contents, or structured chapters.',
  });

  // 4. Editorial Quality: distinct chapter titles + zero generic filler sentences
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
  const editorialPassed = uniqueTitles.size === chapterTitles.length && !matchedFiller;
  checks.push({
    dimension: 'editorial',
    passed: editorialPassed,
    summary: editorialPassed
      ? `${edition.chapters.length} distinct chapters with zero generic filler clichés.`
      : matchedFiller
        ? 'Detected generic metadata filler language that should be replaced with specific evidence.'
        : 'Duplicate chapter titles detected.',
  });
  if (!editorialPassed) {
    warnings.push('Editorial check flagged duplicate chapter titles or generic filler text.');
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
