import type { EvidenceClassification, LocalizedText } from '../types/storybook';

export const SUPPORTED_LANGUAGES = ['en', 'pt-BR'] as const;
export type ReadingLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export const DEFAULT_READING_LANGUAGE: ReadingLanguage = 'en';
export const READING_LANGUAGE_STORAGE_KEY = 'github-storybook-reading-language';

/**
 * Compile-time enforced UI MessageCatalog.
 * Adding a new key or a new locale (e.g. 'es') without translating every entry
 * causes `tsc --noEmit` to fail immediately — preventing partial translations.
 */
export interface MessageCatalog {
  langToggleLabel: string;
  // Library
  libraryEyebrow: string;
  libraryTitle: string;
  shelfLocal: string;
  shelfMyGithub: string;
  shelfProfile: string;
  signInGithub: string;
  signOut: string;
  shareLibrary: string;
  analyzePlaceholder: string;
  analyzeBtn: string;
  analyzingBtn: string;
  openBook: string;
  inspectCover: string;
  // Cover
  backToLibrary: string;
  shareBook: string;
  sharePrivateBook: string;
  revokeShareLink: string;
  refreshFromGithub: string;
  refreshingFromGithub: string;
  exportMarkdown: string;
  myFootprint: string;
  provenanceRedacted: string;
  provenancePrivate: string;
  provenanceLive: string;
  provenanceCached: string;
  provenanceDemo: string;
  // Reader
  closeBook: string;
  libraryShort: string;
  marginNotesOn: string;
  marginNotesOff: string;
  prevPage: string;
  nextPage: string;
  tableOfContents: string;
  pageOf: (cur: number, total: number) => string;
  spreadOf: (cur: number, total: number, pages: number) => string;
  // EditorialPageView section headers
  intendedAudience: string;
  prerequisites: string;
  whatYouWillLearn: string;
  sourcesInvestigated: string;
  evidenceQuestion: string;
  alternativesConsidered: string;
  recordedOutcome: string;
  sourcesLabel: string;
  // Footprint
  backToBook: string;
  backToCover: string;
}

const EN_CATALOG: MessageCatalog = {
  langToggleLabel: 'Reading language',
  libraryEyebrow: 'Codebooks · The Developer Library',
  libraryTitle: 'Developer Library',
  shelfLocal: 'Local Shelf',
  shelfMyGithub: 'My GitHub',
  shelfProfile: '@Profile',
  signInGithub: 'Sign in with GitHub',
  signOut: 'Sign out',
  shareLibrary: 'Share Library',
  analyzePlaceholder: 'Paste a GitHub URL (e.g. https://github.com/facebook/react)',
  analyzeBtn: 'Generate Book',
  analyzingBtn: 'Analyzing…',
  openBook: 'Open Book',
  inspectCover: 'Inspect Cover',
  backToLibrary: '← Back to Library',
  shareBook: 'Share Book',
  sharePrivateBook: 'Share Private Book',
  revokeShareLink: 'Revoke Link',
  refreshFromGithub: 'Refresh from GitHub',
  refreshingFromGithub: 'Refreshing…',
  exportMarkdown: 'Export .md',
  myFootprint: 'My Footprint',
  provenanceRedacted: '🔒 Private Edition · Links Disabled',
  provenancePrivate: '🔒 Private Repo · Zero Disk Storage',
  provenanceLive: 'Verified Live GitHub Analysis',
  provenanceCached: 'Cached Live GitHub Analysis',
  provenanceDemo: 'Illustrative Prototype Edition',
  closeBook: '← Close Book',
  libraryShort: 'Library',
  marginNotesOn: 'Margin Notes: On',
  marginNotesOff: 'Margin Notes: Off',
  prevPage: '‹ Previous',
  nextPage: 'Next ›',
  tableOfContents: 'Table of Contents',
  pageOf: (cur, total) => `Page ${cur} of ${total}`,
  spreadOf: (cur, total, pages) => `Spread ${cur} of ${total} (${pages} pages)`,
  intendedAudience: 'Intended Audience',
  prerequisites: 'Prerequisites',
  whatYouWillLearn: 'What You Will Learn',
  sourcesInvestigated: 'Sources Investigated',
  evidenceQuestion: 'Question / Proposal',
  alternativesConsidered: 'Alternatives Considered',
  recordedOutcome: 'Recorded Outcome',
  sourcesLabel: 'Sources',
  backToBook: '← Back to Book',
  backToCover: 'Cover',
};

