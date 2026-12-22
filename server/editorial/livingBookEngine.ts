import { bilingual } from '../../src/lib/i18n';
import {
  resolveLocalizedText,
  type LivingAffectedChapter,
  type LivingBookState,
  type LivingEditionEntry,
  type PerspectiveEdition,
  type StoryBook,
} from '../../src/types/storybook';
import type { RawGitHubDataset } from '../github/githubClient';

const MAX_CHANGELOG_ENTRIES = 10;

function computeChangedKeyFiles(
  prevShas: Record<string, string> | undefined,
  nextShas: Record<string, string> | undefined
): string[] {
  if (!prevShas || !nextShas) return [];
  const allPaths = new Set([...Object.keys(prevShas), ...Object.keys(nextShas)]);
  const changed: string[] = [];
  for (const filePath of allPaths) {
    if (prevShas[filePath] !== nextShas[filePath]) {
      changed.push(filePath);
    }
  }
  return changed.sort();
}

function mapChangedFilesToAffectedChapters(
  edition: PerspectiveEdition,
  changedFiles: string[]
): LivingAffectedChapter[] {
  if (changedFiles.length === 0) return [];
  const affected: LivingAffectedChapter[] = [];

  for (const ch of edition.chapters) {
    const chapterPages = edition.pages.filter((p) => p.chapterId === ch.id);
    const chapterUrls = chapterPages
      .flatMap((p) => p.evidence)
      .map((ev) => `${ev.label} ${ev.url}`.toLowerCase());

    const matchedFiles = changedFiles.filter((filePath) => {
      const lower = filePath.toLowerCase();
      if (chapterUrls.some((u) => u.includes(lower))) return true;
      if (lower.startsWith('readme') && ch.category === 'origins') return true;
      if (
        (lower.includes('architecture') ||
          lower.includes('design') ||
          lower.includes('contributing') ||
          lower === 'package.json' ||
          lower === 'gemfile' ||
          lower === 'cargo.toml' ||
          lower === 'go.mod' ||
          lower === 'pyproject.toml' ||
          lower === 'cmakelists.txt') &&
        ch.category === 'architectural_evolution'
      ) {
        return true;
      }
      if (
        (lower.includes('changelog') || lower.includes('history') || lower.includes('releases')) &&
        ch.category === 'product_evolution'
      ) {
        return true;
      }
      return false;
    });

    if (matchedFiles.length > 0) {
      affected.push({
        chapterId: ch.id,
        chapterNumber: ch.number,
        chapterTitle: resolveLocalizedText(ch.title),
        changedFiles: matchedFiles,
      });
    }
  }

  return affected;
}

function resolveHeadSha(dataset: RawGitHubDataset): string {
  return (
    dataset.gitArchive?.headSha ??
    dataset.commits[0]?.sha ??
    dataset.historicalCommits?.[dataset.historicalCommits.length - 1]?.sha ??
    'unknown'
  );
}

function shortSha(sha: string): string {
  return sha === 'unknown' ? 'unknown' : sha.slice(0, 7);
}

function injectChangelogIntoClosingPage(
  edition: PerspectiveEdition,
  livingBook: LivingBookState
): void {
  const closingPage = edition.pages.find((p) => p.layout === 'closing');
  if (!closingPage) return;

  const latest = livingBook.changelog[0];
  if (!latest) return;

  const recentLines = livingBook.changelog
    .slice(0, 3)
    .map(
      (entry) =>
        `Edition ${entry.editionNumber} (${entry.indexedAt} · ${shortSha(entry.headSha)}): ${entry.summary}`
    )
    .join(' | ');

  const recentLinesPt = livingBook.changelog
    .slice(0, 3)
    .map(
      (entry) =>
        `Edição ${entry.editionNumber} (${entry.indexedAt} · ${shortSha(entry.headSha)}): ${entry.summary}`
    )
    .join(' | ');

  const livingLine = bilingual(
    `Living Edition Changelog — ${recentLines}`,
    `Histórico de Edições Vivas — ${recentLinesPt}`
  );

  const existingBody = closingPage.body ?? [];
  const filtered = existingBody.filter(
    (b) => !resolveLocalizedText(b).startsWith('Living Edition Changelog —')
  );
  closingPage.body = [...filtered, livingLine];
}

/**
 * Computes and attaches incremental Living Book state (`editionNumber`, `lastIndexedSha`,
 * and `Living Edition Changelog`) to a generated StoryBook (Etapa 2C).
 *
 * - First publication starts at Edition 1.
 * - Re-analyzing at the exact same `headSha` is idempotent (preserves current editionNumber).
 * - When `headSha` advances, increments `editionNumber`, records `previousSha..headSha` commit delta
 *   and newly discovered chapters, and appends a dated entry to the book's closing page changelog.
 */
