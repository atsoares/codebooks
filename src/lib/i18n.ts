import type { EvidenceClassification, LocalizedText } from '../types/storybook';

export type ReadingLanguage = 'en' | 'pt-BR';

export const DEFAULT_READING_LANGUAGE: ReadingLanguage = 'en';
export const READING_LANGUAGE_STORAGE_KEY = 'github-storybook-reading-language';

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
  const isPt = lang === 'pt-BR';
  switch (c) {
    case 'verified_fact':
      return isPt ? 'Fato Verificado' : 'Verified Fact';
    case 'evidence_interpretation':
      return isPt ? 'Interpretação' : 'Interpretation';
    case 'editorial_summary':
      return isPt ? 'Síntese Editorial' : 'Editorial Summary';
    case 'illustrative_demo':
      return isPt ? 'Demo Ilustrativa' : 'Illustrative Demo';
  }
}

export function uiCopy(lang: string) {
  const isPt = lang === 'pt-BR';
  return {
    langToggleLabel: isPt ? 'Idioma de leitura' : 'Reading language',
    // Library
    libraryEyebrow: isPt ? 'GitHub Project Storybook · Biblioteca' : 'GitHub Project Storybook · Library',
    libraryTitle: isPt ? 'Estante do Desenvolvedor' : 'Developer Library',
    shelfLocal: isPt ? 'Estante Local' : 'Local Shelf',
    shelfMyGithub: isPt ? 'Meu GitHub' : 'My GitHub',
    shelfProfile: isPt ? '@Perfil' : '@Profile',
    signInGithub: isPt ? 'Entrar com GitHub' : 'Sign in with GitHub',
    signOut: isPt ? 'Sair' : 'Sign out',
    shareLibrary: isPt ? 'Compartilhar Biblioteca' : 'Share Library',
    analyzePlaceholder: isPt
      ? 'Cole uma URL do GitHub (ex.: https://github.com/facebook/react)'
      : 'Paste a GitHub URL (e.g. https://github.com/facebook/react)',
    analyzeBtn: isPt ? 'Gerar Livro' : 'Generate Book',
    analyzingBtn: isPt ? 'Analisando…' : 'Analyzing…',
    openBook: isPt ? 'Abrir Livro' : 'Open Book',
    inspectCover: isPt ? 'Ver Capa' : 'Inspect Cover',
    // Cover
    backToLibrary: isPt ? '← Voltar à Biblioteca' : '← Back to Library',
    shareBook: isPt ? 'Compartilhar Livro' : 'Share Book',
    sharePrivateBook: isPt ? 'Compartilhar Livro Privado' : 'Share Private Book',
    revokeShareLink: isPt ? 'Revogar Link' : 'Revoke Share Link',
    refreshFromGithub: isPt ? 'Atualizar do GitHub' : 'Refresh from GitHub',
    refreshingFromGithub: isPt ? 'Atualizando…' : 'Refreshing…',
    exportMarkdown: isPt ? 'Exportar .md' : 'Export .md',
    myFootprint: isPt ? 'Minha Pegada' : 'My Footprint',
    provenanceRedacted: isPt ? '🔒 Edição Privada · Links Desativados' : '🔒 Private Edition · Links Disabled',
    provenancePrivate: isPt ? '🔒 Repo Privado · Zero Armazenamento' : '🔒 Private Repo · Zero Disk Storage',
    provenanceLive: isPt ? 'Análise GitHub Ao Vivo Verificada' : 'Verified Live GitHub Analysis',
    provenanceCached: isPt ? 'Análise GitHub em Cache' : 'Cached Live GitHub Analysis',
    provenanceDemo: isPt ? 'Edição Ilustrativa' : 'Illustrative Prototype Edition',
    // Flipbook Reader
    closeBook: isPt ? '← Fechar Livro' : '← Close Book',
    libraryShort: isPt ? 'Biblioteca' : 'Library',
    marginNotesOn: isPt ? 'Notas de Margem: Ativas' : 'Margin Notes: On',
    marginNotesOff: isPt ? 'Notas de Margem: Ocultas' : 'Margin Notes: Off',
    prevPage: isPt ? '‹ Anterior' : '‹ Previous',
    nextPage: isPt ? 'Próxima ›' : 'Next ›',
    tableOfContents: isPt ? 'Sumário' : 'Table of Contents',
    pageOf: (cur: number, total: number) =>
      isPt ? `Página ${cur} de ${total}` : `Page ${cur} of ${total}`,
    spreadOf: (cur: number, total: number, pages: number) =>
      isPt
        ? `Dupla ${cur} de ${total} (${pages} páginas)`
        : `Spread ${cur} of ${total} (${pages} pages)`,
    // EditorialPageView section headers
    intendedAudience: isPt ? 'Público-Alvo' : 'Intended Audience',
    prerequisites: isPt ? 'Pré-Requisitos' : 'Prerequisites',
    whatYouWillLearn: isPt ? 'O que você vai aprender' : 'What You Will Learn',
    sourcesInvestigated: isPt ? 'Fontes Investigadas' : 'Sources Investigated',
    evidenceQuestion: isPt ? 'Questão / Proposta' : 'Question / Proposal',
    alternativesConsidered: isPt ? 'Alternativas Consideradas' : 'Alternatives Considered',
    recordedOutcome: isPt ? 'Decisão Registrada' : 'Recorded Outcome',
    sourcesLabel: isPt ? 'Fontes' : 'Sources',
    // Footprint
    backToBook: isPt ? '← Voltar ao Livro' : '← Back to Book',
    backToCover: isPt ? 'Capa' : 'Cover',
  };
}
