/**
 * Multilingual-ready text container (ADR-0002 §1.3).
 * Preserves stable book/chapter/page IDs independent of reading language.
 * Original code, identifiers, names, GitHub URLs, and source quotations stay untranslated.
 */
export interface LocalizedText {
  default: string;
  translations?: Record<string, string>;
}

export function resolveLocalizedText(
  text: LocalizedText | string | undefined,
  readingLanguage?: string
): string {
  if (!text) return '';
  if (typeof text === 'string') return text;
  if (readingLanguage && text.translations?.[readingLanguage]) {
    return text.translations[readingLanguage];
  }
  return text.default;
}

export type ReadingPerspective = 'developer' | 'product';

export type ReadingDepth = 'quick' | 'guided' | 'deep';

export type ChapterExplainLens = 'simple' | 'technical' | 'evidence' | 'exercise';

export interface ChapterExplainerEvidenceItem {
  label: string;
  filePath?: string;
  lineRange?: { start: number; end: number };
  url: string;
  proves: LocalizedText;
}

export interface ChapterExplainerExercise {
  goal: LocalizedText;
  steps: LocalizedText[];
  checkQuestion: LocalizedText;
  answerHint: LocalizedText;
}

export interface ChapterExplainer {
  /** Lens 1: Plain-language explanation & accessible mental model. */
  simple: LocalizedText;
  /** Lens 2: Concrete modules, contracts, execution flow, and invariants. */
  technical: LocalizedText;
  /** Lens 3: Verifiable code/git evidence anchored to files, lines, commits, or PRs. */
  codeEvidence: ChapterExplainerEvidenceItem[];
  /** Lens 4: Reproducible hands-on exercise + active-recall verification question. */
  practicalExercise: ChapterExplainerExercise;
}

export type ProjectReadinessKind =
  | 'ready_application'
  | 'cli_tool'
  | 'developer_library'
  | 'template_or_starter'
  | 'experimental_script'
  | 'documentation_or_spec';

export interface RealityCheckExternalRequirement {
  name: string;
  kind: 'api_key' | 'cloud_account' | 'database' | 'oauth' | 'paid_service';
  evidenceFile: string;
  /** True when the repository runs without this credential/service in default/local mode. */
  optional?: boolean;
}

export interface RealityCheckDomainCaution {
  severity: 'info' | 'caution';
  domain:
    | 'automation'
    | 'health_medical'
    | 'finance'
    | 'security_privacy'
    | 'legal_compliance'
    | 'general';
  message: LocalizedText;
}

export interface RealityCheckProfile {
  /** 1. What the project actually does in plain language. */
  whatItActuallyDoes: LocalizedText;
  /** 2. Ready application vs CLI vs developer library vs experimental script. */
  readinessKind: ProjectReadinessKind;
  readinessExplanation: LocalizedText;
  /** 3. Practical prerequisite skills needed to run or use it. */
  requiredSkills: LocalizedText[];
  /** 4. External accounts, API keys, databases, or services required. */
  externalRequirements: RealityCheckExternalRequirement[];
  /** 5. Observed cost signals (paid APIs, cloud infra, or free local execution). */
  costSignals: LocalizedText[];
  /** 6 & 8. Known limitations and what is NOT automated despite marketing claims. */
  limitationsAndNotAutomated: LocalizedText[];
  /** 7. Practical risks and domain-specific cautions (e.g., social automation, medical content). */
  risksAndDomainCautions: RealityCheckDomainCaution[];
  evidence: EvidenceReference[];
}

export type FuturePerspective =
  | ReadingPerspective
  | 'engineering-manager'
  | 'founder'
  | 'new-member';

export type EvidenceClassification =
  | 'verified_fact'
  | 'evidence_interpretation'
  | 'editorial_summary'
  | 'illustrative_demo';

export type DataProvenance = 'live_github' | 'cached_github' | 'illustrative_demo';

export type GitHubEvidenceKind =
  | 'repository'
  | 'pull_request'
  | 'issue'
  | 'discussion'
  | 'commit'
  | 'release'
  | 'contributor';

export interface EvidenceReference {
  id: string; // Stable language-independent ID
  kind: GitHubEvidenceKind;
  label: string;
  url: string;
  date?: string;
  /** Optional 1-indexed source line range (e.g. file:L12-L45) for direct code anchoring. */
  lineRange?: { start: number; end: number };
  classification: EvidenceClassification;
  note?: LocalizedText;
}

export type DiagramLayerKind = 'entry' | 'core' | 'data' | 'infra' | 'external';

export interface DiagramNodeIR {
  id: string;
  label: string;
  sublabel?: string;
  layer: DiagramLayerKind;
  filePath?: string;
  url?: string;
}

export interface DiagramEdgeIR {
  from: string;
  to: string;
  label?: string;
}

export interface ArchitectureDiagramIR {
  kind: 'layered_architecture' | 'execution_flow';
  title: LocalizedText;
  caption: LocalizedText;
  nodes: DiagramNodeIR[];
  edges: DiagramEdgeIR[];
  /** Deterministically compiled & syntax-validated Mermaid flowchart source. */
  mermaidCode: string;
}

