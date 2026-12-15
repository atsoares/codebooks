import type { JournalSection } from '../types/notebook';

export interface JournalEntryDto {
  section: JournalSection;
  filename: string;
  title: string;
  markdown: string;
  updatedAt: string;
}

export interface JournalSnapshotResponse {
  repoConfigured: boolean;
  llmConfigured: boolean;
  entries: JournalEntryDto[];
  error?: string;
}

export interface PencilDraftProposal {
  draftId: string;
  section: JournalSection;
  suggestedFilename: string;
  title: string;
  markdownContent: string;
  mode: 'entry' | 'weekly-review';
  providerUsed: string;
}

export async function fetchJournalSnapshot(): Promise<JournalSnapshotResponse> {
  const res = await fetch('/api/journal');
  if (!res.ok) {
    throw new Error(`Falha ao carregar repositório local (${res.status})`);
  }
  return (await res.json()) as JournalSnapshotResponse;
}

export async function requestEntryDraft(
  rawText: string,
  targetSection?: JournalSection
): Promise<PencilDraftProposal> {
  const res = await fetch('/api/drafts/entry', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rawText, targetSection }),
  });
  const data = (await res.json()) as PencilDraftProposal & { error?: string };
  if (!res.ok) {
    throw new Error(data.error ?? 'Erro ao gerar rascunho a lápis.');
  }
  return data;
}

export async function requestWeeklyReviewDraft(
  weekId?: string
): Promise<PencilDraftProposal> {
  const res = await fetch('/api/drafts/weekly-review', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ weekId }),
  });
  const data = (await res.json()) as PencilDraftProposal & { error?: string };
  if (!res.ok) {
    throw new Error(data.error ?? 'Erro ao gerar rascunho de revisão semanal.');
  }
  return data;
}

export async function commitConfirmedDraft(payload: {
  section: JournalSection;
  filename: string;
  markdownContent: string;
}): Promise<JournalEntryDto> {
  const res = await fetch('/api/entries/commit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...payload,
      confirmedByUser: true,
    }),
  });
  const data = (await res.json()) as { entry?: JournalEntryDto; error?: string };
  if (!res.ok || !data.entry) {
    throw new Error(data.error ?? 'Erro ao gravar arquivo confirmado no disco.');
  }
  return data.entry;
}
