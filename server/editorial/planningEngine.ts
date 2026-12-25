import { bilingual } from '../../src/lib/i18n';
import type {
  BookEditorialPlan,
  DiscoveryItem,
  EditorialDiscoveryCatalog,
  PlannedChapter,
} from '../../src/types/editorial';
import type { ReadingPerspective } from '../../src/types/storybook';
import { bilingualEditorial, translateEditorialStringToPtBr } from './ptBrEditorial';

/**
 * Editorial Planning Engine (Level 3 Intelligence).
 * Takes the Discovery Catalog and decides WHICH discoveries deserve standalone chapters,
 * WHICH should be merged as supporting context, and in WHAT narrative order —
 * producing distinct, coherent book structures for Developer vs. Product / Business.
 */
export function buildEditorialBookPlan(
  catalog: EditorialDiscoveryCatalog,
  perspective: ReadingPerspective,
  period: string
): BookEditorialPlan {
  // Only consider discoveries that passed Evidence Verification or higher
  const eligible = catalog.discoveries.filter(
    (d) =>
      d.status === 'chapter_ready' ||
      d.status === 'editorial_approved' ||
      d.status === 'evidence_verified'
  );

  // Rank discoveries by perspective-specific relevance + editorial total score
  const ranked = [...eligible].sort((a, b) => {
    const aRel = a.perspectiveRelevance[perspective].score;
    const bRel = b.perspectiveRelevance[perspective].score;
    const aWeighted = a.scores.total + aRel * 3;
    const bWeighted = b.scores.total + bRel * 3;
    return bWeighted - aWeighted;
  });

  // Order narratively: Origins first (if present), then all non-overlapping verified core arcs.
  // Chapter count scales dynamically with verified evidence volume (safety ceiling: 12 chapters
  // so small repos stay compact and rich multi-year repos produce fuller, multi-chapter books).
  const MAX_DYNAMIC_CHAPTERS = 12;
  const origin = ranked.find((d) => d.category === 'origins');
  const corePool = ranked.filter((d) => d.id !== origin?.id);

  // Deduplicate by keeping distinct stories; reject any candidate whose cited evidence overlaps
  // > 40% with an already selected chapter (attaching it as a supporting discovery instead).
  const selected: DiscoveryItem[] = [];
  const supportingByPrimary = new Map<string, string[]>();
  const claimedUrlsByChapter: Array<{ primaryId: string; urls: Set<string> }> = [];

  const registerSelected = (item: DiscoveryItem) => {
    selected.push(item);
    supportingByPrimary.set(item.id, []);
    claimedUrlsByChapter.push({
      primaryId: item.id,
      urls: new Set(item.evidence.map((e) => e.url).filter(Boolean)),
    });
  };

  if (origin) registerSelected(origin);

  for (const item of corePool) {
    if (selected.length >= MAX_DYNAMIC_CHAPTERS) break;

    const itemUrls = Array.from(new Set(item.evidence.map((e) => e.url).filter(Boolean)));
    let overlappingPrimaryId: string | null = null;

    if (itemUrls.length > 0 && !item.knowledgeUnitMeta) {
      for (const existing of claimedUrlsByChapter) {
        const sharedCount = itemUrls.filter((u) => existing.urls.has(u)).length;
        const overlapRatio = sharedCount / itemUrls.length;
        if (overlapRatio > 0.4) {
          overlappingPrimaryId = existing.primaryId;
          break;
        }
      }
    }

    if (overlappingPrimaryId) {
      supportingByPrimary.get(overlappingPrimaryId)?.push(item.id);
      continue;
    }

    registerSelected(item);
  }

  // Causal Narrative Ordering:
  // Origins (0) -> Architecture/Subsystems (1) -> ADR Evolution & Core Mechanisms (2)
  // -> Challenges/Incidents/Security (3) -> Deletion/Pruning & Rejected Proposals (4)
  // -> Observability/Releases/Reviews/Stewardship (5).
  // Guarantees "Problem -> Attempt -> Removal/Simplification" instead of inverted causality.
  // Adaptive Prerequisite-Driven Ordering (Stage 5):
  // When KnowledgeGraph units exist, order by conceptual prerequisites:
  //   Origins (if any, 0) -> Q1 Request/Entrypoint Surface (1) -> Q2 Execution Flows (2)
  //   -> Q4 Data Transformations (3) -> Q3 Validation & Invariants (4) -> Q6 Test Guarantees (5)
  //   -> Q5 Architectural Decisions & ADRs / Domain Mechanisms (6)
  //   -> Engineering Challenges / Sync / Security (7) -> Deletion / Pruning (8)
  //   -> Q7 Runtime Boundaries & Releases (9).
  const QUESTION_STAGE: Record<'Q1' | 'Q2' | 'Q3' | 'Q4' | 'Q5' | 'Q6' | 'Q7', number> = {
    Q1: 1,
    Q2: 2,
    Q4: 3,
    Q3: 4,
    Q6: 5,
    Q5: 6,
    Q7: 9,
  };

  const narrativeStage = (d: DiscoveryItem): number => {
    if (d.category === 'origins') return 0;
    if (d.knowledgeUnitMeta) return QUESTION_STAGE[d.knowledgeUnitMeta.benchmarkQuestion];
    if (d.mechanismDossier?.kind === 'orchestration_pipeline') return 2;
    if (d.mechanismDossier?.kind === 'documented_architecture') return 6;
    if (d.mechanismDossier?.kind === 'subsystem_mechanism') return 3;
    const t = d.title.toLowerCase();
    if (
      /subsystem architecture|dependencies & module|layered architecture|scaffolding & opinionated|specification contract|skills & plugin registry|curated library/i.test(
        t
      )
    ) {
      return 3;
    }
    if (/adr-driven|retrieval, hybrid search|ingestion, editorial pipeline|extensibility|core runtime/i.test(t)) {
      return 6;
    }
    if (
      d.category === 'engineering_challenges' ||
      /state sync|performance|security|incidents|regressions/i.test(t)
    ) {
      return 7;
    }
    if (/deletion as a feature|never shipped|rejected/i.test(t)) {
      return 8;
    }
    return 9;
  };

  selected.sort((a, b) => narrativeStage(a) - narrativeStage(b));

  const selectedIds = new Set(selected.map((d) => d.id));
  const omittedDiscoveryIds = catalog.discoveries
    .filter((d) => !selectedIds.has(d.id))
    .map((d) => d.id);

  const chapters: PlannedChapter[] = selected.map((discovery, idx) => {
    const mergedSupporting = Array.from(
      new Set([
        ...discovery.relatedDiscoveryIds.filter((id) => !selectedIds.has(id)),
        ...(supportingByPrimary.get(discovery.id) ?? []),
      ])
    );
    const perspectiveAngle = discovery.perspectiveRelevance[perspective].angle;
    // Extract trailing "(YYYY–YYYY)" span from discovery title so TOC never prints "(2025–2026) (2024–2026)"
    const spanMatch = discovery.title.match(/\s*\((\d{4}[–-]\d{4})\)\s*$/);
    const cleanTitle = spanMatch ? discovery.title.slice(0, spanMatch.index).trim() : discovery.title;
    const chapterPeriod = spanMatch ? spanMatch[1] : period;
    const ptHypothesis = translateEditorialStringToPtBr(discovery.editorialHypothesis);
    const ptAngle = translateEditorialStringToPtBr(perspectiveAngle);
    return {
      id: `ch-${discovery.id.toLowerCase()}`,
      number: String(idx + 1).padStart(2, '0'),
      title: bilingualEditorial(cleanTitle),
      introduction:
        perspective === 'developer'
          ? bilingual(
              `${discovery.editorialHypothesis} Developer lens: ${perspectiveAngle}`,
              `${ptHypothesis} Visão Developer: ${ptAngle}`
            )
          : bilingual(
              `${discovery.editorialHypothesis} Product lens: ${perspectiveAngle}`,
              `${ptHypothesis} Visão Produto: ${ptAngle}`
            ),
      period: chapterPeriod,
      format: discovery.chapterPotential.format,
      primaryDiscoveryId: discovery.id,
      supportingDiscoveryIds: mergedSupporting,
      perspective,
      readerTakeaway: bilingualEditorial(discovery.chapterPotential.readerTakeaway),
    };
  });

  return {
    repoFullName: catalog.repoFullName,
    perspective,
    chapters,
    omittedDiscoveryIds,
    editorialRationale:
      `Selected ${chapters.length} verified discoveries out of ${catalog.discoveries.length} candidates for the ${perspective === 'developer' ? 'Developer' : 'Product / Business'} edition, omitting weak or overlapping items.`,
  };
}
