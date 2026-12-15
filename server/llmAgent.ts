import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import {
  ALLOWED_SECTIONS,
  isValidSection,
  type JournalEntry,
  type JournalSection,
} from './repoAccess';

export interface DraftProposal {
  draftId: string;
  section: JournalSection;
  suggestedFilename: string;
  title: string;
  markdownContent: string;
  mode: 'entry' | 'weekly-review';
  providerUsed: string;
}

export interface EntryDraftInput {
  rawText: string;
  targetSection?: JournalSection;
  templates: Record<JournalSection, string>;
  todayIso?: string;
}

export interface WeeklyReviewDraftInput {
  weekId?: string;
  entries: JournalEntry[];
  reviewTemplate: string;
}

export interface LlmDraftService {
  generateEntryDraft(input: EntryDraftInput): Promise<DraftProposal>;
  generateWeeklyReviewDraft(input: WeeklyReviewDraftInput): Promise<DraftProposal>;
}

const EntryLlmResponseSchema = z.object({
  section: z.enum(ALLOWED_SECTIONS),
  slug: z.string().min(1),
  title: z.string().min(1),
  markdownContent: z.string().min(10),
});

const ReviewLlmResponseSchema = z.object({
  title: z.string().min(1),
  markdownContent: z.string().min(10),
});

export function toSafeSlug(input: string): string {
  const slug = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return slug || 'nota-rapida';
}

export function getIsoWeekInfo(date = new Date()): {
  weekId: string;
  weekRange: string;
} {
  const utc = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  const weekStr = String(weekNo).padStart(2, '0');
  const weekId = `${utc.getUTCFullYear()}-W${weekStr}`;

  // Monday and Sunday of that ISO week
  const monday = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const currentDay = monday.getUTCDay() || 7;
  monday.setUTCDate(monday.getUTCDate() - (currentDay - 1));
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);

  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  return {
    weekId,
    weekRange: `${fmt(monday)} to ${fmt(sunday)}`,
  };
}

function buildFallbackEntryDraft(input: EntryDraftInput): DraftProposal {
  const section: JournalSection =
    input.targetSection && isValidSection(input.targetSection)
      ? input.targetSection
      : 'studies';
  const today = input.todayIso ?? new Date().toISOString().slice(0, 10);
  const firstLine = input.rawText.trim().split('\n')[0]?.slice(0, 64) || 'Nova Nota';
  const slug = toSafeSlug(firstLine);
  const filename =
    section === 'reviews'
      ? `${getIsoWeekInfo().weekId}.md`
      : `${today}-${slug}.md`;

  const template = input.templates[section] ?? `# ${firstLine}\n`;
  const filled = template
    .replace(/<Topic>|<Short Title>|<Working Title>/g, firstLine)
    .replace(/`YYYY-MM-DD`/g, `\`${today}\``)
    .trimEnd();

  const markdownContent = `${filled}\n\n## Notas Livres Capturadas\n\n${input.rawText.trim()}\n`;

  return {
    draftId: crypto.randomUUID(),
    section,
    suggestedFilename: filename,
    title: firstLine,
    markdownContent,
    mode: 'entry',
    providerUsed: 'local-template-fallback (configure GEMINI_API_KEY no .env para síntese Gemini)',
  };
}

function buildFallbackWeeklyReview(input: WeeklyReviewDraftInput): DraftProposal {
  const info = getIsoWeekInfo();
  const weekId = input.weekId ?? info.weekId;
  const recent = input.entries.filter((e) => e.section !== 'reviews').slice(0, 8);

  const studiesList =
    recent
      .filter((e) => e.section === 'studies')
      .map((e) => `- **${e.title}** (\`${e.filename}\`)`)
      .join('\n') || '- *(Nenhuma nota de estudo registrada ainda nesta semana)*';

  const experimentsList =
    recent
      .filter((e) => e.section === 'experiments')
      .map((e) => `- **${e.title}** (\`${e.filename}\`)`)
      .join('\n') || '- *(Nenhum experimento registrado ainda nesta semana)*';

  const explainedList =
    recent
      .filter((e) => e.section === 'articles' || e.section === 'videos')
      .map((e) => `- **${e.title}** (\`${e.filename}\`)`)
      .join('\n') || '- *(Nenhum artigo ou vídeo rascunhado nesta semana)*';

  const markdownContent = `# Weekly Review — ${weekId}

- **Week Range:** \`${info.weekRange}\`
- **Focus Theme (Optional):** \`Síntese de Decisões da Semana\`

## What I Studied

${studiesList}

## What I Built

${experimentsList}

## What I Understood

- *(Configure \`GEMINI_API_KEY\` no \`.env\` local para síntese automática de raciocínio de decisões com Gemini, ou edite este rascunho a lápis diretamente na folha antes de confirmar.)*

## What Remains Unclear

- Quais hipóteses das notas acima ainda precisam de um experimento curto para fechar a lacuna?

## What I Explained or Wrote

${explainedList}

## What I Will Do Next

- **Next Reading:** Revisar as perguntas abertas nas notas desta semana.
- **Next Small Experiment:** Validar a hipótese mais arriscada em um teste local curto.
- **Next Explanation / Review:** Consolidar a decisão principal em uma nota curta.
`;

  return {
    draftId: crypto.randomUUID(),
    section: 'reviews',
    suggestedFilename: `${weekId}.md`,
    title: `Weekly Review — ${weekId}`,
    markdownContent,
    mode: 'weekly-review',
    providerUsed: 'local-template-fallback (configure GEMINI_API_KEY no .env para síntese Gemini)',
  };
}

