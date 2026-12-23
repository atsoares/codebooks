import type { ReadingLanguage } from '../lib/i18n';

interface BookGeneratingModalProps {
  readingLanguage: ReadingLanguage;
}

/**
 * Global book-opening / generation modal (Proposal 01 — Code-to-Pages Spread).
 * Left page types live repository code in JetBrains Mono while the right page
 * materializes into Newsreader book prose, respecting the 2-pattern Design System.
 */
export function BookGeneratingModal({ readingLanguage }: BookGeneratingModalProps) {
  const isPt = readingLanguage === 'pt-BR';
  return (
    <div className="ds-modal-backdrop" role="dialog" aria-modal="true" aria-live="polite">
      <div className="ds-modal cb-generating-modal">
        <div className="cb-spread-loader" aria-hidden="true">
          {/* Left Page: Dark Code Editor Typing Live */}
          <div className="cb-spread-loader-page cb-spread-loader-code">
            <div className="cb-spread-code-lines">
              <span className="cb-code-line cb-code-line-1 cb-code-accent">&lt;git.log /&gt;</span>
              <span className="cb-code-line cb-code-line-2 cb-code-muted">parse(commits)</span>
              <span className="cb-code-line cb-code-line-3 cb-code-sky">arc.compose(ch)</span>
              <span className="cb-code-line cb-code-line-4 cb-code-green">
                bind(&lt;Book /&gt;)
                <span className="cb-code-cursor" />
              </span>
            </div>
            <div className="cb-spread-code-footer">&lt; /&gt; ast</div>
          </div>

          {/* Center Spine Shadow */}
          <div className="cb-spread-loader-gutter" />

          {/* Right Page: Warm Archival Book Prose Materializing */}
          <div className="cb-spread-loader-page cb-spread-loader-paper">
            <div className="cb-spread-paper-content">
              <div className="cb-spread-paper-heading">{isPt ? 'Capítulo I' : 'Chapter I'}</div>
              <span className="cb-prose-stroke cb-prose-stroke-1" />
              <span className="cb-prose-stroke cb-prose-stroke-2" />
              <span className="cb-prose-stroke cb-prose-stroke-3" />
              <div className="cb-prose-active-row">
                <span className="cb-prose-stroke cb-prose-stroke-4" />
                <span className="cb-prose-cursor" />
              </div>
            </div>
            <div className="cb-spread-paper-folio">p. 01</div>
          </div>
        </div>

        <h2 className="cb-generating-title">
          {isPt ? 'Compilando seu livro…' : 'Compiling your book…'}
        </h2>
        <p className="cb-generating-sub">
          <span className="cb-generating-monogram">&lt; /&gt;</span>{' '}
          {isPt
            ? 'traduzindo commits em capítulos'
            : 'translating commits into chapters'}
        </p>
        <div className="cb-generating-bar" aria-hidden="true">
          <div className="cb-generating-bar-fill" />
        </div>
      </div>
    </div>
  );
}
