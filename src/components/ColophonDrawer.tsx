import { downloadStoryBookMarkdown } from '../lib/exportBookMarkdown';
import type { ReadingLanguage } from '../lib/i18n';
import { resolveLocalizedText, type ReadingPerspective, type StoryBook } from '../types/storybook';

interface ColophonDrawerProps {
  book: StoryBook;
  perspective?: ReadingPerspective;
  readingLanguage: ReadingLanguage;
  onClose: () => void;
}

/**
 * Proposal 01 — Optional Colophon & Engine Dossier Slide-Over Drawer.
 * Built with Design System primitives (.ds-*) and clean internal padding.
 */
export function ColophonDrawer({
  book,
  perspective = 'developer',
  readingLanguage,
  onClose,
}: ColophonDrawerProps) {
  const isPt = readingLanguage === 'pt-BR';
  const locale = isPt ? 'pt-BR' : 'en-US';
  const trackedEntries = book.livingBook?.trackedBlobShas
    ? Object.entries(book.livingBook.trackedBlobShas)
    : [];
  const latestChangelog = book.livingBook?.changelog[0];

  return (
    <div
      className="colophon-drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={isPt ? 'Dossiê do Motor e Colophon' : 'Engine Dossier and Colophon'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="colophon-drawer-panel">
        <header className="colophon-drawer-header">
          <div>
            <p className="colophon-drawer-eyebrow">
              {isPt ? 'VISÃO OPCIONAL · FICHA TÉCNICA' : 'OPTIONAL VIEW · COLOPHON'}
            </p>
            <h2 className="colophon-drawer-title">
              {isPt ? 'Dossiê do Motor' : 'Engine Dossier'}
            </h2>
          </div>
          <button
            type="button"
            className="ds-icon-btn"
            aria-label={isPt ? 'Fechar ✕' : 'Close ✕'}
            onClick={onClose}
          >
            ✕
          </button>
        </header>

        <div className="colophon-drawer-body">
          <section className="colophon-section">
            <h3 className="colophon-section-title">
              {isPt ? 'MOTOR EDITORIAL' : 'EDITORIAL ENGINE'}
            </h3>
            <div className="colophon-qg-badge" style={{ marginBottom: 8 }}>
              {book.editorialEngine?.mode === 'llm_editorial'
                ? isPt
                  ? `EDIÇÃO NARRATIVA · ${book.editorialEngine?.model ?? 'AI'}`
                  : `NARRATIVE EDITION · ${book.editorialEngine?.model ?? 'AI'}`
                : isPt
                  ? 'MOTOR DETERMINÍSTICO (4 NÍVEIS)'
                  : 'DETERMINISTIC ENGINE (4-LEVEL)'}
            </div>
            <p className="colophon-text" style={{ marginBottom: 0 }}>
              {book.editorialEngine?.mode === 'llm_editorial'
                ? isPt
                  ? 'Evidências mineradas deterministamente no Git + 1 chamada One-Shot de prosa editorial bilíngue (links e SHAs 100% verificados).'
                  : 'Deterministically mined Git evidence + 1 guarded One-Shot bilingual editorial prose pass (100% verified links & SHAs).'
                : isPt
                  ? 'Gerado 100% pelo motor editorial determinístico sem chamada externa de LLM.'
                  : 'Generated 100% by the deterministic editorial engine with zero external LLM calls.'}
            </p>
            {book.editorialEngine?.mode !== 'llm_editorial' &&
              book.editorialEngine?.fallbackReason && (
                <p
                  className="colophon-text"
                  style={{ marginTop: 6, marginBottom: 0, fontSize: '0.78rem', opacity: 0.78 }}
                >
                  <strong>{isPt ? 'Motivo do fallback:' : 'Fallback reason:'}</strong>{' '}
                  <code>{book.editorialEngine.fallbackReason}</code>
                </p>
              )}
          </section>

          {book.qualityReport && (
            <section className="colophon-section">
              <div className="colophon-qg-badge">
                {isPt ? 'QUALIDADE' : 'QUALITY GATE'} · {book.qualityReport.score} / 100 ·{' '}
                {book.qualityReport.passed
                  ? isPt
                    ? 'APROVADO'
                    : 'PASSED'
                  : isPt
                    ? 'REVISAR'
                    : 'NEEDS REVIEW'}
              </div>
              <p className="colophon-text">
                {resolveLocalizedText(book.provenanceNote, readingLanguage)}
              </p>
            </section>
          )}

          <section className="colophon-section">
            <h3 className="colophon-section-title">
              {isPt ? 'ARQUIVO INVESTIGADO' : 'INVESTIGATED ARCHIVE'}
            </h3>
            <div className="colophon-stats-grid">
              <div>
                <strong>{book.evidenceSummary.commitsAnalyzed.toLocaleString(locale)}</strong> commits
              </div>
              <div>
                <strong>{book.evidenceSummary.pullRequestsAnalyzed.toLocaleString(locale)}</strong> PRs
              </div>
              <div>
                <strong>{book.evidenceSummary.issuesAnalyzed.toLocaleString(locale)}</strong> issues
              </div>
              <div>
                <strong>{book.evidenceSummary.releasesAnalyzed.toLocaleString(locale)}</strong> releases
              </div>
            </div>
            <p className="colophon-text" style={{ marginTop: 10, marginBottom: 0 }}>
              <strong>{book.evidenceSummary.contributorsObserved.toLocaleString(locale)}</strong>{' '}
              {isPt ? 'contribuidores observados' : 'observed contributors'}
              {book.latestEvidenceDate ? (
                <>
                  {' · '}
                  {isPt ? 'até ' : 'through '}
                  <code>{book.latestEvidenceDate}</code>
                </>
              ) : null}
            </p>
          </section>

          {book.livingBook && (
            <section className="colophon-section">
              <h3 className="colophon-section-title">
                {isPt
                  ? `EDIÇÃO VIVA · N. ${book.livingBook.editionNumber}`
                  : `LIVING EDITION · NO. ${book.livingBook.editionNumber}`}
              </h3>
              <p className="colophon-text" style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5 }}>
                HEAD: <code>{book.livingBook.lastIndexedSha.slice(0, 7)}</code> ·{' '}
                {book.livingBook.lastIndexedAt}
              </p>
              {latestChangelog?.affectedChapters && latestChangelog.affectedChapters.length > 0 && (
                <p className="colophon-text" style={{ fontSize: 12, marginBottom: 0 }}>
                  {isPt ? 'Capítulos atualizados:' : 'Updated chapters:'}{' '}
                  {latestChangelog.affectedChapters
                    .map((c) => `Ch.${c.chapterNumber} (${c.changedFiles.join(', ')})`)
                    .join(', ')}
                </p>
              )}
            </section>
          )}

          {trackedEntries.length > 0 && (
            <section className="colophon-section">
              <h3 className="colophon-section-title">
                {isPt ? 'GIT BLOB SHAS MONITORADOS' : 'TRACKED GIT BLOB SHAS'}
              </h3>
              <ul className="colophon-sha-list">
                {trackedEntries.map(([filePath, sha]) => {
                  const changed = latestChangelog?.changedKeyFiles?.includes(filePath);
                  return (
                    <li key={filePath}>
                      <code>{filePath}</code>
                      <span className="colophon-sha-hash">
                        {sha.slice(0, 7)}
                        {changed ? (isPt ? ' (alterado)' : ' (changed)') : ''}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>

        <footer className="colophon-drawer-footer">
          <button
            type="button"
            className="ds-btn ds-btn-secondary"
            onClick={() => downloadStoryBookMarkdown(book, perspective, readingLanguage)}
          >
            {isPt ? 'Exportar .md' : 'Export .md'}
          </button>
          <button type="button" className="ds-btn ds-btn-primary" onClick={onClose}>
            {isPt ? 'Fechar' : 'Close'}
          </button>
        </footer>
      </aside>
    </div>
  );
}
