import type { LocalizedText, ReadingPerspective } from './storybook';

export type DiscoveryStatus =
  | 'candidate'
  | 'investigating'
  | 'evidence_verified'
  | 'editorial_approved'
  | 'chapter_ready'
  | 'rejected';

export type DiscoveryCategory =
  | 'origins'
  | 'architectural_evolution'
  | 'engineering_challenges'
  | 'feature_histories'
  | 'technical_decisions'
  | 'product_evolution'
  | 'community_collaboration'
  | 'hidden_patterns';

export type DiscoveryEvidenceRole = 'direct' | 'supporting' | 'inferred';

export type EditorialClassificationTier =
  | 'Exceptional'
  | 'Strong'
  | 'Promising'
  | 'Weak'
  | 'Reject';

export type ChapterFormat =
  | 'historical-narrative'
  | 'architectural-investigation'
  | 'technical-deep-dive'
  | 'feature-evolution'
  | 'engineering-case-study'
  | 'decision-analysis'
  | 'timeline'
  | 'community-history'
  | 'problem-solution'
  | 'comparative-evolution';

export type PlacementRecommendation =
  | 'standalone-chapter'
  | 'chapter-section'
  | 'editorial-feature'
  | 'supporting-timeline'
  | 'technical-sidebar'
  | 'needs-more-research';

export interface DiscoveryEvidenceItem {
  id: string;
  sourceType:
    | 'readme'
    | 'directory'
    | 'manifest'
    | 'doc'
    | 'pull_request'
    | 'issue'
    | 'commit'
    | 'release'
    | 'contributor';
  identifier: string;
  url: string;
  date?: string;
  lineRange?: { start: number; end: number };
  author?: string;
  summary: string;
  role: DiscoveryEvidenceRole;
  proves: string;
  doesNotProve: string;
}

export interface EditorialScorecard {
  historicalSignificance: number; // 0..5
  technicalOrProductDepth: number; // 0..5
  evidenceStrength: number; // 0..5 (critical eligibility gate)
  narrativePotential: number; // 0..5
  readerValue: number; // 0..5
  originality: number; // 0..5
  researchPotential: number; // 0..5
  total: number; // 0..35
  classification: EditorialClassificationTier;
}

export interface MechanismDossierSummary {
  kind: 'orchestration_pipeline' | 'subsystem_mechanism' | 'documented_architecture';
  confidence: 'verified_call_flow' | 'verified_structural' | 'documented_architecture';
  files: string[];
  keySymbols: string[];
  externalDeps: string[];
  pairedTests: string[];
  verifiedFlowSteps: string[];
  detailsEn: string[];
  detailsPt: string[];
  runtimeLimitations: string[];
}

export interface DiscoveryItem {
  id: string;
  title: string;
  category: DiscoveryCategory;
  status: DiscoveryStatus;
  rejectionReason?: string;
  editorialHypothesis: string;
  discoverySummary: string;
  whyItMatters: string;
  evidence: DiscoveryEvidenceItem[];
  evidenceLimitations: string[];
  scores: EditorialScorecard;
  perspectiveRelevance: {
    developer: { relevant: boolean; angle: string; score: number };
    product: { relevant: boolean; angle: string; score: number };
  };
  researchGaps: string[];
  recommendedResearch: string[];
  chapterPotential: {
    format: ChapterFormat;
    placement: PlacementRecommendation;
    outline: string[];
    readerTakeaway: string;
  };
  relatedDiscoveryIds: string[];
  /** Optional 3-level code/architecture mechanism dossier powering mechanism-first chapters. */
  mechanismDossier?: MechanismDossierSummary;
  /** Optional Stage 4 Knowledge Unit metadata for prerequisite-ordered adaptive planning. */
  knowledgeUnitMeta?: {
    unitId: string;
    benchmarkQuestion: 'Q1' | 'Q2' | 'Q3' | 'Q4' | 'Q5' | 'Q6' | 'Q7';
    sufficiencyScore: number;
    factCount: number;
    inferenceCount: number;
  };
}

export interface NarrativeRelation {
  fromId: string;
  toId: string;
  relation: 'part_of_arc' | 'provides_context' | 'should_merge' | 'contrasts_with';
  explanation: string;
}

export interface ResearchCoverage {
  sourcesInvestigated: string[];
  sourcesUnavailable: string[];
  latestEvidenceDate: string;
}

export interface ContributorDomainProfile {
  login: string;
  domains: string[];
  evidenceCount: number;
}

export interface RepositoryUnderstanding {
  fullName: string;
  whatItDoes: string;
  documentedPurpose: string;
  technicalNature: string;
  topLevelModules: string[];
  historicalCoverage: string;
  contributorDomains?: ContributorDomainProfile[];
  researchCoverage?: ResearchCoverage;
  researchLimitations: string[];
}

export interface BookQualityCheckItem {
  dimension: 'research' | 'technical' | 'educational' | 'editorial' | 'traceability';
  passed: boolean;
  summary: string;
}

export interface BookQualityReport {
  passed: boolean;
  score: number; // 0..100
  evaluatedAt: string;
  latestEvidenceDate?: string;
  checks: BookQualityCheckItem[];
  warnings: string[];
}

export interface EditorialDiscoveryCatalog {
  repoFullName: string;
  generatedAt: string;
  understanding: RepositoryUnderstanding;
  overview: {
    totalCandidates: number;
    strongOrExceptional: number;
    needsMoreResearch: number;
    rejected: number;
    mainThemes: string[];
    mostPromisingNarratives: string[];
  };
  discoveries: DiscoveryItem[];
  narrativeMap: NarrativeRelation[];
  researchPriorities: string[];
}

export interface PlannedChapter {
  id: string;
  number: string;
  title: LocalizedText;
  introduction: LocalizedText;
  period: string;
  format: ChapterFormat;
  primaryDiscoveryId: string;
  supportingDiscoveryIds: string[];
  perspective: ReadingPerspective;
  readerTakeaway: LocalizedText;
}

export interface BookEditorialPlan {
  repoFullName: string;
  perspective: ReadingPerspective;
  chapters: PlannedChapter[];
  omittedDiscoveryIds: string[];
  editorialRationale: string;
}

export type ChapterRecommendationShort =
  | 'standalone'
  | 'section'
  | 'feature'
  | 'timeline'
  | 'sidebar'
  | 'needs-research';

/**
 * First-class persistent Discovery Entity stored independently per discovery
 * (e.g. .cache/discoveries/<owner>__<repo>/DISC-001.json).
 */
export interface DiscoveryEntity {
  discovery_id: string; // e.g. "DISC-001"
  repo_full_name: string;
  title: string;
  status: DiscoveryStatus;
  hypothesis: string;
  categories: string[];
  perspectives: {
    developer: boolean;
    product_business: boolean;
  };
  scores: {
    historical_significance: number;
    technical_depth: number;
    evidence_strength: number;
    narrative_potential: number;
    reader_value: number;
    originality: number;
    research_potential: number;
    total: number;
    classification: EditorialClassificationTier;
  };
  evidence: DiscoveryEvidenceItem[];
  research_gaps: string[];
  related_discoveries: string[];
  chapter_recommendation: ChapterRecommendationShort;
  approved_for_writing: boolean;
  created_at: string;
  updated_at: string;
}
