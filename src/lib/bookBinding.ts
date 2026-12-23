/**
 * Muted Editorial Book Binding & Physical Geometry System
 * Inspired by archival cloth & paper editions (Artboards 20, 21, 23).
 *
 * Guarantees:
 * - Zero neon / overly saturated covers: every primary stack maps to a refined
 *   cloth or archival paper palette with high-contrast ink.
 * - Uniform book height on the shelf, with realistic variable spine thickness
 *   derived from page/commit volume.
 * - Strict 6x9" (15.88cm x 23.50cm) physical page aspect ratio (0.675:1 single,
 *   1.35:1 open spread) across all viewports.
 */

export type BindingMotif =
  | 'blueprint'
  | 'kintsugi'
  | 'copper'
  | 'grid'
  | 'silver'
  | 'dots'
  | 'gold'
  | 'editorial';

export interface StackBindingPalette {
  id: string;
  clothColor: string;
  spineColor: string;
  inkColor: string;
  mutedInkColor: string;
  ruleColor: string;
  emblemBg: string;
  emblemInk: string;
  isLightCloth: boolean;
  motif: BindingMotif;
  labelEn: string;
  labelPt: string;
}

/** Exact 6.25in x 9.25in (15.88cm x 23.50cm) hardcover trim ratio. */
export const BOOK_TRIM_CM = '15.88cm × 23.50cm';
export const BOOK_TRIM_IN = '6.25in × 9.25in';
export const BOOK_PAGE_ASPECT = 15.88 / 23.5; // ~0.6757 (2:3 editorial portrait)
export const BOOK_SPREAD_ASPECT = BOOK_PAGE_ASPECT * 2; // ~1.3515 (open double-page spread)

