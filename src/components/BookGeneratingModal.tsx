import type { ReadingLanguage } from '../lib/i18n';

interface BookGeneratingModalProps {
  readingLanguage: ReadingLanguage;
}

/**
 * Global book-opening / generation modal rendered at the App level so clicking any
 * repository from Explore, My Shelf, /collections, or /u/:username immediately shows
 * consistent visual progress while loading `/book/:owner/:repo`.
 */
export function BookGeneratingModal({ readingLanguage }: BookGeneratingModalProps) {
  const isPt = readingLanguage === 'pt-BR';
  return (
    <div className="ds-modal-backdrop" role="dialog" aria-modal="true" aria-live="polite">
      <div className="ds-modal cb-generating-modal">
        <div className="cb-book-loader" aria-hidden="true">
          <div className="cb-book-loader-cover cb-book-loader-left" />
          <div className="cb-book-loader-cover cb-book-loader-right" />
          <div className="cb-book-loader-page cb-book-loader-page-1" />
          <div className="cb-book-loader-page cb-book-loader-page-2" />
          <div className="cb-book-loader-page cb-book-loader-page-3" />
        </div>
        <h2 className="cb-generating-title">
          {isPt ? 'Escrevendo o livro…' : 'Writing your book…'}
        </h2>
        <p className="cb-generating-sub">
          {isPt
            ? 'Lendo o repositório e montando os capítulos'
            : 'Reading the repository and composing chapters'}
        </p>
        <div className="cb-generating-bar" aria-hidden="true">
          <div className="cb-generating-bar-fill" />
        </div>
      </div>
    </div>
  );
}