export function applyLivingBookState(
  newBook: StoryBook,
  previousBook: StoryBook | null,
  dataset: RawGitHubDataset,
  nowIso: string = new Date().toISOString()
): StoryBook {
  const indexedAt = nowIso.slice(0, 10);
  const headSha = resolveHeadSha(dataset);
  const currentChapters = newBook.editions.developer.chapters;
  const currentTitles = currentChapters.map((c) => resolveLocalizedText(c.title));

  const prevLiving = previousBook?.livingBook;
  const prevSha = prevLiving?.lastIndexedSha;
  const prevChangelog = prevLiving?.changelog ?? [];
  const trackedBlobShas =
    dataset.keyFileBlobShas && Object.keys(dataset.keyFileBlobShas).length > 0
      ? { ...dataset.keyFileBlobShas }
      : undefined;
  const changedKeyFiles = computeChangedKeyFiles(prevLiving?.trackedBlobShas, trackedBlobShas);
  const affectedChapters = mapChangedFilesToAffectedChapters(
    newBook.editions.developer,
    changedKeyFiles
  );

  let livingBook: LivingBookState;

  if (!previousBook || !prevLiving) {
    const initialEntry: LivingEditionEntry = {
      editionNumber: 1,
      indexedAt,
      headSha,
      newCommitsCount: newBook.evidenceSummary.commitsAnalyzed,
      chaptersCount: currentChapters.length,
      addedChapters: [],
      summary: `Initial publication (${currentChapters.length} chapters indexed from ${newBook.evidenceSummary.commitsAnalyzed.toLocaleString()} commits).`,
    };
    livingBook = {
      editionNumber: 1,
      lastIndexedSha: headSha,
      lastIndexedAt: indexedAt,
      trackedBlobShas,
      changelog: [initialEntry],
    };
  } else if (prevSha === headSha && headSha !== 'unknown' && changedKeyFiles.length === 0) {
    // Idempotent refresh at identical HEAD and unchanged tracked file blob SHAs
    livingBook = {
      editionNumber: prevLiving.editionNumber,
      lastIndexedSha: prevSha,
      lastIndexedAt: indexedAt,
      trackedBlobShas: trackedBlobShas ?? prevLiving.trackedBlobShas,
      changelog: prevChangelog,
    };
  } else {
    const prevTitlesSet = new Set(
      previousBook.editions.developer.chapters.map((c) =>
        resolveLocalizedText(c.title).toLowerCase()
      )
    );
    const addedChapters = currentTitles.filter((t) => !prevTitlesSet.has(t.toLowerCase()));
    const newCommitsCount =
      dataset.gitArchive?.newCommitsSincePrevious ??
      Math.max(
        0,
        newBook.evidenceSummary.commitsAnalyzed - previousBook.evidenceSummary.commitsAnalyzed
      );
    const nextEdition = prevLiving.editionNumber + 1;

    const deltaParts: string[] = [];
    if (newCommitsCount > 0) {
      deltaParts.push(`+${newCommitsCount.toLocaleString()} new commit${newCommitsCount === 1 ? '' : 's'} since ${shortSha(prevSha ?? 'unknown')}`);
    } else {
      deltaParts.push(`Updated to ${shortSha(headSha)} from ${shortSha(prevSha ?? 'unknown')}`);
    }
    if (addedChapters.length > 0) {
      deltaParts.push(
        `${addedChapters.length} new chapter${addedChapters.length === 1 ? '' : 's'} (${addedChapters.slice(0, 2).join(', ')})`
      );
    } else {
      deltaParts.push(`${currentChapters.length} chapters refreshed`);
    }
    if (changedKeyFiles.length > 0) {
      deltaParts.push(`Key files changed: ${changedKeyFiles.join(', ')}`);
    }
    if (affectedChapters.length > 0) {
      deltaParts.push(
        `Affected chapters: ${affectedChapters.map((c) => `Ch. ${c.chapterNumber}`).join(', ')}`
      );
    }

    const nextEntry: LivingEditionEntry = {
      editionNumber: nextEdition,
      indexedAt,
      headSha,
      previousSha: prevSha,
      newCommitsCount,
      chaptersCount: currentChapters.length,
      addedChapters,
      ...(changedKeyFiles.length > 0 ? { changedKeyFiles } : {}),
      ...(affectedChapters.length > 0 ? { affectedChapters } : {}),
      summary: `${deltaParts.join(' · ')}.`,
    };

    livingBook = {
      editionNumber: nextEdition,
      lastIndexedSha: headSha,
      lastIndexedAt: indexedAt,
      trackedBlobShas: trackedBlobShas ?? prevLiving.trackedBlobShas,
      changelog: [nextEntry, ...prevChangelog].slice(0, MAX_CHANGELOG_ENTRIES),
    };
  }

  newBook.livingBook = livingBook;
  injectChangelogIntoClosingPage(newBook.editions.developer, livingBook);
  injectChangelogIntoClosingPage(newBook.editions.product, livingBook);

  return newBook;
}
