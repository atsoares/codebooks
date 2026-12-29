import { bilingual } from '../../src/lib/i18n';
import type {
  BookEditorialPlan,
  DiscoveryItem,
  EditorialDiscoveryCatalog,
} from '../../src/types/editorial';
import type {
  BookContributor,
  EditorialBookPart,
  EvidenceReference,
  LocalizedText,
  PerspectiveEdition,
  ReadingPerspective,
  StoryChapter,
  StoryPage,
} from '../../src/types/storybook';
import type { RawGitHubDataset, RepoDiscussionExcerpt } from '../github/githubClient';
import {
  buildRepositoryCausalGraph,
  findCausalArcForDiscovery,
  type CausalArc,
} from './causalGraph';
import {
  buildRepositoryKnowledgeModel,
} from './codeIntelligence';
import { buildChapterExplainer } from './chapterExplainerEngine';
import { compileRepositoryDiagrams } from './diagramCompiler';
import {
  EDITORIAL_COPY,
  toLocalizedText,
  translateSourceInvestigatedToPtBr,
} from './editorialI18nCatalog';
import { bilingualEditorial, translateEditorialStringToPtBr } from './ptBrEditorial';

const lt = (text: string): LocalizedText => ({ default: text });

/**
 * Sentence-aware editorial fitter:
 * - Never chops a sentence mid-thought if the sentence finishes within +65 chars of `max`.
 * - Otherwise breaks cleanly at the last complete sentence boundary (`.`, `!`, `?`) with zero ellipsis.
 * - Only uses `…` as a last resort for huge run-on strings with no punctuation.
 */
function trimFit(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;

  // Allow finishing the current sentence cleanly if it ends shortly after `max`
  const nextBoundary = clean.slice(max).search(/[.!?](?:\s|$)/);
  if (nextBoundary !== -1 && nextBoundary <= 65) {
    return clean.slice(0, max + nextBoundary + 1).trim();
  }

  // Otherwise break cleanly at the last complete sentence inside `max`
  const windowText = clean.slice(0, max);
  const lastPeriod = Math.max(
    windowText.lastIndexOf('. '),
    windowText.lastIndexOf('! '),
    windowText.lastIndexOf('? ')
  );
  if (lastPeriod >= Math.floor(max * 0.45)) {
    return windowText.slice(0, lastPeriod + 1).trim();
  }

  const slice = clean.slice(0, max - 1);
  const lastSpace = slice.lastIndexOf(' ');
  const safe = lastSpace > Math.floor(max * 0.6) ? slice.slice(0, lastSpace) : slice;
  return `${safe.replace(/[,;:.-]+$/, '')}…`;
}

