import type {
  BookEditorialPlan,
  DiscoveryItem,
  EditorialDiscoveryCatalog,
  PlannedChapter,
} from '../../src/types/editorial';
import type { LocalizedText, ReadingPerspective } from '../../src/types/storybook';

const lt = (text: string): LocalizedText => ({ default: text });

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

  // Order narratively: Origins first (if present), then strongest core arcs (max 5 chapters to prevent bloat)
  const origin = ranked.find((d) => d.category === 'origins');
  const corePool = ranked.filter((d) => d.id !== origin?.id);

  // Deduplicate by keeping top distinct stories (max 4 core + 1 origin = 5 cohesive chapters)
  const selected: DiscoveryItem[] = [];
  if (origin) selected.push(origin);
  for (const item of corePool) {
    if (selected.length >= 5) break;
    selected.push(item);
  }

  const selectedIds = new Set(selected.map((d) => d.id));
  const omittedDiscoveryIds = catalog.discoveries
    .filter((d) => !selectedIds.has(d.id))
    .map((d) => d.id);

  const chapters: PlannedChapter[] = selected.map((discovery, idx) => {
    const supporting = discovery.relatedDiscoveryIds.filter((id) => !selectedIds.has(id));
    const perspectiveAngle = discovery.perspectiveRelevance[perspective].angle;
    return {
      id: `ch-${discovery.id.toLowerCase()}`,
      number: String(idx + 1).padStart(2, '0'),
      title: lt(discovery.title),
      introduction: lt(
        perspective === 'developer'
          ? `${discovery.editorialHypothesis} Developer lens: ${perspectiveAngle}`
          : `${discovery.editorialHypothesis} Product lens: ${perspectiveAngle}`
      ),
      period,
      format: discovery.chapterPotential.format,
      primaryDiscoveryId: discovery.id,
      supportingDiscoveryIds: supporting,
      perspective,
      readerTakeaway: lt(discovery.chapterPotential.readerTakeaway),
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