const PALETTES: Record<string, StackBindingPalette> = {
  slate: {
    id: 'slate',
    clothColor: '#252C38',
    spineColor: '#1E2530',
    inkColor: '#F2EFE9',
    mutedInkColor: '#9BB2D1',
    ruleColor: '#4A5B73',
    emblemBg: '#191F28',
    emblemInk: '#9BB2D1',
    isLightCloth: false,
    motif: 'blueprint',
    labelEn: 'Slate Cloth & Blueprint',
    labelPt: 'Ardósia & Blueprint',
  },
  cobalt: {
    id: 'cobalt',
    clothColor: '#314A68',
    spineColor: '#273C56',
    inkColor: '#F3F5F8',
    mutedInkColor: '#B1C8E4',
    ruleColor: '#587699',
    emblemBg: '#203248',
    emblemInk: '#B1C8E4',
    isLightCloth: false,
    motif: 'blueprint',
    labelEn: 'Muted Cobalt Cloth',
    labelPt: 'Cobalto Fosco',
  },
  midnight: {
    id: 'midnight',
    clothColor: '#1F2733',
    spineColor: '#181F29',
    inkColor: '#EAE6DE',
    mutedInkColor: '#8BA3C7',
    ruleColor: '#455670',
    emblemBg: '#131922',
    emblemInk: '#8BA3C7',
    isLightCloth: false,
    motif: 'blueprint',
    labelEn: 'Midnight Cloth',
    labelPt: 'Meia-Noite',
  },
  sand: {
    id: 'sand',
    clothColor: '#D9CEBA',
    spineColor: '#CBBFA8',
    inkColor: '#1B1915',
    mutedInkColor: '#5E513B',
    ruleColor: '#9A7D46',
    emblemBg: '#23201B',
    emblemInk: '#E5DCCB',
    isLightCloth: true,
    motif: 'kintsugi',
    labelEn: 'Warm Sand & Kintsugi',
    labelPt: 'Areia & Kintsugi',
  },
  walnut: {
    id: 'walnut',
    clothColor: '#5C3A2E',
    spineColor: '#4D3026',
    inkColor: '#F5EDE4',
    mutedInkColor: '#D8A98E',
    ruleColor: '#8F5E4B',
    emblemBg: '#3D251D',
    emblemInk: '#D8A98E',
    isLightCloth: false,
    motif: 'copper',
    labelEn: 'Walnut Cloth & Copper',
    labelPt: 'Nogueira & Cobre',
  },
  sage: {
    id: 'sage',
    clothColor: '#4E5B4C',
    spineColor: '#414C3F',
    inkColor: '#F0EDE4',
    mutedInkColor: '#B8C7B3',
    ruleColor: '#7C8F78',
    emblemBg: '#343E32',
    emblemInk: '#B8C7B3',
    isLightCloth: false,
    motif: 'grid',
    labelEn: 'Sage Linen & Grid',
    labelPt: 'Linho Sálvia & Grid',
  },
  forest: {
    id: 'forest',
    clothColor: '#2F453B',
    spineColor: '#25382F',
    inkColor: '#EFF2EC',
    mutedInkColor: '#9FBBA9',
    ruleColor: '#567564',
    emblemBg: '#1D2C25',
    emblemInk: '#9FBBA9',
    isLightCloth: false,
    motif: 'grid',
    labelEn: 'Botanical Forest Linen',
    labelPt: 'Linho Floresta',
  },
  graphite: {
    id: 'graphite',
    clothColor: '#36383C',
    spineColor: '#2C2E32',
    inkColor: '#F2F0EB',
    mutedInkColor: '#A6AAB3',
    ruleColor: '#63676F',
    emblemBg: '#222427',
    emblemInk: '#A6AAB3',
    isLightCloth: false,
    motif: 'silver',
    labelEn: 'Graphite & Brushed Silver',
    labelPt: 'Grafite & Prata',
  },
  ochre: {
    id: 'ochre',
    clothColor: '#D2B882',
    spineColor: '#C4A870',
    inkColor: '#241D12',
    mutedInkColor: '#574525',
    ruleColor: '#9E8550',
    emblemBg: '#2B2214',
    emblemInk: '#E3CFA4',
    isLightCloth: true,
    motif: 'dots',
    labelEn: 'Ochre Parchment',
    labelPt: 'Ocre Pergaminho',
  },
  oxblood: {
    id: 'oxblood',
    clothColor: '#5E2C36',
    spineColor: '#4E232C',
    inkColor: '#F6EFEA',
    mutedInkColor: '#D6A8B1',
    ruleColor: '#8E505C',
    emblemBg: '#3F1B23',
    emblemInk: '#D6A8B1',
    isLightCloth: false,
    motif: 'gold',
    labelEn: 'Oxblood & Old Gold',
    labelPt: 'Borgonha & Ouro',
  },
  dove: {
    id: 'dove',
    clothColor: '#C9C4BA',
    spineColor: '#BBB5AA',
    inkColor: '#22201C',
    mutedInkColor: '#545047',
    ruleColor: '#8E897E',
    emblemBg: '#262420',
    emblemInk: '#DDD8CE',
    isLightCloth: true,
    motif: 'editorial',
    labelEn: 'Dove Grey Linen',
    labelPt: 'Linho Cinza-Pomba',
  },
  plum: {
    id: 'plum',
    clothColor: '#46384E',
    spineColor: '#392D40',
    inkColor: '#F4F0F6',
    mutedInkColor: '#C1B0CC',
    ruleColor: '#756282',
    emblemBg: '#2D2333',
    emblemInk: '#C1B0CC',
    isLightCloth: false,
    motif: 'editorial',
    labelEn: 'Muted Plum Cloth',
    labelPt: 'Ameixa Fosca',
  },
};

function stableHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Maps a repository's primary stack to a cohesive, muted editorial cloth palette.
 * Uses a subtle deterministic variant per repo so adjacent books of the same stack
 * remain visually distinct on the shelf without losing stack identity.
 */