function parseLineRangeFromUrl(url: string): { start: number; end: number } | undefined {
  const m = url.match(/#L(\d+)(?:-L(\d+))?$/);
  if (!m) return undefined;
  const start = Number(m[1]);
  const end = m[2] ? Number(m[2]) : start;
  if (!Number.isFinite(start) || start <= 0) return undefined;
  return { start, end: Math.max(start, end) };
}

function toEvidenceRefs(discovery: DiscoveryItem): EvidenceReference[] {
  return discovery.evidence.slice(0, 4).map((ev) => {
    const lineRange = ev.lineRange ?? parseLineRangeFromUrl(ev.url);
    return {
      id: ev.id,
      kind:
        ev.sourceType === 'pull_request'
          ? 'pull_request'
          : ev.sourceType === 'issue'
            ? 'issue'
            : ev.sourceType === 'release'
              ? 'release'
              : ev.sourceType === 'commit'
                ? 'commit'
                : ev.sourceType === 'contributor'
                  ? 'contributor'
                  : 'repository',
      label: ev.identifier,
      url: ev.url,
      date: ev.date,
      ...(lineRange ? { lineRange } : {}),
      classification: ev.role === 'direct' ? 'verified_fact' : 'evidence_interpretation',
      note: lt(ev.proves),
    };
  });
}

function mapCategoryToEditorialPart(category: string, title: string): EditorialBookPart {
  const lowerTitle = title.toLowerCase();
  if (
    category === 'engineering_challenges' ||
    category === 'unshipped' ||
    lowerTitle.includes('never shipped') ||
    lowerTitle.includes('incident') ||
    lowerTitle.includes('regression')
  ) {
    return 'gotchas';
  }
  if (
    category === 'technical_decisions' ||
    category === 'decisions' ||
    lowerTitle.includes('migration') ||
    lowerTitle.includes('deletion') ||
    lowerTitle.includes('debate')
  ) {
    return 'decisions';
  }
  if (
    category === 'product_evolution' ||
    category === 'feature_histories' ||
    category === 'community_collaboration' ||
    category === 'evolution' ||
    category === 'people'
  ) {
    return 'features';
  }
  return 'architecture';
}

function editorialPartEyebrow(part: EditorialBookPart): LocalizedText {
  switch (part) {
    case 'architecture':
      return toLocalizedText(EDITORIAL_COPY.partArchitecture);
    case 'features':
      return toLocalizedText(EDITORIAL_COPY.partFeatures);
    case 'decisions':
      return toLocalizedText(EDITORIAL_COPY.partDecisions);
    case 'gotchas':
      return toLocalizedText(EDITORIAL_COPY.partGotchas);
  }
}

const KNOWLEDGE_UNIT_OPENING_ANCHORS: Record<
  'Q1' | 'Q2' | 'Q3' | 'Q4' | 'Q5' | 'Q6' | 'Q7',
  { en: string; pt: string }
> = {
  Q1: {
    en: 'How external requests, routes, or agent tool calls enter the system and dispatch to core handlers.',
    pt: 'Como requisições externas, rotas HTTP ou chamadas de tools entram no sistema e chegam aos handlers centrais.',
  },
  Q2: {
    en: 'Which internal modules participate in the primary execution flows, in what order, and how they hand off control.',
    pt: 'Quais módulos internos participam dos fluxos principais de execução, em que ordem e como transferem o controle.',
  },
  Q3: {
    en: 'Which explicit validation schemas, runtime guards, and boundary invariants protect system integrity.',
    pt: 'Quais contratos de validação, schemas explícitos e guardas protegem a integridade das fronteiras do sistema.',
  },
  Q4: {
    en: 'How data shapes are typed and transformed as they move across subsystem boundaries.',
    pt: 'Como os dados são tipados e transformados conforme atravessam as fronteiras entre subsistemas.',
  },
  Q5: {
    en: 'Which architectural boundaries, invariants, and evolution decisions are explicitly verifiable in docs and ADRs.',
    pt: 'Quais fronteiras arquiteturais, invariantes e decisões de evolução são explicitamente verificáveis em docs e ADRs.',
  },
  Q6: {
    en: 'What behaviors, edge cases, and security or correctness invariants the automated test suite explicitly verifies.',
    pt: 'Quais comportamentos, casos de borda e invariantes de segurança ou corretude a suíte de testes comprova.',
  },
  Q7: {
    en: 'Which environment variables, platform bindings, and runtime behaviors cannot be proven by static analysis alone.',
    pt: 'Quais variáveis de ambiente, bindings de plataforma e comportamentos de runtime não podem ser provados apenas por análise estática.',
  },
};

function composeChapterPages(
  discovery: DiscoveryItem,
  chapterId: string,
  chapterNumber: string,
  period: string,
  perspective: ReadingPerspective,
  contributors: BookContributor[],
  includePeoplePage: boolean,
  causalArc: CausalArc | null,
  closingComments: RepoDiscussionExcerpt[]
): StoryPage[] {
  const isDev = perspective === 'developer';
  const refs = toEvidenceRefs(discovery);
  const angle = discovery.perspectiveRelevance[perspective].angle;
  const pages: StoryPage[] = [];

  // 1. Calm Editorial Chapter Opening — uses a distinct Mental-Model Question Anchor for
  // Stage 4 Knowledge Units so the opening frames the question without duplicating body prose.
  const part = mapCategoryToEditorialPart(discovery.category, discovery.title);
  const partLabel = editorialPartEyebrow(part);
  const kuAnchor = discovery.knowledgeUnitMeta
    ? KNOWLEDGE_UNIT_OPENING_ANCHORS[discovery.knowledgeUnitMeta.benchmarkQuestion]
    : null;
  pages.push({
    id: `p-${perspective}-${chapterId}-open`,
    pageNumber: 0,
    chapterId,
    chapterNumber,
    layout: 'chapter-opening',
    eyebrow: bilingual(
      `${partLabel.default} · Chapter ${chapterNumber}`,
      `${partLabel.translations?.['pt-BR'] ?? partLabel.default} · Capítulo ${chapterNumber}`
    ),
    headline: bilingualEditorial(discovery.title),
    lead: kuAnchor
      ? bilingual(kuAnchor.en, kuAnchor.pt)
      : bilingualEditorial(discovery.editorialHypothesis),
    evidence: refs.slice(0, 2),
    classification: 'evidence_interpretation',
  });

  // 2. Main Editorial Body tailored to the discovery's recommended ChapterFormat
  if (discovery.chapterPotential.format === 'timeline') {
    const timelineEyebrow = discovery.title.includes('Migration')
      ? isDev
        ? 'Multi-Phase Migration Trail'
        : 'Platform Transition Milestones'
      : discovery.title.includes('Longitudinal')
        ? isDev
          ? 'Longitudinal Architecture Trail'
          : 'Product Evolution Across Eras'
        : isDev
          ? 'Verified Release & Milestone Trail'
          : 'Product Evolution Milestones';
    pages.push({
      id: `p-${perspective}-${chapterId}-body`,
      pageNumber: 0,
      chapterId,
      chapterNumber,
      layout: 'timeline',
      eyebrow: bilingualEditorial(timelineEyebrow),
      headline: bilingualEditorial(discovery.chapterPotential.readerTakeaway),
      lead: bilingualEditorial(angle),
      timelineEvents: discovery.evidence.slice(0, 4).map((ev) => ({
        date: ev.date ?? period,
        title: lt(trimFit(ev.identifier, 48)),
        detail: lt(trimFit(ev.summary, 118)),
        classification: ev.role === 'direct' ? 'verified_fact' : 'evidence_interpretation',
      })),
      evidence: refs,
      classification: 'verified_fact',
    });
  } else if (discovery.chapterPotential.format === 'comparative-evolution') {
    const isRenameStory = discovery.title.includes('Rename');
    pages.push({
      id: `p-${perspective}-${chapterId}-body`,
      pageNumber: 0,
      chapterId,
      chapterNumber,
      layout: 'evolution',
      eyebrow: bilingualEditorial(isRenameStory ? 'Vocabulary & Domain Shifts' : 'Verified Evidence vs. Unknowns'),
      headline: bilingualEditorial(discovery.chapterPotential.readerTakeaway),
      evolution: {
        beforeLabel: bilingualEditorial(
          isRenameStory
            ? 'Observed Domain & Concept Renames'
            : 'Observed Closed / Alternative Proposals'
        ),
        beforeText: lt(
          discovery.evidence
            .slice(0, 3)
            .map((e) => `${e.identifier}${e.date ? ` (${e.date})` : ''}: ${e.summary}`)
            .join(' · ')
        ),
        afterLabel: bilingualEditorial(isDev ? 'Architectural Interpretation' : 'Product Scope Interpretation'),
        afterText: bilingual(
          `${discovery.whyItMatters} ${angle}`,
          `${translateEditorialStringToPtBr(discovery.whyItMatters)} ${translateEditorialStringToPtBr(angle)}`
        ),
        whyItChanged: bilingual(
          `Unknown / Limitation: ${discovery.evidenceLimitations[0] ?? EDITORIAL_COPY.defaultReviewThreadsLimitation.en}`,
          `Lacuna / Limitação: ${translateEditorialStringToPtBr(discovery.evidenceLimitations[0] ?? EDITORIAL_COPY.defaultReviewThreadsLimitation.en)}`
        ),
      },
      evidence: refs,
      classification: 'evidence_interpretation',
    });
  } else if (discovery.chapterPotential.format === 'community-history') {
    pages.push({
      id: `p-${perspective}-${chapterId}-discussions`,
      pageNumber: 0,
      chapterId,
      chapterNumber,
      layout: 'discussion',
      eyebrow: bilingualEditorial('Public Threads & Stewardship'),
      headline: bilingualEditorial(discovery.chapterPotential.readerTakeaway),
      lead: bilingualEditorial(angle),
      discussions: discovery.evidence
        .filter((e) => e.sourceType === 'issue' || e.sourceType === 'pull_request')
        .slice(0, 3)
        .map((ev) => ({
          author: ev.author ?? 'contributor',
          originalQuote: ev.summary,
          context: lt(`${ev.proves} (${ev.doesNotProve})`),
          evidenceUrl: ev.url,
          evidenceLabel: ev.identifier,
          classification: 'verified_fact',
        })),
      evidence: refs,
      classification: 'verified_fact',
    });

    if (includePeoplePage && contributors.length > 0) {
      pages.push({
        id: `p-${perspective}-${chapterId}-people`,
        pageNumber: 0,
        chapterId,
        chapterNumber,
        layout: 'people',
        eyebrow: bilingual('Collective Authorship', 'Autoria Coletiva'),
        headline: bilingual('Public Contributors Observed', 'Contribuidores Públicos Observados'),
        lead: bilingual(
          'Commit counts never measure contribution quality; reviews, issue triage, and documentation are equally vital.',
          'Contagem de commits não mede qualidade de contribuição; revisões, triagem de issues e documentação são igualmente vitais.'
        ),
        contributors: contributors.slice(0, 8),
        evidence: refs.slice(0, 2),
        classification: 'verified_fact',
      });
    }
  } else if (
    discovery.chapterPotential.format === 'decision-analysis' ||
    discovery.chapterPotential.format === 'problem-solution'
  ) {
    pages.push({
      id: `p-${perspective}-${chapterId}-body`,
      pageNumber: 0,
      chapterId,
      chapterNumber,
      layout: 'decision',
      eyebrow: isDev
        ? bilingual('Engineering Investigation', 'Investigação de Engenharia')
        : bilingual('Product Decision Analysis', 'Análise de Decisão de Produto'),
      headline: bilingualEditorial(discovery.chapterPotential.readerTakeaway),
      decision: {
        question: bilingual(
          trimFit(discovery.editorialHypothesis, 260),
          trimFit(translateEditorialStringToPtBr(discovery.editorialHypothesis), 280)
        ),
        context: bilingual(
          trimFit(
            discovery.evidence
              .slice(0, 2)
              .map((e) =>
                `${e.identifier}${e.date ? ` (${e.date})` : ''}: ${trimFit(e.summary, 150)}`
              )
              .join(' '),
            300
          ),
          trimFit(
            discovery.evidence
              .slice(0, 2)
              .map((e) =>
                `${e.identifier}${e.date ? ` (${e.date})` : ''}: ${trimFit(translateEditorialStringToPtBr(e.summary), 160)}`
              )
              .join(' '),
            320
          )
        ),
        alternatives: [
          bilingual(
            trimFit(`Angle (${isDev ? 'Developer' : 'Product'}): ${angle}`, 220),
            trimFit(
              `Foco (${isDev ? 'Engenharia' : 'Produto'}): ${translateEditorialStringToPtBr(angle)}`,
              240
            )
          ),
          bilingual(
            trimFit(
              `What Remains Unknown: ${discovery.evidenceLimitations[0] ?? 'Deeper review comments not yet inspected.'}`,
              220
            ),
            trimFit(
              `O que permanece em aberto: ${translateEditorialStringToPtBr(discovery.evidenceLimitations[0] ?? 'Comentários de revisão mais profundos ainda não inspecionados.')}`,
              240
            )
          ),
        ],
        outcome: bilingual(
          trimFit(discovery.whyItMatters, 260),
          trimFit(translateEditorialStringToPtBr(discovery.whyItMatters), 280)
        ),
        classification: 'evidence_interpretation',
      },
      evidence: refs,
      classification: 'evidence_interpretation',
    });
  } else if (discovery.mechanismDossier) {
    // Mechanism-First Chapter Page: teaches HOW the software actually works (80% code/architecture, 20% citations)
    const mech = discovery.mechanismDossier;
    const confidenceBadgeEn =
      mech.confidence === 'verified_call_flow'
        ? 'Behavioral AST · Verified Call Flow'
        : mech.confidence === 'documented_architecture'
          ? 'Documented Architecture · Verified Invariants'
          : 'Static AST · Verified Modules & Contracts';
    const confidenceBadgePt =
      mech.confidence === 'verified_call_flow'
        ? 'AST Comportamental · Fluxo de Chamadas Verificado'
        : mech.confidence === 'documented_architecture'
          ? 'Arquitetura Documentada · Invariantes Verificados'
          : 'AST Estático · Módulos & Contratos Verificados';

    const detailBody = mech.detailsEn.slice(0, 5).map((enLine, idx) =>
      bilingual(enLine, mech.detailsPt[idx] ?? translateEditorialStringToPtBr(enLine))
    );

    if (mech.externalDeps.length > 0 || mech.pairedTests.length > 0) {
      const metaPartsEn: string[] = [];
      const metaPartsPt: string[] = [];
      if (mech.externalDeps.length > 0) {
        metaPartsEn.push(`Verified dependencies imported here: ${mech.externalDeps.slice(0, 6).join(', ')}.`);
        metaPartsPt.push(`Dependências verificadas importadas aqui: ${mech.externalDeps.slice(0, 6).join(', ')}.`);
      }
      if (mech.pairedTests.length > 0) {
        metaPartsEn.push(`Paired automated tests: ${mech.pairedTests.slice(0, 3).join(', ')}.`);
        metaPartsPt.push(`Testes automatizados pareados: ${mech.pairedTests.slice(0, 3).join(', ')}.`);
      }
      detailBody.push(bilingual(metaPartsEn.join(' '), metaPartsPt.join(' ')));
    }

    pages.push({
      id: `p-${perspective}-${chapterId}-body`,
      pageNumber: 0,
      chapterId,
      chapterNumber,
      layout: isDev ? 'technical' : 'narrative',
      eyebrow: bilingual(confidenceBadgeEn, confidenceBadgePt),
      headline: bilingual(
        trimFit(discovery.title, 140),
        trimFit(translateEditorialStringToPtBr(discovery.title), 150)
      ),
      lead: bilingual(
        trimFit(discovery.whyItMatters, 240),
        trimFit(translateEditorialStringToPtBr(discovery.whyItMatters), 260)
      ),
      architectureFlow:
        mech.verifiedFlowSteps.length >= 2 ? mech.verifiedFlowSteps.slice(0, 6) : undefined,
      body: detailBody,
      editorialCallouts: [
        ...(mech.runtimeLimitations[0]
          ? [
              {
                kind: 'note' as const,
                title: bilingual('Epistemic Boundary & Runtime Limits', 'Fronteira Epistêmica & Limites de Runtime'),
                body: bilingual(
                  trimFit(mech.runtimeLimitations.join(' '), 240),
                  trimFit(translateEditorialStringToPtBr(mech.runtimeLimitations.join(' ')), 260)
                ),
              },
            ]
          : []),
      ],
      evidence: refs,
      classification:
        mech.confidence === 'verified_call_flow' ? 'verified_fact' : 'evidence_interpretation',
    });
  } else {
    // architectural-investigation | technical-deep-dive | engineering-case-study | historical-narrative
    pages.push({
      id: `p-${perspective}-${chapterId}-body`,
      pageNumber: 0,
      chapterId,
      chapterNumber,
      layout: isDev ? 'technical' : 'narrative',
      eyebrow: isDev
        ? bilingual('Verified Technical Evidence', 'Evidência Técnica Verificada')
        : bilingual('Editorial Investigation', 'Investigação Editorial'),
      headline: bilingual(
        trimFit(discovery.chapterPotential.readerTakeaway, 140),
        trimFit(translateEditorialStringToPtBr(discovery.chapterPotential.readerTakeaway), 150)
      ),
      lead: bilingual(
        trimFit(angle, 220),
        trimFit(translateEditorialStringToPtBr(angle), 240)
      ),
      body: [
        bilingual(
          trimFit(discovery.whyItMatters, 260),
          trimFit(translateEditorialStringToPtBr(discovery.whyItMatters), 280)
        ),
        bilingual(
          `Direct Evidence: ${trimFit(
            discovery.evidence
              .slice(0, 2)
              .map((e) => `${e.identifier} — ${trimFit(e.summary, 150)}`)
              .join('; '),
            300
          )}`,
          `Evidência Direta: ${trimFit(
            discovery.evidence
              .slice(0, 2)
              .map((e) => `${e.identifier} — ${trimFit(translateEditorialStringToPtBr(e.summary), 160)}`)
              .join('; '),
            320
          )}`
        ),
      ],
      architectureFlow: (() => {
        const flowSource = discovery.evidence.find((e) => e.summary.includes('→'))?.summary;
        if (!flowSource) return undefined;
        const nodes = flowSource
          .split('→')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 5);
        return nodes.length >= 2 ? nodes : undefined;
      })(),
      editorialCallouts: [
        ...(discovery.evidenceLimitations[0]
          ? [
              {
                kind: 'note' as const,
                title: toLocalizedText(EDITORIAL_COPY.scopeAndEvidenceNote),
                body: bilingual(
                  trimFit(discovery.evidenceLimitations[0], 220),
                  trimFit(translateEditorialStringToPtBr(discovery.evidenceLimitations[0]), 240)
                ),
              },
            ]
          : []),
      ],
      evidence: refs,
      classification: 'evidence_interpretation',
    });
  }

  // 3-4. Multi-page Causal Deep-Dive Spread (Etapa 2B — T15 / T07)
  // Triggered only when a chapter has a verified cross-artifact causal arc (>= 2 nodes)
  // OR verbatim closing rationale comments on unmerged proposals. Always adds a balanced 2-page spread
  // so the next chapter's opening still lands cleanly on an odd LEFT page.
  const isUnshippedChapter =
    discovery.title.includes('Rejected Proposals') ||
    discovery.title.includes('Proposals That Never Shipped');
  const relevantClosingComments = isUnshippedChapter ? closingComments.slice(0, 3) : [];

  // Only emit extra causal-chain spreads when verified direct cross-artifact links exist
  // (never turn unproven chronological chore sequences into 2 filler pages).
  if (causalArc && causalArc.hasDirectCausalLinks && causalArc.nodes.length >= 2) {
    const arcRefs: EvidenceReference[] = causalArc.nodes.slice(0, 4).map((node) => ({
      id: `ev-causal-${chapterId}-${node.id}`,
      kind:
        node.kind === 'pull_request'
          ? 'pull_request'
          : node.kind === 'issue'
            ? 'issue'
            : node.kind === 'release'
              ? 'release'
              : 'commit',
      label: node.identifier,
      url: node.url,
      date: node.date,
      classification: causalArc.hasDirectCausalLinks ? 'verified_fact' : 'evidence_interpretation',
      note: lt(node.title),
    }));

    pages.push({
      id: `p-${perspective}-${chapterId}-causal-chain`,
      pageNumber: 0,
      chapterId,
      chapterNumber,
      layout: 'timeline',
      eyebrow: causalArc.hasDirectCausalLinks
        ? bilingual(
            'Causal Chain · Verified Cross-Artifact Links',
            'Cadeia Causal · Vínculos Verificados entre Artefatos'
          )
        : bilingual(
            'Subsystem Sequence · Chronological Trace',
            'Sequência de Subsistema · Rastro Cronológico'
          ),
      headline: causalArc.hasDirectCausalLinks
        ? bilingual(
            'How Linked Events Connected Across Issues, PRs & Commits',
            'Como Eventos Conectados se Ligaram entre Issues, PRs e Commits'
          )
        : bilingual(
            'How Structural Changes Unfolded Across the Same Subsystem',
            'Como Mudanças Estruturais se Desdobraram no Mesmo Subsistema'
          ),
      lead: bilingual(
        trimFit(causalArc.summary, 165),
        trimFit(translateEditorialStringToPtBr(causalArc.summary), 175)
      ),
      timelineEvents: causalArc.nodes.slice(0, 4).map((node) => {
        const outgoing = causalArc.edges.find((e) => e.fromId === node.id);
        const ptNote = outgoing
          ? outgoing.evidenceNote
              .replace(/ fixes\/closes /g, ' corrige/fecha ')
              .replace(/ reverts /g, ' reverte ')
              .replace(/ supersedes /g, ' substitui ')
              .replace(/ references /g, ' referencia ')
          : '';
        const detailEn = outgoing
          ? `${trimFit(node.title, 78)} — ${trimFit(outgoing.evidenceNote, 68)}`
          : trimFit(node.title, 118);
        const detailPt = outgoing
          ? `${trimFit(node.title, 78)} — ${trimFit(ptNote, 68)}`
          : trimFit(node.title, 118);
        return {
          date: node.date || period,
          title: lt(trimFit(node.identifier, 48)),
          detail: bilingual(detailEn, detailPt),
          classification:
            outgoing?.verifiedDirect || causalArc.hasDirectCausalLinks
              ? 'verified_fact'
              : 'evidence_interpretation',
        };
      }),
      evidence: arcRefs,
      classification: causalArc.hasDirectCausalLinks ? 'verified_fact' : 'evidence_interpretation',
    });

    if (relevantClosingComments.length > 0) {
      pages.push({
        id: `p-${perspective}-${chapterId}-closing-rationale`,
        pageNumber: 0,
        chapterId,
        chapterNumber,
        layout: 'discussion',
        eyebrow: toLocalizedText(EDITORIAL_COPY.rejectedAlternativesEyebrow),
        headline: toLocalizedText(EDITORIAL_COPY.rejectedAlternativesHeadline),
        lead: toLocalizedText(EDITORIAL_COPY.rejectedAlternativesLead),
        discussions: relevantClosingComments.map((c) => ({
          author: c.author,
          originalQuote: trimFit(c.body, 200),
          context: bilingual(
            `Closing comment on PR #${c.parentNumber}: "${trimFit(c.parentTitle, 64)}" (${c.date}).`,
            `Comentário de fechamento no PR #${c.parentNumber}: "${trimFit(c.parentTitle, 64)}" (${c.date}).`
          ),
          evidenceUrl: c.commentUrl,
          evidenceLabel: `PR #${c.parentNumber} closing note`,
          classification: 'verified_fact',
        })),
        evidence: relevantClosingComments.map((c) => ({
          id: `ev-closing-${chapterId}-${c.parentNumber}`,
          kind: 'pull_request' as const,
          label: `PR #${c.parentNumber} (@${c.author})`,
          url: c.commentUrl,
          date: c.date,
          classification: 'verified_fact' as const,
        })),
        classification: 'verified_fact',
      });
    }
  } else if (relevantClosingComments.length > 0) {
    // Dedicated closing-rationale spread when unmerged PRs have verbatim closing comments
    pages.push({
      id: `p-${perspective}-${chapterId}-closing-rationale`,
      pageNumber: 0,
      chapterId,
      chapterNumber,
      layout: 'discussion',
      eyebrow: toLocalizedText(EDITORIAL_COPY.rejectedAlternativesEyebrow),
      headline: toLocalizedText(EDITORIAL_COPY.rejectedAlternativesHeadline),
      lead: toLocalizedText(EDITORIAL_COPY.rejectedAlternativesLead),
      discussions: relevantClosingComments.map((c) => ({
        author: c.author,
        originalQuote: trimFit(c.body, 200),
        context: bilingual(
          `Closing comment on PR #${c.parentNumber}: "${trimFit(c.parentTitle, 64)}" (${c.date}).`,
          `Comentário de fechamento no PR #${c.parentNumber}: "${trimFit(c.parentTitle, 64)}" (${c.date}).`
        ),
        evidenceUrl: c.commentUrl,
        evidenceLabel: `PR #${c.parentNumber} closing note`,
        classification: 'verified_fact',
      })),
      evidence: relevantClosingComments.map((c) => ({
        id: `ev-closing-${chapterId}-${c.parentNumber}`,
        kind: 'pull_request' as const,
        label: `PR #${c.parentNumber} (@${c.author})`,
        url: c.commentUrl,
        date: c.date,
        classification: 'verified_fact' as const,
      })),
      classification: 'verified_fact',
    });
  }

  return pages;
}

