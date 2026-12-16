import crypto from 'node:crypto';
import {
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

/**
 * 100% local, offline template structurer (zero external AI / zero API keys).
 */
export function buildLocalEntryDraft(input: EntryDraftInput): DraftProposal {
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

  const markdownContent = `${filled}\n\n## Notas\n\n${input.rawText.trim()}\n`;

  return {
    draftId: crypto.randomUUID(),
    section,
    suggestedFilename: filename,
    title: firstLine,
    markdownContent,
    mode: 'entry',
    providerUsed: 'local-template',
  };
}

/**
 * 100% local, offline weekly review template builder from recent repository entries.
 */
export function buildLocalWeeklyReviewDraft(
  input: WeeklyReviewDraftInput
): DraftProposal {
  const info = getIsoWeekInfo();
  const weekId = input.weekId ?? info.weekId;
  const recent = input.entries.filter((e) => e.section !== 'reviews').slice(0, 8);

  const studiesList =
    recent
      .filter((e) => e.section === 'studies')
      .map((e) => `- **${e.title}** (\`${e.filename}\`)`)
      .join('\n') || '- *(Nenhuma nota de estudo registrada)*';

  const experimentsList =
    recent
      .filter((e) => e.section === 'experiments')
      .map((e) => `- **${e.title}** (\`${e.filename}\`)`)
      .join('\n') || '- *(Nenhum experimento registrado)*';

  const explainedList =
    recent
      .filter((e) => e.section === 'articles' || e.section === 'videos')
      .map((e) => `- **${e.title}** (\`${e.filename}\`)`)
      .join('\n') || '- *(Nenhum artigo ou vídeo rascunhado)*';

  const markdownContent = `# Weekly Review — ${weekId}

- **Week Range:** \`${info.weekRange}\`
- **Focus Theme (Optional):** \`Revisão Semanal\`

## What I Studied

${studiesList}

## What I Built

${experimentsList}

## What I Understood

- 

## What Remains Unclear

- 

## What I Explained or Wrote

${explainedList}

## What I Will Do Next

- **Next Reading:** 
- **Next Small Experiment:** 
- **Next Explanation / Review:** 
`;

  return {
    draftId: crypto.randomUUID(),
    section: 'reviews',
    suggestedFilename: `${weekId}.md`,
    title: `Weekly Review — ${weekId}`,
    markdownContent,
    mode: 'weekly-review',
    providerUsed: 'local-template',
  };
}