export function getStackBinding(
  primaryLanguage?: string | null,
  repoSeed?: string | null
): StackBindingPalette {
  const key = (primaryLanguage ?? '').trim().toLowerCase();
  const variant = repoSeed ? stableHash(repoSeed.toLowerCase()) % 3 : 0;

  if (key === 'typescript' || key === 'tsx') {
    if (variant === 1) return PALETTES.cobalt;
    if (variant === 2) return PALETTES.midnight;
    return PALETTES.slate;
  }
  if (key === 'go' || key === 'golang') {
    return PALETTES.sand;
  }
  if (key === 'rust' || key === 'zig') {
    return PALETTES.walnut;
  }
  if (key === 'python' || key === 'jupyter notebook') {
    return variant === 1 ? PALETTES.forest : PALETTES.sage;
  }
  if (key === 'c' || key === 'c++' || key === 'assembly' || key === 'cmake') {
    return PALETTES.graphite;
  }
  if (key === 'javascript' || key === 'jsx' || key === 'svelte' || key === 'vue') {
    return PALETTES.ochre;
  }
  if (key === 'ruby' || key === 'elixir' || key === 'erlang' || key === 'java') {
    return PALETTES.oxblood;
  }
  if (key === 'markdown' || key === 'mdx' || key === 'tex' || key === 'html' || key === 'css') {
    return PALETTES.dove;
  }
  if (key === 'kotlin' || key === 'swift' || key === 'php' || key === 'dart') {
    return PALETTES.plum;
  }
  if (key === 'shell' || key === 'bash' || key === 'dockerfile' || key === 'hcl') {
    return PALETTES.forest;
  }

  // Deterministic fallback across the muted cloth family
  const fallbackPool: StackBindingPalette[] = [
    PALETTES.slate,
    PALETTES.dove,
    PALETTES.sage,
    PALETTES.sand,
    PALETTES.graphite,
    PALETTES.oxblood,
  ];
  return fallbackPool[(repoSeed ? stableHash(repoSeed) : 0) % fallbackPool.length];
}

/**
 * Computes shelf spine width in pixels (40px–88px) while all books share identical height.
 * Driven by actual page count (or deterministic estimate from repo/commit volume).
 */
export function computeSpineWidthPx(options: {
  pageCount?: number | null;
  commitCount?: number | null;
  repoSeed?: string | null;
}): number {
  const { pageCount, commitCount, repoSeed } = options;

  let estimatedPages = typeof pageCount === 'number' && pageCount > 0 ? pageCount : 0;
  if (estimatedPages === 0 && typeof commitCount === 'number' && commitCount > 0) {
    estimatedPages = Math.round(14 + Math.log2(commitCount + 1) * 9);
  }
  if (estimatedPages === 0) {
    // Graceful, varied estimate when a shelf summary has not been opened yet
    const h = repoSeed ? stableHash(repoSeed) : 42;
    estimatedPages = 20 + (h % 68);
  }

  const raw = Math.round(34 + estimatedPages * 0.48);
  return Math.max(40, Math.min(88, raw));
}

/**
 * Computes realistic physical spine thickness in centimeters for the Colophon.
 * Assumes 80gsm ivory paper (~0.11mm per leaf + 4mm hardcover boards).
 */
export function computePhysicalSpineCm(pageCount: number): string {
  const safePages = Math.max(12, pageCount);
  const leaves = safePages / 2;
  const cm = Math.min(4.8, Math.max(0.9, 0.4 + leaves * 0.014));
  return `${cm.toFixed(2)}cm`;
}

/**
 * Computes exact pixel dimensions for an open 3D book spread (two 6.25x9.25in pages)
 * guaranteed never to stretch or distort across 4K, laptop, vertical monitor, or tablet.
 */
export function computeLockedSpreadMetrics(
  viewportW: number,
  viewportH: number
): { pageWidth: number; pageHeight: number; spreadWidth: number; spreadHeight: number } {
  const safeW = Math.max(320, viewportW);
  const safeH = Math.max(400, viewportH);

  // Leave generous breathing room for top header + bottom minimal control bar
  const maxSpreadW = Math.max(460, Math.min(safeW - 64, 1140));
  const maxSpreadH = Math.max(340, Math.min(safeH - 186, 820));

  let spreadW = maxSpreadW;
  let spreadH = Math.round(spreadW / BOOK_SPREAD_ASPECT);

  if (spreadH > maxSpreadH) {
    spreadH = maxSpreadH;
    spreadW = Math.round(spreadH * BOOK_SPREAD_ASPECT);
  }

  const pageWidth = Math.max(220, Math.floor(spreadW / 2));
  const pageHeight = Math.max(326, Math.round(pageWidth / BOOK_PAGE_ASPECT));

  return {
    pageWidth,
    pageHeight,
    spreadWidth: pageWidth * 2,
    spreadHeight: pageHeight,
  };
}