const PT_BR_CATALOG: MessageCatalog = {
  langToggleLabel: 'Idioma de leitura',
  libraryEyebrow: 'Codebooks · A Biblioteca do Desenvolvedor',
  libraryTitle: 'Estante do Desenvolvedor',
  shelfLocal: 'Estante Local',
  shelfMyGithub: 'Meu GitHub',
  shelfProfile: '@Perfil',
  signInGithub: 'Entrar com GitHub',
  signOut: 'Sair',
  shareLibrary: 'Compartilhar Biblioteca',
  analyzePlaceholder: 'Cole uma URL do GitHub (ex.: https://github.com/facebook/react)',
  analyzeBtn: 'Gerar Livro',
  analyzingBtn: 'Analisando…',
  openBook: 'Abrir Livro',
  inspectCover: 'Ver Capa',
  backToLibrary: '← Voltar à Biblioteca',
  shareBook: 'Compartilhar Livro',
  sharePrivateBook: 'Compartilhar Livro Privado',
  revokeShareLink: 'Revogar Link',
  refreshFromGithub: 'Atualizar do GitHub',
  refreshingFromGithub: 'Atualizando…',
  exportMarkdown: 'Exportar .md',
  myFootprint: 'Minhas Contribuições',
  provenanceRedacted: '🔒 Edição Privada · Links Desativados',
  provenancePrivate: '🔒 Repo Privado · Zero Armazenamento',
  provenanceLive: 'Análise GitHub Ao Vivo Verificada',
  provenanceCached: 'Análise GitHub em Cache',
  provenanceDemo: 'Edição Ilustrativa',
  closeBook: '← Fechar Livro',
  libraryShort: 'Biblioteca',
  marginNotesOn: 'Notas de Margem: Ativas',
  marginNotesOff: 'Notas de Margem: Ocultas',
  prevPage: '‹ Anterior',
  nextPage: 'Próxima ›',
  tableOfContents: 'Sumário',
  pageOf: (cur, total) => `Página ${cur} de ${total}`,
  spreadOf: (cur, total, pages) => `Dupla ${cur} de ${total} (${pages} páginas)`,
  intendedAudience: 'Público-Alvo',
  prerequisites: 'Pré-Requisitos',
  whatYouWillLearn: 'O que você vai aprender',
  sourcesInvestigated: 'Fontes Investigadas',
  evidenceQuestion: 'Questão / Proposta',
  alternativesConsidered: 'Alternativas Consideradas',
  recordedOutcome: 'Decisão Registrada',
  sourcesLabel: 'Fontes',
  backToBook: '← Voltar ao Livro',
  backToCover: 'Capa',
};

const CATALOGS: Record<ReadingLanguage, MessageCatalog> = {
  en: EN_CATALOG,
  'pt-BR': PT_BR_CATALOG,
};

const CLASSIFICATION_LABELS: Record<ReadingLanguage, Record<EvidenceClassification, string>> = {
  en: {
    verified_fact: 'Verified Fact',
    evidence_interpretation: 'Interpretation',
    editorial_summary: 'Editorial Summary',
    illustrative_demo: 'Illustrative Demo',
  },
  'pt-BR': {
    verified_fact: 'Fato Verificado',
    evidence_interpretation: 'Interpretação',
    editorial_summary: 'Síntese Editorial',
    illustrative_demo: 'Demo Ilustrativa',
  },
};

export function normalizeReadingLanguage(lang: string | undefined): ReadingLanguage {
  return lang === 'pt-BR' ? 'pt-BR' : 'en';
}

export function bilingual(en: string, ptBr: string): LocalizedText {
  return {
    default: en,
    translations: {
      'pt-BR': ptBr,
    },
  };
}

export function loadSavedReadingLanguage(): ReadingLanguage {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(READING_LANGUAGE_STORAGE_KEY);
      if (saved === 'en' || saved === 'pt-BR') {
        return saved;
      }
    }
  } catch {
    // Ignore storage access errors
  }
  return DEFAULT_READING_LANGUAGE;
}

export function saveReadingLanguage(lang: ReadingLanguage): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(READING_LANGUAGE_STORAGE_KEY, lang);
    }
  } catch {
    // Ignore storage access errors
  }
}

export function classificationLabel(c: EvidenceClassification, lang: string): string {
  return CLASSIFICATION_LABELS[normalizeReadingLanguage(lang)][c];
}

export function uiCopy(lang: string): MessageCatalog {
  return CATALOGS[normalizeReadingLanguage(lang)];
}