/**
 * Book Composition Engine (Level 4 Intelligence).
 * Converts a verified BookEditorialPlan + EditorialDiscoveryCatalog into a
 * readable PerspectiveEdition with Opening, TOC, varied Chapter layouts, and Closing.
 */
export function composePerspectiveEdition(
  dataset: RawGitHubDataset,
  catalog: EditorialDiscoveryCatalog,
  plan: BookEditorialPlan,
  title: string,
  subtitle: string,
  period: string,
  contributors: BookContributor[]
): PerspectiveEdition {
  const { repo } = dataset;
  const perspective = plan.perspective;
  const isDev = perspective === 'developer';
  const discoveryById = new Map(catalog.discoveries.map((d) => [d.id, d]));

  const storyChapters: StoryChapter[] = [];
  const chapterGroups: Array<{ chapter: StoryChapter; pages: StoryPage[] }> = [];

  const TOC_PER_PAGE = 6;
  const eligibleChapterCount = plan.chapters.filter((p) =>
    discoveryById.has(p.primaryDiscoveryId)
  ).length;
  const hasFrontContributorsPage = eligibleChapterCount > TOC_PER_PAGE;

  const causalGraph = buildRepositoryCausalGraph(dataset);
  const knowledgeModel = buildRepositoryKnowledgeModel(dataset);
  const compiledDiagrams = compileRepositoryDiagrams(dataset, knowledgeModel);
  let attachedLayeredDiagram = false;
  let attachedExecutionDiagram = false;
  const usedCausalArcIds = new Set<string>();
  const closingComments = dataset.closedUnmergedComments ?? [];

  const PART_RANK: Record<EditorialBookPart, number> = {
    architecture: 0,
    features: 1,
    decisions: 2,
    gotchas: 3,
  };

  // Sort chapters by Editorial Part (I -> II -> III -> IV) BEFORE numbering
  // so chapter numbers (01, 02, 03...) and page numbers are always strictly sequential!
  const orderedPlanned = plan.chapters
    .map((planned, originalIndex) => {
      const discovery = discoveryById.get(planned.primaryDiscoveryId);
      if (!discovery) return null;
      const part = mapCategoryToEditorialPart(discovery.category, planned.title.default);
      return { planned, discovery, partRank: PART_RANK[part], originalIndex };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => a.partRank - b.partRank || a.originalIndex - b.originalIndex);

  for (let idx = 0; idx < orderedPlanned.length; idx++) {
    const { planned, discovery } = orderedPlanned[idx]!;
    const sequentialNumber = String(idx + 1).padStart(2, '0');

    const candidateArc = findCausalArcForDiscovery(causalGraph, discovery);
    const assignedArc =
      candidateArc && !usedCausalArcIds.has(candidateArc.id) ? candidateArc : null;
    if (assignedArc) {
      usedCausalArcIds.add(assignedArc.id);
    }

    const quickEn = trimFit(
      discovery.perspectiveRelevance[perspective]?.angle ||
        discovery.discoverySummary ||
        planned.introduction.default,
      190
    );
    const quickPt = trimFit(translateEditorialStringToPtBr(quickEn), 205);
    const guidedEn = trimFit(discovery.discoverySummary || planned.introduction.default, 280);
    const guidedPt = trimFit(translateEditorialStringToPtBr(guidedEn), 300);

    const storyChapter: StoryChapter = {
      id: planned.id,
      number: sequentialNumber,
      title: planned.title,
      introduction: planned.introduction,
      quickTakeaway: bilingual(quickEn, quickPt),
      guidedSummary: bilingual(guidedEn, guidedPt),
      estimatedMinutes: {
        quick: 1,
        guided: Math.max(2, Math.min(5, Math.ceil(discovery.evidence.length * 0.8))),
        deep: Math.max(5, Math.min(12, discovery.evidence.length * 2)),
      },
      explainer: buildChapterExplainer(discovery, planned.title, perspective),
      period: planned.period,
      category: discovery.category,
      evidenceCount: discovery.evidence.length,
    };
    storyChapters.push(storyChapter);

    const pages = composeChapterPages(
      discovery,
      storyChapter.id,
      storyChapter.number,
      planned.period,
      perspective,
      contributors,
      !hasFrontContributorsPage,
      assignedArc,
      closingComments
    );

    // Attach deterministically compiled, syntax-validated diagrams to the most relevant content page
    const targetContentPage = pages.find(
      (p) => p.layout === 'technical' || p.layout === 'narrative' || p.layout === 'decision'
    );
    if (targetContentPage) {
      const isExecutionChapter =
        discovery.knowledgeUnitMeta?.benchmarkQuestion === 'Q2' ||
        discovery.mechanismDossier?.kind === 'orchestration_pipeline';
      if (isExecutionChapter && compiledDiagrams.executionFlow && !attachedExecutionDiagram) {
        targetContentPage.diagram = compiledDiagrams.executionFlow;
        attachedExecutionDiagram = true;
      } else if (!attachedLayeredDiagram && compiledDiagrams.layeredArchitecture) {
        targetContentPage.diagram = compiledDiagrams.layeredArchitecture;
        attachedLayeredDiagram = true;
      } else if (!attachedExecutionDiagram && compiledDiagrams.executionFlow && !targetContentPage.diagram) {
        targetContentPage.diagram = compiledDiagrams.executionFlow;
        attachedExecutionDiagram = true;
      }
    }

    chapterGroups.push({ chapter: storyChapter, pages });
  }

  const openingBody: LocalizedText[] = [
    lt(trimFit(catalog.understanding.documentedPurpose, 220)),
  ];
  if (dataset.authorEdition?.foreword) {
    openingBody.push(
      bilingual(
        `Author's Foreword${dataset.authorEdition.verifiedBy ? ` (${dataset.authorEdition.verifiedBy})` : ''}: "${dataset.authorEdition.foreword}"`,
        `Prefácio do Autor${dataset.authorEdition.verifiedBy ? ` (${dataset.authorEdition.verifiedBy})` : ''}: "${dataset.authorEdition.foreword}"`
      )
    );
  } else {
    openingBody.push(
      bilingual(
        `Organized into ${storyChapters.length} editorial chapters spanning ${period} — exploring architecture, evolution, key trade-offs, and lessons learned.`,
        `Organizado em ${storyChapters.length} capítulos editoriais ao longo de ${period} — explorando arquitetura, evolução, decisões técnicas e lições aprendidas.`
      )
    );
  }

  const openingPage: StoryPage = {
    id: `p-${perspective}-opening`,
    pageNumber: 1,
    layout: 'opening',
    eyebrow: lt(`${repo.full_name} · ${period}`),
    headline: bilingualEditorial(title),
    lead: bilingualEditorial(subtitle),
    body: openingBody,
    evidence: [
      {
        id: `ev-open-${repo.name}`,
        kind: 'repository',
        label: repo.full_name,
        url: repo.html_url,
        classification: 'verified_fact',
      },
    ],
    classification: 'editorial_summary',
  };

  const coverage = catalog.understanding.researchCoverage;
  const latestEvidenceDate =
    coverage?.latestEvidenceDate ??
    dataset.latestEvidenceDate ??
    (repo.pushed_at || repo.updated_at).slice(0, 10);

  const orientationPage: StoryPage = {
    id: `p-${perspective}-orientation`,
    pageNumber: 3,
    layout: 'reader-orientation',
    eyebrow: bilingual(
      'Reader Orientation · How to Use This Book',
      'Orientação ao Leitor · Como Ler Este Livro'
    ),
    headline: bilingual(
      `Before You Read ${title}`,
      `Antes de Ler ${translateEditorialStringToPtBr(title)}`
    ),
    lead: isDev
      ? bilingual(
          'Designed for engineers exploring architecture, module boundaries, and documented technical trade-offs.',
          'Feito para engenheiros que exploram arquitetura, fronteiras de módulos e trade-offs técnicos documentados.'
        )
      : bilingual(
          'Designed for product builders and technical leaders exploring problem space, milestones, and ecosystem evolution.',
          'Feito para lideranças técnicas e de produto que exploram o problema, marcos e evolução do ecossistema.'
        ),
    orientation: {
      audience: isDev
        ? bilingual(
            `Developers familiar with ${repo.language ?? 'software engineering'} who want an evidence-backed mental model of ${repo.name}.`,
            `Desenvolvedores familiarizados com ${repo.language ?? 'engenharia de software'} que buscam um modelo mental baseado em evidências de ${repo.name}.`
          )
        : bilingual(
            `Product managers, founders, and contributors evaluating how ${repo.name}'s capabilities evolved.`,
            `Product managers, fundadores e contribuidores avaliando como as capacidades de ${repo.name} evoluíram.`
          ),
      prerequisites: dataset.manifestSummary
        ? bilingual(
            `Basic familiarity with ${dataset.manifestSummary.ecosystem} tooling (${dataset.manifestSummary.fileName}) and GitHub workflows.`,
            `Familiaridade básica com o ecossistema ${dataset.manifestSummary.ecosystem} (${dataset.manifestSummary.fileName}) e fluxos do GitHub.`
          )
        : bilingual(
            `General familiarity with ${repo.language ?? 'open-source software'} concepts.`,
            `Familiaridade geral com conceitos de ${repo.language ?? 'software open-source'}.`
          ),
      learningOutcomes: storyChapters
        .slice(0, 4)
        .map((c) =>
          bilingual(
            `${c.number}. ${trimFit(c.title.default, 72)}`,
            `${c.number}. ${trimFit(c.title.translations?.['pt-BR'] ?? translateEditorialStringToPtBr(c.title.default), 72)}`
          )
        ),
      latestEvidenceDate,
      sourcesInvestigated: coverage?.sourcesInvestigated.slice(0, 6) ?? [
        'README.md',
        'Pull requests & issues',
        'Releases & commits',
      ],
      sourcesUnavailable: coverage?.sourcesUnavailable.slice(0, 3) ?? [
        'GitHub Discussions & full git commit graph',
      ],
    },
    evidence: [
      {
        id: `ev-orient-${repo.name}`,
        kind: 'repository',
        label: `${repo.full_name} (as of ${latestEvidenceDate})`,
        url: repo.html_url,
        date: latestEvidenceDate,
        classification: 'verified_fact',
      },
    ],
    classification: 'editorial_summary',
  };

  const scopePage: StoryPage = {
    id: `p-${perspective}-scope`,
    pageNumber: 4,
    layout: 'narrative',
    eyebrow: bilingual(
      `Research Coverage · Evidence Through ${latestEvidenceDate}`,
      `Cobertura da Pesquisa · Evidências até ${latestEvidenceDate}`
    ),
    headline: bilingual('Archive Scope & System Baseline', 'Escopo do Arquivo & Linha de Base'),
    lead: bilingual(
      trimFit(catalog.understanding.technicalNature, 150),
      trimFit(translateEditorialStringToPtBr(catalog.understanding.technicalNature), 150)
    ),
    body: [
      bilingual(
        `Sources Investigated: ${trimFit((coverage?.sourcesInvestigated ?? ['Repository metadata', 'README']).join(', '), 195)}.`,
        `Fontes Investigadas: ${trimFit(
          (coverage?.sourcesInvestigated ?? ['Repository metadata', 'README'])
            .map(translateSourceInvestigatedToPtBr)
            .join(', '),
          210
        )}.`
      ),
      bilingual(
        `Known Gaps & Boundaries: ${trimFit(catalog.understanding.researchLimitations[0] ?? 'Public REST archive sample only.', 185)}`,
        `Limites & Lacunas Conhecidas: ${trimFit(translateEditorialStringToPtBr(catalog.understanding.researchLimitations[0] ?? 'Amostra pública via REST API.'), 185)}`
      ),
      dataset.manifestSummary
        ? bilingual(
            `Manifest Baseline (${dataset.manifestSummary.fileName}): ${trimFit(
              [
                dataset.manifestSummary.workspaces.length > 0
                  ? `${dataset.manifestSummary.workspaces.length} workspaces`
                  : null,
                dataset.manifestSummary.dependencies.length > 0
                  ? `dependencies include ${dataset.manifestSummary.dependencies.slice(0, 5).join(', ')}`
                  : null,
              ]
                .filter(Boolean)
                .join(' · ') || `${dataset.manifestSummary.ecosystem} project manifest`,
              175
            )}.`,
            `Manifesto Base (${dataset.manifestSummary.fileName}): ${trimFit(
              [
                dataset.manifestSummary.workspaces.length > 0
                  ? `${dataset.manifestSummary.workspaces.length} workspaces`
                  : null,
                dataset.manifestSummary.dependencies.length > 0
                  ? `dependências incluem ${dataset.manifestSummary.dependencies.slice(0, 5).join(', ')}`
                  : null,
              ]
                .filter(Boolean)
                .join(' · ') || `manifesto ${dataset.manifestSummary.ecosystem}`,
              175
            )}.`
          )
        : bilingual(
            `Top-Level Modules: ${trimFit(catalog.understanding.topLevelModules.slice(0, 8).join(', ') || 'Single-root repository layout', 165)}.`,
            `Módulos Principais: ${trimFit(catalog.understanding.topLevelModules.slice(0, 8).join(', ') || 'Estrutura de repositório raiz única', 165)}.`
          ),
    ],
    evidence: [
      ...(dataset.manifestSummary
        ? [
            {
              id: 'ev-scope-manifest',
              kind: 'repository' as const,
              label: dataset.manifestSummary.fileName,
              url: dataset.manifestSummary.url,
              date: latestEvidenceDate,
              classification: 'verified_fact' as const,
            },
          ]
        : []),
      {
        id: `ev-scope-repo-${repo.name}`,
        kind: 'repository',
        label: repo.full_name,
        url: repo.html_url,
        date: latestEvidenceDate,
        classification: 'verified_fact',
      },
    ],
    classification: 'verified_fact',
  };

  // Paginate Table of Contents cleanly (max 6 chapters per sheet so Flipbook pages never clip).
  // When > 6 chapters exist, use a full 2-page TOC spread (p.3-p.4) + Scope & Contributors spread (p.5-p.6)
  // so Chapter 01 always starts on an odd LEFT page and pairs cleanly with its body on the RIGHT page.
  const needsMultiPageToc = chapterGroups.length > TOC_PER_PAGE;
  const frontMatterCount = needsMultiPageToc ? 6 : 4;

  let cursor = frontMatterCount + 1;
  const tocEntries = chapterGroups.map(({ chapter, pages }) => {
    const entry = {
      chapterId: chapter.id,
      chapterNumber: chapter.number,
      title: chapter.title,
      period: chapter.period,
      startPageNumber: cursor,
      category: chapter.category,
      part: mapCategoryToEditorialPart(chapter.category, chapter.title.default),
    };
    cursor += pages.length;
    return entry;
  });

  const pages: StoryPage[] = [];
  if (!needsMultiPageToc) {
    const tocPage: StoryPage = {
      id: `p-${perspective}-toc`,
      pageNumber: 2,
      layout: 'table-of-contents',
      eyebrow: bilingual('Editorial Contents', 'Sumário Editorial'),
      headline: bilingual('Table of Contents', 'Sumário'),
      lead: bilingual(
        'Organized into four reading pillars — click any chapter to flip straight to it.',
        'Organizado nos quatro pilares do repositório — clique em qualquer capítulo para folhear.'
      ),
      tocEntries,
      evidence: [],
      classification: 'editorial_summary',
    };
    pages.push(
      { ...openingPage, pageNumber: 1 },
      tocPage,
      { ...orientationPage, pageNumber: 3 },
      { ...scopePage, pageNumber: 4 }
    );
  } else {
    const tocPage1: StoryPage = {
      id: `p-${perspective}-toc-1`,
      pageNumber: 3,
      layout: 'table-of-contents',
      eyebrow: bilingual('Editorial Contents (Part I)', 'Sumário Editorial (Parte I)'),
      headline: bilingual('Table of Contents', 'Sumário'),
      lead: bilingual(
        'Organized into four reading pillars — click any chapter to flip straight to it.',
        'Organizado nos quatro pilares do repositório — clique em qualquer capítulo para folhear.'
      ),
      tocEntries: tocEntries.slice(0, TOC_PER_PAGE),
      evidence: [],
      classification: 'editorial_summary',
    };
    const tocPage2: StoryPage = {
      id: `p-${perspective}-toc-2`,
      pageNumber: 4,
      layout: 'table-of-contents',
      eyebrow: bilingual('Contents (Part II) · Continued', 'Sumário (Parte II) · Continuação'),
      headline: bilingual('Table of Contents (cont.)', 'Sumário (cont.)'),
      lead: bilingual(
        `Chapters ${String(TOC_PER_PAGE + 1).padStart(2, '0')}–${String(storyChapters.length).padStart(2, '0')} based on verified archive volume.`,
        `Capítulos ${String(TOC_PER_PAGE + 1).padStart(2, '0')}–${String(storyChapters.length).padStart(2, '0')} baseados no volume de evidências verificadas.`
      ),
      tocEntries: tocEntries.slice(TOC_PER_PAGE),
      evidence: [],
      classification: 'editorial_summary',
    };
    const contributorsFrontPage: StoryPage = {
      id: `p-${perspective}-contributors-overview`,
      pageNumber: 6,
      layout: 'people',
      eyebrow: bilingual(
        'Collective Authorship · Observed Domains',
        'Autoria Coletiva · Domínios Observados'
      ),
      headline: bilingual('Contributors & Subsystem Footprint', 'Contribuidores & Pegada por Subsistema'),
      lead: bilingual(
        'Observed public contributors and their verified domain focus across sampled pull requests and commits.',
        'Contribuidores públicos observados e seus domínios técnicos verificados nos pull requests e commits analisados.'
      ),
      contributors: contributors.slice(0, 8),
      evidence: [
        {
          id: `ev-front-contrib-${repo.name}`,
          kind: 'repository',
          label: `${repo.full_name} contributors`,
          url: `${repo.html_url}/graphs/contributors`,
          classification: 'verified_fact',
        },
      ],
      classification: 'verified_fact',
    };
    pages.push(
      { ...openingPage, pageNumber: 1 },
      { ...orientationPage, pageNumber: 2 },
      tocPage1,
      tocPage2,
      { ...scopePage, pageNumber: 5 },
      contributorsFrontPage
    );
  }

  let pageNum = frontMatterCount + 1;
  for (const group of chapterGroups) {
    for (const p of group.pages) {
      pages.push({ ...p, pageNumber: pageNum });
      pageNum += 1;
    }
  }

  // Ensure Closing Reflection lands on an odd LEFT page so Reference Index pairs on the RIGHT page
  const closingPage: StoryPage = {
    id: `p-${perspective}-closing`,
    pageNumber: pageNum,
    layout: 'closing',
    eyebrow: bilingual(
      'Closing Reflection & Research Transparency',
      'Reflexão Final & Transparência da Pesquisa'
    ),
    headline: bilingual(
      'What the Archive Reveals — and What Remains Open',
      'O Que o Arquivo Revela — e o Que Permanece em Aberto'
    ),
    lead: bilingual(
      `Every chapter in this ${isDev ? 'Developer' : 'Product / Business'} edition traces back to public evidence in ${repo.full_name} (through ${latestEvidenceDate}).`,
      `Cada capítulo desta edição ${isDev ? 'Developer' : 'Produto / Negócios'} aponta para evidências verificáveis em ${repo.full_name} (até ${latestEvidenceDate}).`
    ),
    body: [
      bilingual(
        `Research Limitations: ${trimFit(catalog.understanding.researchLimitations[0] ?? EDITORIAL_COPY.defaultRestSampleLimitation.en, 180)}`,
        `Limitações da Pesquisa: ${trimFit(
          translateEditorialStringToPtBr(
            catalog.understanding.researchLimitations[0] ?? EDITORIAL_COPY.defaultRestSampleLimitation.en
          ),
          195
        )}`
      ),
      bilingual(
        catalog.researchPriorities.length > 0
          ? `Recommended Next Investigations: ${trimFit(catalog.researchPriorities.slice(0, 2).join(' '), 180)}`
          : 'Inspect linked issues, PRs, and releases directly on GitHub for full thread context.',
        catalog.researchPriorities.length > 0
          ? `Próximas Investigações Recomendadas: ${trimFit(
              catalog.researchPriorities.slice(0, 2).map(translateEditorialStringToPtBr).join(' '),
              195
            )}`
          : 'Inspecione as issues, PRs e releases vinculadas diretamente no GitHub para o contexto completo.'
      ),
    ],
    evidence: [
      {
        id: `ev-close-${repo.name}`,
        kind: 'repository',
        label: `Explore ${repo.full_name} on GitHub`,
        url: repo.html_url,
        classification: 'verified_fact',
      },
    ],
    classification: 'editorial_summary',
  };
  pages.push(closingPage);
  pageNum += 1;

  // Deduplicated, traceable Reference Index collected round-robin across ALL chapters
  // so every chapter in a multi-chapter book is represented instead of exhausting 10 slots in Ch. 01-03.
  const seenUrls = new Set<string>();
  const refEntries: Array<{
    id: string;
    kind: EvidenceReference['kind'];
    label: string;
    url: string;
    date?: string;
  }> = [];
  const pushRef = (ev: EvidenceReference) => {
    if (!ev.url || seenUrls.has(ev.url) || refEntries.length >= 10) return false;
    seenUrls.add(ev.url);
    refEntries.push({
      id: ev.id,
      kind: ev.kind,
      label: ev.label,
      url: ev.url,
      date: ev.date,
    });
    return true;
  };

  // Pass 1: 1 primary non-repository citation from each chapter
  for (const group of chapterGroups) {
    const primaryEv = group.pages
      .flatMap((p) => p.evidence)
      .find((ev) => ev.kind !== 'repository' && ev.url && !seenUrls.has(ev.url));
    if (primaryEv) pushRef(primaryEv);
  }
  // Pass 2: fill remaining slots with secondary non-repository citations across chapters
  for (const group of chapterGroups) {
    for (const ev of group.pages.flatMap((p) => p.evidence)) {
      if (ev.kind === 'repository') continue;
      if (refEntries.length >= 10) break;
      pushRef(ev);
    }
    if (refEntries.length >= 10) break;
  }
  // Pass 3: fallback to remaining page sources (e.g. manifest/README/repo) if < 10
  for (const p of pages) {
    for (const ev of p.evidence) {
      if (refEntries.length >= 10) break;
      pushRef(ev);
    }
    if (refEntries.length >= 10) break;
  }

  pages.push({
    id: `p-${perspective}-references`,
    pageNumber: pageNum,
    layout: 'reference-index',
    eyebrow: bilingual(
      'Source Traceability · Original GitHub Archive',
      'Rastreabilidade de Fontes · Arquivo Original no GitHub'
    ),
    headline: bilingual('Reference Index', 'Índice de Referências'),
    lead: bilingual(
      `${refEntries.length} primary GitHub sources verified through ${latestEvidenceDate}. Click any entry to inspect the original artifact.`,
      `${refEntries.length} fontes primárias do GitHub verificadas até ${latestEvidenceDate}. Clique em qualquer item para inspecionar o artefato original.`
    ),
    referenceIndex: refEntries,
    evidence: [
      {
        id: `ev-ref-root-${repo.name}`,
        kind: 'repository',
        label: repo.full_name,
        url: repo.html_url,
        date: latestEvidenceDate,
        classification: 'verified_fact',
      },
    ],
    classification: 'verified_fact',
  });

  return {
    perspective,
    subtitle: isDev
      ? bilingual(
          'Architecture, internal boundaries, engineering challenges & verified trade-offs',
          'Arquitetura, fronteiras internas, desafios de engenharia e trade-offs verificados'
        )
      : bilingual(
          'Problem space, product evolution, release milestones & community feedback',
          'Espaço do problema, evolução do produto, marcos de release e feedback da comunidade'
        ),
    editorialNote: lt(plan.editorialRationale),
    chapters: storyChapters,
    pages,
  };
}
