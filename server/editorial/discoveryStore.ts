import fs from 'node:fs';
import path from 'node:path';
import type {
  ChapterRecommendationShort,
  DiscoveryCategory,
  DiscoveryEntity,
  DiscoveryItem,
  DiscoveryStatus,
  PlacementRecommendation,
} from '../../src/types/editorial';

const DEFAULT_DISCOVERIES_DIR = path.resolve(process.cwd(), '.cache', 'discoveries');
const DISCOVERY_ID_REGEX = /^DISC-\d{3,}$/;

function mapCategories(category: DiscoveryCategory): string[] {
  switch (category) {
    case 'architectural_evolution':
      return ['architecture', 'engineering'];
    case 'engineering_challenges':
      return ['engineering', 'reliability'];
    case 'feature_histories':
      return ['feature-evolution', 'product'];
    case 'technical_decisions':
      return ['architecture', 'decisions'];
    case 'product_evolution':
      return ['product', 'feature-evolution'];
    case 'community_collaboration':
      return ['community', 'collaboration'];
    case 'hidden_patterns':
      return ['architecture', 'hidden-patterns'];
    case 'origins':
    default:
      return ['origins', 'architecture'];
  }
}

function mapChapterRecommendation(
  placement: PlacementRecommendation
): ChapterRecommendationShort {
  switch (placement) {
    case 'standalone-chapter':
      return 'standalone';
    case 'chapter-section':
      return 'section';
    case 'editorial-feature':
      return 'feature';
    case 'supporting-timeline':
      return 'timeline';
    case 'technical-sidebar':
      return 'sidebar';
    case 'needs-more-research':
    default:
      return 'needs-research';
  }
}

export function toDiscoveryEntity(
  repoFullName: string,
  item: DiscoveryItem,
  nowIso = new Date().toISOString()
): DiscoveryEntity {
  return {
    discovery_id: item.id,
    repo_full_name: repoFullName,
    title: item.title,
    status: item.status,
    hypothesis: item.editorialHypothesis,
    categories: mapCategories(item.category),
    perspectives: {
      developer: item.perspectiveRelevance.developer.relevant,
      product_business: item.perspectiveRelevance.product.relevant,
    },
    scores: {
      historical_significance: item.scores.historicalSignificance,
      technical_depth: item.scores.technicalOrProductDepth,
      evidence_strength: item.scores.evidenceStrength,
      narrative_potential: item.scores.narrativePotential,
      reader_value: item.scores.readerValue,
      originality: item.scores.originality,
      research_potential: item.scores.researchPotential,
      total: item.scores.total,
      classification: item.scores.classification,
    },
    evidence: item.evidence,
    research_gaps: item.researchGaps,
    related_discoveries: item.relatedDiscoveryIds,
    chapter_recommendation: mapChapterRecommendation(item.chapterPotential.placement),
    approved_for_writing: item.status === 'chapter_ready',
    created_at: nowIso,
    updated_at: nowIso,
  };
}

function safeRepoFolder(owner: string, repo: string): string {
  const clean = `${owner}__${repo}`.toLowerCase().replace(/[^a-z0-9._-]/g, '_');
  if (clean.includes('..')) {
    throw new Error('Invalid repository identifier for discovery store.');
  }
  return clean;
}

export interface DiscoveryEntityPatch {
  status?: DiscoveryStatus;
  approved_for_writing?: boolean;
  chapter_recommendation?: ChapterRecommendationShort;
}

/**
 * Persists each Discovery as an independent JSON entity file:
 *   .cache/discoveries/<owner>__<repo>/DISC-001.json
 *   .cache/discoveries/<owner>__<repo>/DISC-002.json
 */
export class DiscoveryEntityStore {
  private readonly baseDir: string;

  constructor(baseDir = DEFAULT_DISCOVERIES_DIR) {
    this.baseDir = path.resolve(baseDir);
  }

  private repoDir(owner: string, repo: string): string {
    return path.join(this.baseDir, safeRepoFolder(owner, repo));
  }

  private entityFilePath(owner: string, repo: string, discoveryId: string): string {
    if (!DISCOVERY_ID_REGEX.test(discoveryId)) {
      throw new Error(`Invalid discovery_id format: ${discoveryId}`);
    }
    return path.join(this.repoDir(owner, repo), `${discoveryId}.json`);
  }

  saveAll(owner: string, repo: string, items: DiscoveryItem[]): DiscoveryEntity[] {
    const dir = this.repoDir(owner, repo);
    fs.mkdirSync(dir, { recursive: true });
    const repoFullName = `${owner}/${repo}`;
    const now = new Date().toISOString();

    const saved: DiscoveryEntity[] = [];
    for (const item of items) {
      const target = this.entityFilePath(owner, repo, item.id);
      let existing: DiscoveryEntity | null = null;
      if (fs.existsSync(target)) {
        try {
          existing = JSON.parse(fs.readFileSync(target, 'utf8')) as DiscoveryEntity;
        } catch {
          existing = null;
        }
      }

      const entity = toDiscoveryEntity(repoFullName, item, now);
      if (existing) {
        entity.created_at = existing.created_at;
        // Preserve manual editorial approval flag if previously set
        entity.approved_for_writing = existing.approved_for_writing;
      }

      fs.writeFileSync(target, `${JSON.stringify(entity, null, 2)}\n`, 'utf8');
      saved.push(entity);
    }

    return saved;
  }

  list(owner: string, repo: string): DiscoveryEntity[] {
    const dir = this.repoDir(owner, repo);
    if (!fs.existsSync(dir)) return [];

    const entities: DiscoveryEntity[] = [];
    for (const file of fs.readdirSync(dir)) {
      if (!file.endsWith('.json')) continue;
      try {
        const parsed = JSON.parse(
          fs.readFileSync(path.join(dir, file), 'utf8')
        ) as DiscoveryEntity;
        if (parsed?.discovery_id) {
          entities.push(parsed);
        }
      } catch {
        // Skip malformed files
      }
    }

    entities.sort((a, b) => a.discovery_id.localeCompare(b.discovery_id));
    return entities;
  }

  getById(owner: string, repo: string, discoveryId: string): DiscoveryEntity | null {
    const target = this.entityFilePath(owner, repo, discoveryId);
    if (!fs.existsSync(target)) return null;
    try {
      return JSON.parse(fs.readFileSync(target, 'utf8')) as DiscoveryEntity;
    } catch {
      return null;
    }
  }

  update(
    owner: string,
    repo: string,
    discoveryId: string,
    patch: DiscoveryEntityPatch
  ): DiscoveryEntity | null {
    const existing = this.getById(owner, repo, discoveryId);
    if (!existing) return null;

    const updated: DiscoveryEntity = {
      ...existing,
      status: patch.status ?? existing.status,
      approved_for_writing:
        typeof patch.approved_for_writing === 'boolean'
          ? patch.approved_for_writing
          : existing.approved_for_writing,
      chapter_recommendation:
        patch.chapter_recommendation ?? existing.chapter_recommendation,
      updated_at: new Date().toISOString(),
    };

    const target = this.entityFilePath(owner, repo, discoveryId);
    fs.writeFileSync(target, `${JSON.stringify(updated, null, 2)}\n`, 'utf8');
    return updated;
  }
}