export type EditorialBookPart = 'architecture' | 'features' | 'decisions' | 'gotchas';

export interface AuthorEditionConfig {
  /** Optional editorial title override set by the repository author. */
  title?: string;
  /** Optional subtitle override set by the repository author. */
  subtitle?: string;
  /** Optional signed foreword displayed on the book cover / opening. */
  foreword?: string;
  /** Verified author/maintainer handle (e.g. "@owner"). */
  verifiedBy?: string;
  /** Safe hex cover color override (e.g. "#4E1F24"). */
  coverColor?: string;
  /** Safe hex accent/foil color override (e.g. "#E8C47A"). */
  coverAccent?: string;
  /** Cover material texture. */
  finish?: 'linen' | 'leather' | 'matte';
  /** Editorial typography style. */
  fontStyle?: 'editorial-serif' | 'technical-mono';
  /** When explicitly false, disables client-side PDF export for this repository. */
  allowPdfExport?: boolean;
}

export interface BookVisualIdentity {
  coverColor: string;
  coverAccent: string;
  spineColor: string;
  textColor: string;
  accentInk: string;
  /** Visual artwork motif rendered procedurally on the coffee-table cover */
  motif: 'constellation' | 'blueprint-grid' | 'waveform' | 'editorial-lines' | 'monolith';
  /** Relative physical spine height (px) and width (px) on the Dark Gallery shelf */
  spineHeight: number;
  spineWidth: number;
  category: 'framework' | 'developer-tools' | 'creative-software' | 'library' | 'application';
}

export interface BookContributor {
  login: string;
  avatarUrl?: string;
  profileUrl: string;
  contributionsCount?: number;
  roleLabel: LocalizedText;
  isIllustrative?: boolean;
}

export interface FootprintItem {
  id: string;
  date: string;
  type: 'pull_request' | 'issue' | 'review' | 'discussion' | 'documentation';
  title: string;
  description: LocalizedText;
  milestoneConnection?: LocalizedText;
  collaborators?: string[];
  evidenceUrl: string;
  evidenceLabel: string;
  classification: EvidenceClassification;
}

export interface MyFootprintData {
  username: string;
  relationshipSummary: LocalizedText;
  period: string;
  isIllustrative: boolean;
  items: FootprintItem[];
}

export type EditorialPageLayout =
  | 'opening'
  | 'table-of-contents'
  | 'reader-orientation'
  | 'chapter-opening'
  | 'narrative'
  | 'timeline'
  | 'decision'
  | 'discussion'
  | 'evolution'
  | 'people'
  | 'technical'
  | 'footprint'
  | 'closing'
  | 'reference-index';

export interface ReaderOrientationBlock {
  audience: LocalizedText;
  prerequisites: LocalizedText;
  learningOutcomes: LocalizedText[];
  latestEvidenceDate: string;
  sourcesInvestigated: string[];
  sourcesUnavailable: string[];
}

export interface ReferenceIndexEntry {
  id: string;
  kind: GitHubEvidenceKind;
  label: string;
  url: string;
  date?: string;
}

export interface TimelineEvent {
  date: string;
  title: LocalizedText;
  detail: LocalizedText;
  classification: EvidenceClassification;
  evidence?: EvidenceReference;
}

export interface DecisionBlock {
  question: LocalizedText;
  context: LocalizedText;
  alternatives: LocalizedText[];
  outcome: LocalizedText;
  classification: EvidenceClassification;
}

export interface DiscussionExcerpt {
  author: string;
  originalQuote: string;
  isTranslated?: boolean;
  context: LocalizedText;
  evidenceUrl: string;
  evidenceLabel: string;
  classification: EvidenceClassification;
}

export interface EvolutionComparison {
  beforeLabel: LocalizedText;
  beforeText: LocalizedText;
  afterLabel: LocalizedText;
  afterText: LocalizedText;
  whyItChanged: LocalizedText;
}

export interface EditorialCallout {
  kind: 'tip' | 'note' | 'warning';
  title: LocalizedText;
  body: LocalizedText;
}

export interface StoryPage {
  id: string; // Stable language-independent ID
  pageNumber: number;
  chapterId?: string;
  chapterNumber?: string;
  layout: EditorialPageLayout;
  eyebrow?: LocalizedText;
  headline: LocalizedText;
  lead?: LocalizedText;
  body?: LocalizedText[];
  architectureFlow?: string[];
  diagram?: ArchitectureDiagramIR;
  editorialCallouts?: EditorialCallout[];
  pullQuote?: {
    text: string;
    attribution: string;
    isIllustrative?: boolean;
  };
  timelineEvents?: TimelineEvent[];
  decision?: DecisionBlock;
  discussions?: DiscussionExcerpt[];
  evolution?: EvolutionComparison;
  contributors?: BookContributor[];
  codeSnippet?: {
    caption: LocalizedText;
    language: string;
    code: string;
    /** Optional localized versions of non-source-code text outlines (e.g. pt-BR). */
    codeTranslations?: Record<string, string>;
  };
  tocEntries?: Array<{
    chapterId: string;
    chapterNumber: string;
    title: LocalizedText;
    period: string;
    startPageNumber: number;
    category: string;
    part?: EditorialBookPart;
  }>;
  orientation?: ReaderOrientationBlock;
  referenceIndex?: ReferenceIndexEntry[];
  evidence: EvidenceReference[];
  classification: EvidenceClassification;
}

