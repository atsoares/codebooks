export type CoverColorId =
  | 'obsidian'
  | 'forest'
  | 'burgundy'
  | 'navy'
  | 'ochre'
  | 'kraft';

export interface CoverTheme {
  id: CoverColorId;
  label: string;
  base: string;
  highlight: string;
  band: string;
  spine: string;
  text: string;
}

export const COVER_THEMES: CoverTheme[] = [
  {
    id: 'obsidian',
    label: 'Obsidiana',
    base: '#252322',
    highlight: '#393634',
    band: '#161413',
    spine: '#1c1a19',
    text: '#e8e0d2',
  },
  {
    id: 'forest',
    label: 'Verde Floresta',
    base: '#283c34',
    highlight: '#385247',
    band: '#1a2822',
    spine: '#1e2e27',
    text: '#ede6d6',
  },
  {
    id: 'burgundy',
    label: 'Bordô Terracota',
    base: '#6c312e',
    highlight: '#843f3b',
    band: '#4a1f1d',
    spine: '#542422',
    text: '#f3e9d9',
  },
  {
    id: 'navy',
    label: 'Azul Marinho',
    base: '#24344a',
    highlight: '#324865',
    band: '#162130',
    spine: '#1b283a',
    text: '#ebe4d6',
  },
  {
    id: 'ochre',
    label: 'Ocre Mostarda',
    base: '#8d6a33',
    highlight: '#a67f40',
    band: '#634920',
    spine: '#735526',
    text: '#fbf5e8',
  },
  {
    id: 'kraft',
    label: 'Kraft Natural',
    base: '#8c765c',
    highlight: '#a28a6e',
    band: '#665541',
    spine: '#76634c',
    text: '#faf3e6',
  },
];

export type JournalSection =
  | 'studies'
  | 'experiments'
  | 'articles'
  | 'videos'
  | 'reviews';

export interface SectionTab {
  id: JournalSection;
  label: string;
  shortLabel: string;
  accent: string;
}

export const SECTION_TABS: SectionTab[] = [
  { id: 'studies', label: 'Estudos', shortLabel: 'studies', accent: '#6d7f6e' },
  { id: 'experiments', label: 'Experimentos', shortLabel: 'experiments', accent: '#8e5b46' },
  { id: 'articles', label: 'Artigos', shortLabel: 'articles', accent: '#5a6e82' },
  { id: 'videos', label: 'Vídeos', shortLabel: 'videos', accent: '#8c7248' },
  { id: 'reviews', label: 'Revisões', shortLabel: 'reviews', accent: '#7c4444' },
];

export type PageBlock =
  | { id: string; type: 'heading'; level: 1 | 2 | 3 | 4; text: string }
  | { id: string; type: 'paragraph'; text: string }
  | { id: string; type: 'list-item'; ordered: boolean; index: number; text: string }
  | { id: string; type: 'blockquote'; text: string }
  | { id: string; type: 'code'; lang: string; text: string }
  | { id: string; type: 'hr' };

export interface NotebookPageData {
  pageNumber: number;
  section: JournalSection;
  docTitle?: string;
  filename?: string;
  blocks: PageBlock[];
  isContinuation?: boolean;
}
