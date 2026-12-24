import { bilingual } from '../../src/lib/i18n';
import type { LocalizedText } from '../../src/types/storybook';
import type { RepositoryArchetypeId } from './repositoryArchetype';

export const CURRENT_EDITORIAL_ENGINE_VERSION = 5;

export type NarrativeArcId =
  | 'aosa_architecture'
  | 'ddia_tradeoffs'
  | 'crafting_journey'
  | 'philosophy_design'
  | 'field_guide';

export interface NarrativeArcSpec {
  id: NarrativeArcId;
  labelEn: string;
  labelPt: string;
  /** Prompt guidance injected into the LLM Editorial Writer so each archetype has a distinct voice and chapter flow. */
  promptDirective: string;
  /** Deterministic Layer-1 accessible intuition paragraph (for non-technical & cross-functional readers). */
  buildAccessibleOpening: (params: {
    repoName: string;
    primaryLanguage: string;
    modules: string[];
  }) => LocalizedText;
}

const NARRATIVE_ARCS: Record<NarrativeArcId, NarrativeArcSpec> = {
  aosa_architecture: {
    id: 'aosa_architecture',
    labelEn: 'Systems Architecture Chronicle',
    labelPt: 'Crônica de Arquitetura de Sistemas',
    promptDirective: [
      'NARRATIVE ARC (Systems Architecture Chronicle): Structure chapters around concrete subsystem boundaries, request/data lifecycle, and why each major component exists as an independent layer.',
      'THREE DEPTH LAYERS PER CHAPTER: (1) Open with 1–2 accessible sentences using a concrete real-world analogy so a PM or non-specialist immediately grasps the purpose; (2) Explain the actual subsystem architecture, module boundaries, and key engineering trade-off; (3) Anchor every claim to real files, endpoints, or PRs in the dossier.',
    ].join(' '),
    buildAccessibleOpening: ({ repoName, primaryLanguage, modules }) => {
      const modList = modules.slice(0, 3).join(', ');
      return bilingual(
        modList
          ? `Think of ${repoName} like a well-zoned building: instead of mixing every responsibility in one room, its ${primaryLanguage} codebase separates core duties across ${modList} so each layer can evolve without breaking the rest.`
          : `Think of ${repoName} like a well-zoned building: its ${primaryLanguage} architecture separates core responsibilities into clear boundaries so the system remains reliable as it grows.`,
        modList
          ? `Pense em ${repoName} como um edifício bem setorizado: em vez de misturar todas as responsabilidades no mesmo espaço, a base em ${primaryLanguage} separa seus papéis entre ${modList} para que cada camada evolua sem quebrar o restante.`
          : `Pense em ${repoName} como um edifício bem setorizado: a arquitetura em ${primaryLanguage} isola responsabilidades centrais em fronteiras claras para que o sistema cresça com previsibilidade.`
      );
    },
  },
  ddia_tradeoffs: {
    id: 'ddia_tradeoffs',
    labelEn: 'Trade-Offs & Reliability Deep Dive',
    labelPt: 'Trade-Offs & Confiabilidade em Escala',
    promptDirective: [
      'NARRATIVE ARC (Trade-Offs & Reliability Deep Dive): Structure chapters around hard engineering constraints — latency, memory, consistency, safety, or evaluation guarantees — showing what breaks at scale and how this repository defends against failure.',
      'THREE DEPTH LAYERS PER CHAPTER: (1) Open with 1–2 accessible sentences framing the real-world reliability or scale bottleneck in plain language; (2) Explain the concrete mechanism, data structures, and trade-offs chosen in the codebase; (3) Cite verified commits, manifests, or modules from the dossier.',
    ].join(' '),
    buildAccessibleOpening: ({ repoName, primaryLanguage, modules }) => {
      const modList = modules.slice(0, 3).join(', ');
      return bilingual(
        modList
          ? `At its core, ${repoName} is an exercise in engineering trade-offs: balancing speed, safety, and maintainability in ${primaryLanguage} across ${modList} so real-world workloads stay predictable under pressure.`
          : `At its core, ${repoName} is an exercise in engineering trade-offs: balancing speed, safety, and maintainability in ${primaryLanguage} so real-world workloads stay predictable under pressure.`,
        modList
          ? `Na essência, ${repoName} é um estudo de trade-offs reais: equilibrar velocidade, segurança e previsibilidade em ${primaryLanguage} através de ${modList} para sustentar cargas reais sem perder controle.`
          : `Na essência, ${repoName} é um estudo de trade-offs reais: equilibrar velocidade, segurança e previsibilidade em ${primaryLanguage} para sustentar cargas reais sem perder controle.`
      );
    },
  },
  crafting_journey: {
    id: 'crafting_journey',
    labelEn: 'Progressive Craft & Internals',
    labelPt: 'Jornada de Construção & Internos',
    promptDirective: [
      'NARRATIVE ARC (Progressive Craft & Internals): Tell the story progressively so each chapter builds on the mental model of the previous one — from entry point and core pipeline to extensibility and developer ergonomics.',
      'THREE DEPTH LAYERS PER CHAPTER: (1) Start with an intuitive mental model any curious reader can picture; (2) Walk step-by-step through how the actual pipeline/compiler/tool works internally; (3) Tie insights directly to verified files, scripts, and PRs.',
    ].join(' '),
    buildAccessibleOpening: ({ repoName, primaryLanguage, modules }) => {
      const modList = modules.slice(0, 3).join(', ');
      return bilingual(
        modList
          ? `Like a craftsman's workbench, ${repoName} turns raw developer inputs into predictable outputs step by step — organizing its ${primaryLanguage} pipeline across ${modList}.`
          : `Like a craftsman's workbench, ${repoName} turns raw developer inputs into predictable outputs step by step through a focused ${primaryLanguage} pipeline.`,
        modList
          ? `Como uma bancada de artesão, ${repoName} transforma entradas brutas em resultados previsíveis passo a passo — organizando seu pipeline em ${primaryLanguage} entre ${modList}.`
          : `Como uma bancada de artesão, ${repoName} transforma entradas brutas em resultados previsíveis passo a passo por meio de um pipeline focado em ${primaryLanguage}.`
      );
    },
  },
  philosophy_design: {
    id: 'philosophy_design',
    labelEn: 'Interface & Abstraction Design',
    labelPt: 'Design de Abstrações & Ergonomia',
    promptDirective: [
      'NARRATIVE ARC (Interface & Abstraction Design): Focus on how the repository hides complexity behind clean public interfaces, conventions, and documentation — and what design philosophy guides contributors.',
      'THREE DEPTH LAYERS PER CHAPTER: (1) Open with a plain-language explanation of the user or developer experience problem being solved; (2) Show how the repository structures its public surface and internal abstractions; (3) Ground every point in verified repository artifacts.',
    ].join(' '),
    buildAccessibleOpening: ({ repoName, primaryLanguage, modules }) => {
      const modList = modules.slice(0, 3).join(', ');
      return bilingual(
        modList
          ? `Good software hides complexity behind simple promises. In ${repoName}, the ${primaryLanguage} structure across ${modList} shows how deliberate design choices make the surface intuitive while keeping internals clean.`
          : `Good software hides complexity behind simple promises. In ${repoName}, deliberate ${primaryLanguage} design choices keep the public surface intuitive while isolating internal complexity.`,
        modList
          ? `Bom software esconde complexidade atrás de promessas simples. Em ${repoName}, a organização em ${primaryLanguage} entre ${modList} mostra como escolhas deliberadas deixam a superfície intuitiva mantendo os internos limpos.`
          : `Bom software esconde complexidade atrás de promessas simples. Em ${repoName}, escolhas deliberadas em ${primaryLanguage} mantêm a superfície intuitiva enquanto isolam a complexidade interna.`
      );
    },
  },
  field_guide: {
    id: 'field_guide',
    labelEn: 'Curated Field Guide & Ecosystem Almanac',
    labelPt: 'Guia de Campo & Almanaque do Ecossistema',
    promptDirective: [
      'NARRATIVE ARC (Curated Field Guide & Ecosystem Almanac): This repository is a curated list, awesome-list, or reference collection — NOT a traditional compiled software codebase. NEVER invent fake API layers or backend architecture.',
      'Organize chapters as a practical Field Guide to the ecosystem: (1) Open each chapter with 1–2 accessible sentences explaining what problem this category of tools/resources solves for practitioners; (2) Synthesize the standout curated items, plugins, templates, or workflows actually listed in the README with clear guidance on when to choose each; (3) Highlight recent community additions from commits/PRs when present in the dossier.',
    ].join(' '),
    buildAccessibleOpening: ({ repoName }) => {
      const cleanName = repoName.replace(/^awesome[-_]/i, '').replace(/[-_]+/g, ' ');
      return bilingual(
        `Rather than a single application, ${repoName} acts as a curated field guide to the ${cleanName} ecosystem — gathering high-signal tools, workflows, and community references into one navigable map.`,
        `Em vez de uma aplicação isolada, ${repoName} funciona como um guia de campo curado para o ecossistema ${cleanName} — reunindo ferramentas, fluxos de trabalho e referências da comunidade em um mapa navegável.`
      );
    },
  },
};

/**
 * Selects the most natural editorial narrative arc for a given repository archetype
 * so different repositories read like distinct books rather than identical templates.
 */
export function selectNarrativeArc(archetypeId?: RepositoryArchetypeId | null): NarrativeArcSpec {
  switch (archetypeId) {
    case 'ai_agent_harness':
    case 'systems_engine':
    case 'benchmark_hub':
    case 'constrained_system':
      return NARRATIVE_ARCS.ddia_tradeoffs;
    case 'skills_or_plugin_registry':
    case 'active_fork':
      return NARRATIVE_ARCS.crafting_journey;
    case 'curated_collection':
      return NARRATIVE_ARCS.field_guide;
    case 'passive_fork':
      return NARRATIVE_ARCS.philosophy_design;
    case 'solo_service':
    case 'collaborative_product':
    default:
      return NARRATIVE_ARCS.aosa_architecture;
  }
}
