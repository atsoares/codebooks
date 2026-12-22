import { useState } from 'react';
import type { ReadingLanguage } from '../lib/i18n';
import {
  resolveLocalizedText,
  type AuthorEditionConfig,
  type StoryBook,
} from '../types/storybook';

interface AuthorEditionStudioProps {
  book: StoryBook;
  readingLanguage: ReadingLanguage;
  onApplyPreview: (config: AuthorEditionConfig) => void;
  onClose: () => void;
}

const COVER_SWATCHES = [
  { id: 'burgundy', label: 'Linho Bordô', coverColor: '#4E1F24', coverAccent: '#E8C47A' },
  { id: 'forest', label: 'Verde Estúdio', coverColor: '#1F342D', coverAccent: '#88C9A9' },
  { id: 'navy', label: 'Azul Arquivo', coverColor: '#1D3247', coverAccent: '#78B8D6' },
  { id: 'walnut', label: 'Couro Nogueira', coverColor: '#5B4121', coverAccent: '#ECD3A4' },
  { id: 'plum', label: 'Ameixa Noite', coverColor: '#2B2638', coverAccent: '#C4A8DF' },
];

/**
 * Author Official Edition Studio — built strictly with Design System primitives (.ds-*).
 * Visible only to repository owners & contributors/co-authors.
 */
