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

    if (itemUrls.length > 0) {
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
