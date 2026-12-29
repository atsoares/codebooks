import { bilingual } from '../../src/lib/i18n';
import type { DiscoveryItem } from '../../src/types/editorial';
import type {
  ChapterExplainer,
  ChapterExplainerEvidenceItem,
  ChapterExplainerExercise,
  LocalizedText,
  ReadingPerspective,
} from '../../src/types/storybook';
import { translateEditorialStringToPtBr } from './ptBrEditorial';

function cleanSentence(raw: string, max = 260): string {
  // Strip raw README emoji TOC bullet runs (e.g. "- 💡 What is X? - 🎮 Get Started - 🔥 Latest...")
  const stripped = raw
    .replace(
      /(?:^|\s)[-*•]\s*[\p{Extended_Pictographic}\uFE0F\u200D]+\s+(?:[A-Z0-9][^-\n]{0,36}?)(?=\s+[-*•]\s*[\p{Extended_Pictographic}\uFE0F\u200D]+|\s*$)/gu,
      ' '
    )
    .replace(
      /(?:^|\s)[-*•]\s*[\p{Extended_Pictographic}\uFE0F\u200D]+\s+(?:[A-Za-z0-9?&/]+\s+){1,4}(?=[A-Z][a-zA-Z0-9]+\s+(?:is|are|was|provides|offers|enables|helps|builds|transforms)\b)/gu,
      ' '
    )
    .replace(/\s+/g, ' ')
    .trim();
  const clean = stripped.length >= 24 ? stripped : raw.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const slice = clean.slice(0, max - 1);
  const lastSpace = slice.lastIndexOf(' ');
  return `${(lastSpace > 80 ? slice.slice(0, lastSpace) : slice).replace(/[,;:.-]+$/, '')}…`;
}