export function AuthorEditionStudio({
  book,
  readingLanguage,
  onApplyPreview,
  onClose,
}: AuthorEditionStudioProps) {
  const isPt = readingLanguage === 'pt-BR';
  const existing = book.authorEdition;

  const [title, setTitle] = useState(
    existing?.title ?? resolveLocalizedText(book.title, readingLanguage)
  );
  const [coverColor, setCoverColor] = useState(existing?.coverColor ?? book.visual.coverColor);
  const [coverAccent, setCoverAccent] = useState(existing?.coverAccent ?? book.visual.coverAccent);
  const [finish, setFinish] = useState<'linen' | 'leather' | 'matte'>(existing?.finish ?? 'linen');
  const [fontStyle, setFontStyle] = useState<'editorial-serif' | 'technical-mono'>(
    existing?.fontStyle ?? 'editorial-serif'
  );
  const [verifiedBy, setVerifiedBy] = useState(existing?.verifiedBy ?? `@${book.owner}`);
  const [foreword, setForeword] = useState(
    existing?.foreword ??
      (isPt
        ? `Revisamos este livro — ele captura fielmente as decisões e a evolução de ${book.owner}/${book.repo}.`
        : `We reviewed this book — it faithfully captures the decisions and evolution of ${book.owner}/${book.repo}.`)
  );
  const [allowPdfExport, setAllowPdfExport] = useState(existing?.allowPdfExport !== false);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);

  const config: AuthorEditionConfig = {
    title: title.trim() || undefined,
    coverColor,
    coverAccent,
    finish,
    fontStyle,
    verifiedBy: verifiedBy.trim() || undefined,
    foreword: foreword.trim() || undefined,
    allowPdfExport,
  };

  const jsonOutput = JSON.stringify(config, null, 2);
  const badgeMarkdown = `[![Read on Codebooks — Official Author Edition](https://img.shields.io/badge/Codebooks-Official%20Author%20Edition-2563EB?style=flat&logo=github)](${typeof window !== 'undefined' ? window.location.origin : 'https://codebooks.dev'}/book/${book.owner}/${book.repo})`;

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard?.writeText(text);
      setCopiedMsg(label);
      window.setTimeout(() => setCopiedMsg(null), 2600);
    } catch {
      setCopiedMsg(label);
    }
  };

  const downloadJson = () => {
    const blob = new Blob([jsonOutput + '\n'], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '.storybook.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div
      className="ds-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={isPt ? 'Estúdio de Edição do Autor' : 'Author Edition Studio'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="ds-modal">
        <header className="ds-modal-header">
          <div>
            <p className="ds-modal-eyebrow">
              {isPt ? 'EDIÇÃO OFICIAL DO AUTOR · .STORYBOOK.JSON' : 'OFFICIAL AUTHOR EDITION · .STORYBOOK.JSON'}
            </p>
            <h2 className="ds-modal-title">
              {isPt ? 'Personalize & Assine a Capa do Seu Repositório' : 'Customize & Sign Your Official Cover'}
            </h2>
          </div>
          <button
            type="button"
            className="ds-icon-btn"
            aria-label={isPt ? 'Fechar' : 'Close'}
            onClick={onClose}
          >
            ✕
          </button>
        </header>

        <div className="ds-modal-body">
          <div className="author-studio-grid">
            <div className="author-studio-col">
              <label className="ds-field">
                <span className="ds-field-label">{isPt ? 'Título Editorial' : 'Editorial Title'}</span>
                <input
                  className="ds-input"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={120}
                />
              </label>

              <div className="ds-field">
                <span className="ds-field-label">
                  {isPt ? 'Cor & Acabamento da Capa' : 'Cover Color & Finish'}
                </span>
                <div className="author-swatch-row">
                  {COVER_SWATCHES.map((sw) => (
                    <button
                      key={sw.id}
                      type="button"
                      className={`author-swatch-btn ${coverColor === sw.coverColor ? 'is-active' : ''}`}
                      style={{ backgroundColor: sw.coverColor }}
                      title={sw.label}
                      aria-label={sw.label}
                      onClick={() => {
                        setCoverColor(sw.coverColor);
                        setCoverAccent(sw.coverAccent);
                      }}
                    />
                  ))}
                </div>
                <div className="ds-pill-group">
                  {(['linen', 'leather', 'matte'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      className={`ds-pill ${finish === f ? 'is-active' : ''}`}
                      onClick={() => setFinish(f)}
                    >
                      {f === 'linen'
                        ? isPt ? 'Linho' : 'Linen'
                        : f === 'leather'
                          ? isPt ? 'Couro' : 'Leather'
                          : isPt ? 'Fosco' : 'Matte'}
                    </button>
                  ))}
                </div>
                <div className="ds-pill-group">
                  {(['editorial-serif', 'technical-mono'] as const).map((fs) => (
                    <button
                      key={fs}
                      type="button"
                      className={`ds-pill ${fontStyle === fs ? 'is-active' : ''}`}
                      onClick={() => setFontStyle(fs)}
                    >
                      {fs === 'editorial-serif' ? 'Editorial Serif' : 'Technical Mono'}
                    </button>
                  ))}
                </div>
              </div>

              <label className="ds-field">
                <span className="ds-field-label">
                  {isPt ? 'Assinado por (GitHub)' : 'Verified By (GitHub Handle)'}
                </span>
                <input
                  className="ds-input"
                  value={verifiedBy}
                  onChange={(e) => setVerifiedBy(e.target.value)}
                  maxLength={60}
                />
              </label>

              <label className="ds-field">
                <span className="ds-field-label">
                  {isPt ? 'Prefácio Assinado do Autor' : 'Signed Author Foreword'}
                </span>
                <textarea
                  className="ds-textarea"
                  rows={3}
                  value={foreword}
                  onChange={(e) => setForeword(e.target.value)}
                  maxLength={500}
                />
              </label>

              <label className="ds-checkbox">
                <input
                  type="checkbox"
                  checked={allowPdfExport}
                  onChange={(e) => setAllowPdfExport(e.target.checked)}
                />
                <span>
                  {isPt
                    ? 'Permitir exportação client-side em PDF para leitores'
                    : 'Allow client-side PDF export for readers'}
                </span>
              </label>
            </div>

            <div className="author-studio-col">
              <div className="ds-code-block">
                <div className="ds-code-header">
                  <span>.storybook.json</span>
                  <button
                    type="button"
                    className="ds-code-copy-btn"
                    onClick={() => void copyText(jsonOutput, isPt ? 'JSON copiado!' : 'JSON copied!')}
                  >
                    {isPt ? 'Copiar JSON' : 'Copy JSON'}
                  </button>
                </div>
                <pre className="ds-code-pre">{jsonOutput}</pre>
              </div>

              <div className="ds-badge-box">
                <div className="ds-badge-head">
                  <span>{isPt ? 'Badge para o README.md' : 'README.md Official Badge'}</span>
                  <button
                    type="button"
                    className="ds-btn-link"
                    onClick={() =>
                      void copyText(badgeMarkdown, isPt ? 'Badge copiado!' : 'Badge copied!')
                    }
                  >
                    {isPt ? 'Copiar Badge' : 'Copy Badge'}
                  </button>
                </div>
                <code className="ds-badge-snippet">{badgeMarkdown}</code>
              </div>

              {copiedMsg && <div className="cover-share-toast">{copiedMsg}</div>}
            </div>
          </div>
        </div>

        <footer className="ds-modal-footer">
          <button type="button" className="ds-btn ds-btn-ghost" onClick={onClose}>
            {isPt ? 'Fechar' : 'Close'}
          </button>
          <button type="button" className="ds-btn ds-btn-secondary" onClick={downloadJson}>
            {isPt ? 'Baixar .storybook.json' : 'Download .storybook.json'}
          </button>
          <button
            type="button"
            className="ds-btn ds-btn-primary"
            onClick={() => {
              onApplyPreview(config);
              onClose();
            }}
          >
            {isPt ? 'Aplicar Prévia na Capa' : 'Apply Preview to Cover'}
          </button>
        </footer>
      </div>
    </div>
  );
}
