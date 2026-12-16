export type LibraryThemeId = 'dark-gallery' | 'editorial-light' | 'creative-studio';

export interface LibraryThemeDefinition {
  id: LibraryThemeId;
  name: string;
  description: string;
  implemented: boolean;
}

export const LIBRARY_THEMES: LibraryThemeDefinition[] = [
  {
    id: 'dark-gallery',
    name: 'Dark Gallery',
    description: 'Dark archival atmosphere, physical book spines, and warm gallery lighting.',
    implemented: true,
  },
  {
    id: 'editorial-light',
    name: 'Editorial Light',
    description: 'Bright archival desk, visible book covers, minimalist publishing layout.',
    implemented: false,
  },
  {
    id: 'creative-studio',
    name: 'Creative Studio',
    description: 'Relaxed workspace atmosphere with books arranged like a studio collection.',
    implemented: false,
  },
];

export const DEFAULT_LIBRARY_THEME: LibraryThemeId = 'dark-gallery';
export const LIBRARY_THEME_STORAGE_KEY = 'github-storybook:library-theme';