function parseLineRange(url: string): { start: number; end: number } | undefined {
  const m = url.match(/#L(\d+)(?:-L(\d+))?$/);
  if (!m) return undefined;
  const start = Number(m[1]);
  const end = m[2] ? Number(m[2]) : start;
  if (!Number.isFinite(start) || start <= 0) return undefined;
  return { start, end: Math.max(start, end) };
}

function extractFilePathFromUrl(url: string): string | undefined {
  const m = url.match(/\/blob\/[^/]+\/([^#?]+)/);
  return m ? decodeURI(m[1]) : undefined;
}

function buildSimpleExplanation(
  discovery: DiscoveryItem,
  chapterTitle: LocalizedText,
  perspective: ReadingPerspective
): LocalizedText {
  const angle = discovery.perspectiveRelevance[perspective]?.angle ?? '';
  const summary = discovery.discoverySummary || angle;
  const titleEn = chapterTitle.default;
  const titlePt = chapterTitle.translations?.['pt-BR'] ?? translateEditorialStringToPtBr(titleEn);

  let framingEn: string;
  let framingPt: string;

  switch (discovery.category) {
    case 'origins':
      framingEn = `In plain terms, "${titleEn}" explains what problem this project was created to solve and how its top-level pieces are organized so you know where everything lives before reading any code.`;
      framingPt = `Em termos simples, "${titlePt}" explica qual problema este projeto nasceu para resolver e como suas partes principais estão organizadas para você se localizar antes de abrir o código.`;
      break;
    case 'technical_decisions':
      framingEn = `In plain terms, "${titleEn}" shows why the team chose this approach over alternatives — and what trade-offs or boundaries they intentionally accepted.`;
      framingPt = `Em termos simples, "${titlePt}" mostra por que o time escolheu este caminho em vez de outras alternativas — e quais trade-offs ou limites aceitou conscientemente.`;
      break;
    case 'engineering_challenges':
      framingEn = `In plain terms, "${titleEn}" highlights real edge cases, incidents, or constraints that surfaced in practice so you do not repeat the same mistakes.`;
      framingPt = `Em termos simples, "${titlePt}" destaca casos extremos, incidentes ou limites reais que apareceram na prática para você não repetir os mesmos erros.`;
      break;
    default:
      framingEn = `In plain terms, "${titleEn}" breaks down how this part of the system works in practice and why it matters for understanding the whole repository.`;
      framingPt = `Em termos simples, "${titlePt}" explica como esta parte do sistema funciona na prática e por que ela é essencial para entender o repositório inteiro.`;
      break;
  }

  const coreEn = cleanSentence(summary, 220);
  const corePt = cleanSentence(translateEditorialStringToPtBr(coreEn), 235);

  return bilingual(`${framingEn} ${coreEn}`, `${framingPt} ${corePt}`);
}

function buildTechnicalExplanation(discovery: DiscoveryItem): LocalizedText {
  const dossier = discovery.mechanismDossier;
  if (dossier) {
    const filesPartEn =
      dossier.files.length > 0
        ? `Key files: ${dossier.files.slice(0, 4).join(', ')}.`
        : '';
    const filesPartPt =
      dossier.files.length > 0
        ? `Arquivos-chave: ${dossier.files.slice(0, 4).join(', ')}.`
        : '';
    const symbolsPartEn =
      dossier.keySymbols.length > 0
        ? ` Core symbols: ${dossier.keySymbols.slice(0, 5).join(', ')}.`
        : '';
    const symbolsPartPt =
      dossier.keySymbols.length > 0
        ? ` Símbolos centrais: ${dossier.keySymbols.slice(0, 5).join(', ')}.`
        : '';
    const flowPartEn =
      dossier.verifiedFlowSteps.length > 0
        ? ` Verified flow: ${dossier.verifiedFlowSteps.slice(0, 5).join(' → ')}.`
        : '';
    const flowPartPt =
      dossier.verifiedFlowSteps.length > 0
        ? ` Fluxo verificado: ${dossier.verifiedFlowSteps.slice(0, 5).join(' → ')}.`
        : '';
    const limitPartEn =
      dossier.runtimeLimitations.length > 0
        ? ` Boundary: ${cleanSentence(dossier.runtimeLimitations[0]!, 150)}`
        : '';
    const limitPartPt =
      dossier.runtimeLimitations.length > 0
        ? ` Limite: ${cleanSentence(translateEditorialStringToPtBr(dossier.runtimeLimitations[0]!), 160)}`
        : '';

    return bilingual(
      `${filesPartEn}${symbolsPartEn}${flowPartEn}${limitPartEn}`.trim(),
      `${filesPartPt}${symbolsPartPt}${flowPartPt}${limitPartPt}`.trim()
    );
  }

  const artifacts = discovery.evidence
    .slice(0, 4)
    .map((e) => e.identifier)
    .join(', ');
  const summaryEn = cleanSentence(discovery.discoverySummary, 240);
  const summaryPt = cleanSentence(translateEditorialStringToPtBr(summaryEn), 250);
  const tailEn = artifacts ? ` Grounded in verified artifacts: ${artifacts}.` : '';
  const tailPt = artifacts ? ` Ancorado nos artefatos verificados: ${artifacts}.` : '';

  return bilingual(`${summaryEn}${tailEn}`, `${summaryPt}${tailPt}`);
}

function buildCodeEvidenceList(discovery: DiscoveryItem): ChapterExplainerEvidenceItem[] {
  return discovery.evidence.slice(0, 5).map((ev) => {
    const lineRange = ev.lineRange ?? parseLineRange(ev.url);
    const filePath = extractFilePathFromUrl(ev.url);
    const provesEn = cleanSentence(ev.proves || ev.summary || ev.identifier, 180);
    const provesPt = cleanSentence(translateEditorialStringToPtBr(provesEn), 195);

    return {
      label: ev.identifier,
      ...(filePath ? { filePath } : {}),
      ...(lineRange ? { lineRange } : {}),
      url: ev.url,
      proves: bilingual(provesEn, provesPt),
    };
  });
}

function buildPracticalExercise(
  discovery: DiscoveryItem,
  evidenceList: ChapterExplainerEvidenceItem[]
): ChapterExplainerExercise {
  const dossier = discovery.mechanismDossier;
  const primaryArtifact = evidenceList[0];

  if (dossier && (dossier.files.length > 0 || dossier.verifiedFlowSteps.length > 0)) {
    const primaryFile = dossier.files[0] ?? primaryArtifact?.label ?? 'the entrypoint module';
    const secondFile = dossier.files[1];
    const symbols = dossier.keySymbols.slice(0, 3).join(', ');

    const steps: LocalizedText[] = [
      bilingual(
        `Open \`${primaryFile}\` and locate ${symbols ? `the main symbols (${symbols})` : 'the primary exported entrypoint'}.`,
        `Abra \`${primaryFile}\` e localize ${symbols ? `os símbolos principais (${symbols})` : 'o ponto de entrada exportado principal'}.`
      ),
      secondFile
        ? bilingual(
            `Trace how data or control flows from \`${primaryFile}\` into \`${secondFile}\` and write down the input/output contract in your own words.`,
            `Rastreie como dados ou controle fluem de \`${primaryFile}\` para \`${secondFile}\` e anote o contrato de entrada/saída com suas próprias palavras.`
          )
        : bilingual(
            'Identify one validation guard or error path inside the module and note what happens when invalid input arrives.',
            'Identifique uma validação ou caminho de erro dentro do módulo e anote o que acontece quando uma entrada inválida chega.'
          ),
      bilingual(
        'Try explaining this mechanism in 3 sentences to someone who has never seen this repository.',
        'Tente explicar este mecanismo em 3 frases para alguém que nunca viu este repositório.'
      ),
    ];

    const answerEn =
      dossier.verifiedFlowSteps.length > 0
        ? `Verified sequence: ${dossier.verifiedFlowSteps.slice(0, 5).join(' → ')} (anchored in ${primaryFile}).`
        : `Core responsibilities live in ${dossier.files.slice(0, 3).join(', ')}${symbols ? ` via ${symbols}` : ''}.`;
    const answerPt =
      dossier.verifiedFlowSteps.length > 0
        ? `Sequência verificada: ${dossier.verifiedFlowSteps.slice(0, 5).join(' → ')} (ancorada em ${primaryFile}).`
        : `As responsabilidades centrais ficam em ${dossier.files.slice(0, 3).join(', ')}${symbols ? ` via ${symbols}` : ''}.`;

    return {
      goal: bilingual(
        'Reproduce the real execution path in code so the architecture becomes concrete.',
        'Reproduzir o caminho real de execução no código para tornar a arquitetura concreta.'
      ),
      steps,
      checkQuestion: bilingual(
        `Without looking back at the text, which file initiates this mechanism and what are the main steps/symbols involved?`,
        `Sem olhar o texto novamente, qual arquivo inicia este mecanismo e quais são as etapas/símbolos principais envolvidos?`
      ),
      answerHint: bilingual(answerEn, answerPt),
    };
  }

  // Decision / Evolution / Challenge / Origins exercise
  const targetRef = primaryArtifact?.label ?? 'the linked GitHub artifact';
  const answerSummaryEn = cleanSentence(
    primaryArtifact?.proves.default || discovery.discoverySummary,
    190
  );
  const answerSummaryPt = cleanSentence(translateEditorialStringToPtBr(answerSummaryEn), 205);

  return {
    goal: bilingual(
      'Investigate the primary historical artifact and evaluate the engineering trade-off behind it.',
      'Investigar o artefato histórico principal e avaliar o trade-off de engenharia por trás dele.'
    ),
    steps: [
      bilingual(
        `Open the primary evidence (${targetRef}) and read the exact change or rationale recorded by the maintainers.`,
        `Abra a evidência principal (${targetRef}) e leia a mudança ou justificativa exata registrada pelos mantenedores.`
      ),
      bilingual(
        'List one alternative design the team could have picked and why it would have introduced a different trade-off.',
        'Liste uma alternativa de design que o time poderia ter escolhido e explique qual trade-off diferente ela traria.'
      ),
      bilingual(
        'Note one open question that still cannot be answered from static history alone.',
        'Anote uma pergunta em aberto que ainda não pode ser respondida apenas pelo histórico estático.'
      ),
    ],
    checkQuestion: bilingual(
      `What concrete evidence in ${targetRef} justifies the main conclusion of this chapter?`,
      `Qual evidência concreta em ${targetRef} sustenta a conclusão principal deste capítulo?`
    ),
    answerHint: bilingual(
      `${targetRef}: ${answerSummaryEn}`,
      `${targetRef}: ${answerSummaryPt}`
    ),
  };
}

/**
 * Deterministic 4-Lens Chapter Explainer Engine (P2).
 * Builds Simple, Technical, Code Evidence, and Practical Exercise lenses for every chapter
 * with zero LLM calls and full en/pt-BR parity.
 */
export function buildChapterExplainer(
  discovery: DiscoveryItem,
  chapterTitle: LocalizedText,
  perspective: ReadingPerspective
): ChapterExplainer {
  const codeEvidence = buildCodeEvidenceList(discovery);
  return {
    simple: buildSimpleExplanation(discovery, chapterTitle, perspective),
    technical: buildTechnicalExplanation(discovery),
    codeEvidence,
    practicalExercise: buildPracticalExercise(discovery, codeEvidence),
  };
}