export class GeminiDraftService implements LlmDraftService {
  private readonly apiKey: string | undefined;
  private readonly model: string;

  constructor(options?: { apiKey?: string; model?: string }) {
    this.apiKey = options?.apiKey?.trim() || undefined;
    this.model = options?.model?.trim() || 'gemini-2.5-flash';
  }

  async generateEntryDraft(input: EntryDraftInput): Promise<DraftProposal> {
    if (!this.apiKey) {
      return buildFallbackEntryDraft(input);
    }

    const today = input.todayIso ?? new Date().toISOString().slice(0, 10);
    const chosenSection = input.targetSection ?? 'studies';
    const templateContent = input.templates[chosenSection] ?? '';

    const ai = new GoogleGenAI({ apiKey: this.apiKey });

    const prompt = `Você é o agente editorial do caderno pessoal "Brainstorm Engineer Journal".
Sua tarefa é estruturar o texto livre do usuário em um rascunho Markdown ("rascunho a lápis") fiel ao template real do repositório.

REGRAS OBRIGATÓRIAS:
1. Retorne APENAS JSON válido no formato: { "section": "${chosenSection}", "slug": "kebab-case-curto", "title": "Título conciso", "markdownContent": "..." }.
2. NÃO use YAML frontmatter. Siga exatamente o estilo do template abaixo (H1 + bullets de metadados no topo + seções ##).
3. Data de hoje: ${today}.
4. Preserve o idioma e a voz do usuário (bilíngue PT/EN técnico é esperado).
5. Foque no raciocínio, hipóteses, dúvidas reais e decisões — NUNCA despeje definições enciclopédicas de termos técnicos nem invente evidências/benchmarks.
6. Preencha de forma leve e concisa, sem burocracia; omita placeholders vazios desnecessários se não houver informação.

TEMPLATE DE REFERÊNCIA (${chosenSection}/):
\`\`\`markdown
${templateContent}
\`\`\`

TEXTO LIVRE DO USUÁRIO:
"""
${input.rawText.trim()}
"""`;

    const response = await ai.models.generateContent({
      model: this.model,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        temperature: 0.35,
      },
    });

    const rawJson = response.text?.trim() ?? '';
    const parsed = EntryLlmResponseSchema.parse(JSON.parse(rawJson));
    const section = input.targetSection ?? parsed.section;
    const filename =
      section === 'reviews'
        ? `${getIsoWeekInfo().weekId}.md`
        : `${today}-${toSafeSlug(parsed.slug)}.md`;

    return {
      draftId: crypto.randomUUID(),
      section,
      suggestedFilename: filename,
      title: parsed.title,
      markdownContent: parsed.markdownContent.trim(),
      mode: 'entry',
      providerUsed: `gemini:${this.model}`,
    };
  }

  async generateWeeklyReviewDraft(input: WeeklyReviewDraftInput): Promise<DraftProposal> {
    if (!this.apiKey) {
      return buildFallbackWeeklyReview(input);
    }

    const info = getIsoWeekInfo();
    const weekId = input.weekId ?? info.weekId;
    const recentEntries = input.entries
      .filter((e) => e.section !== 'reviews')
      .slice(0, 12);

    const contextDigest =
      recentEntries.length > 0
        ? recentEntries
            .map(
              (e) =>
                `### [${e.section}/${e.filename}]\n${e.markdown.slice(0, 1400)}`
            )
            .join('\n\n---\n\n')
        : '(Nenhuma entrada encontrada nas pastas de conteúdo ainda.)';

    const ai = new GoogleGenAI({ apiKey: this.apiKey });

    const prompt = `Você é o agente de síntese de tomada de decisão semanal do "Brainstorm Engineer Journal".
Cruze as entradas reais do repositório abaixo e proponha o rascunho de \`reviews/${weekId}.md\`.

REGRAS COGNITIVAS INVIOLÁVEIS (MVP-07):
1. Retorne APENAS JSON válido no formato: { "title": "Weekly Review — ${weekId}", "markdownContent": "..." }.
2. Siga fielmente a estrutura de \`weekly-review.template.md\` (sem YAML frontmatter; Week Range: \`${info.weekRange}\`).
3. Em "What I Understood" e "What Remains Unclear", explique **POR QUE as decisões foram tomadas, quais trade-offs foram pesados e quais lacunas de estudo ainda faltam conectar**.
4. PROIBIDO despejar definições enciclopédicas ou explicações de dicionário de termos técnicos.
5. Nunca invente fatos, experimentos ou resultados que não estejam nas entradas fornecidas.

TEMPLATE DE REVIEW SEMANAL:
\`\`\`markdown
${input.reviewTemplate}
\`\`\`

ENTRADAS RECENTES DO REPOSITÓRIO:
${contextDigest}`;

    const response = await ai.models.generateContent({
      model: this.model,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        temperature: 0.3,
      },
    });

    const rawJson = response.text?.trim() ?? '';
    const parsed = ReviewLlmResponseSchema.parse(JSON.parse(rawJson));

    return {
      draftId: crypto.randomUUID(),
      section: 'reviews',
      suggestedFilename: `${weekId}.md`,
      title: parsed.title,
      markdownContent: parsed.markdownContent.trim(),
      mode: 'weekly-review',
      providerUsed: `gemini:${this.model}`,
    };
  }
}