export interface StoryChapter {
  id: string; // Stable language-independent ID
  number: string; // e.g. "01"
  title: LocalizedText;
  introduction: LocalizedText;
  /** 1-2 sentence scannable takeaway for Quick Understanding (5 min) mode. */
  quickTakeaway?: LocalizedText;
  /** Systemic overview for Guided Exploration (20-30 min) mode. */
  guidedSummary?: LocalizedText;
  estimatedMinutes?: { quick: number; guided: number; deep: number };
  /** Deterministic 4-lens interactive chapter explainer (P2). */
  explainer?: ChapterExplainer;
  period: string;
  category: string;
  evidenceCount: number;
}

export interface PerspectiveEdition {
  perspective: ReadingPerspective;
  subtitle: LocalizedText;
  editorialNote: LocalizedText;
  chapters: StoryChapter[];
  pages: StoryPage[];
}

export interface LivingAffectedChapter {
  chapterId: string;
  chapterNumber: string;
  chapterTitle: string;
  changedFiles: string[];
}

export interface LivingEditionEntry {
  editionNumber: number;
  indexedAt: string; // YYYY-MM-DD
  headSha: string;
  previousSha?: string;
  newCommitsCount: number;
  chaptersCount: number;
  addedChapters: string[];
  /** Key repository files whose git blob SHA changed since the previous edition. */
  changedKeyFiles?: string[];
  /** Chapters impacted by key file blob-SHA changes in this edition. */
  affectedChapters?: LivingAffectedChapter[];
  summary: string;
}

export interface LivingBookState {
  editionNumber: number;
  lastIndexedSha: string;
  lastIndexedAt: string; // YYYY-MM-DD
  /** Map of key repository file paths (e.g. README.md, Gemfile, package.json) -> git blob SHA. */
  trackedBlobShas?: Record<string, string>;
  changelog: LivingEditionEntry[];
}

export interface StoryBook {
  id: string; // Stable language-independent slug: e.g. "reactjs-rfcs"
  owner: string;
  repo: string;
  repoUrl: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  description: LocalizedText;
  period: string;
  createdAt: string;
  updatedAt: string;
  primaryLanguage: string;
  languages: string[];
  topics: string[];
  starsCount?: number;
  contributorsCount?: number;
  /** True when generated from a private GitHub repository (zero disk persistence). */
  isPrivate?: boolean;
  /** True when opened via a redacted share link (all repo/PR/commit links stripped server-side). */
  isRedactedShare?: boolean;
  /** Multilingual architecture fields (ADR-0002 §1.3) */
  sourceLanguage: string;
  bookLanguage: string;
  availableReadingLanguages: string[];
  /** Provenance & honesty badges */
  provenance: DataProvenance;
  provenanceNote: LocalizedText;
  latestEvidenceDate?: string;
  /** Incremental Living Book edition state & changelog (Etapa 2C). */
  livingBook?: LivingBookState;
  /** Optional official author customization parsed from `.storybook.json` in the repo root. */
  authorEdition?: AuthorEditionConfig;
  editorialEngine?: {
    mode: 'deterministic' | 'llm_editorial';
    engineVersion?: number;
    narrativeArc?: string;
    model?: string;
    generatedAt?: string;
    fallbackReason?: string;
  };
  qualityReport?: import('./editorial').BookQualityReport;
  /** Deterministic practical literacy & reality-check assessment (P1). */
  realityCheck?: RealityCheckProfile;
  limitations: LocalizedText[];
  evidenceSummary: {
    commitsAnalyzed: number;
    pullRequestsAnalyzed: number;
    issuesAnalyzed: number;
    releasesAnalyzed: number;
    contributorsObserved: number;
  };
  visual: BookVisualIdentity;
  contributors: BookContributor[];
  userRelationship: LocalizedText;
  userContributionsLabel?: string;
  editions: Record<ReadingPerspective, PerspectiveEdition>;
  footprint: MyFootprintData;
}

export interface LibraryBookSummary {
  id: string;
  owner: string;
  repo: string;
  repoUrl: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  description: LocalizedText;
  period: string;
  updatedAt: string;
  primaryLanguage: string;
  provenance: DataProvenance;
  visual: BookVisualIdentity;
  userRelationship: LocalizedText;
  userContributionsLabel?: string;
  contributorsCount?: number;
  /** True when the repo includes a valid `.storybook.json` official author edition. */
  hasAuthorEdition?: boolean;
  /** True for private repositories shown on the authenticated user's own shelf (never persisted). */
  isPrivate?: boolean;
  /** True when the repository is a GitHub fork of an upstream repository. */
  isFork?: boolean;
}
