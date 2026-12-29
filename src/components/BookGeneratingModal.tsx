import { useEffect, useState } from 'react';
import type { ReadingLanguage } from '../lib/i18n';
import { UnifiedBookCoverFace } from './UnifiedBookCoverFace';

export interface GeneratingBookTarget {
  owner: string;
  repo: string;
  title?: string;
  language?: string;
  stars?: number;
}

interface BookGeneratingModalProps {
  readingLanguage: ReadingLanguage;
  target?: GeneratingBookTarget | null;
  onCancel?: () => void;
}

function prettyRepoName(repo: string): string {
  return repo
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

/**
 * Zero-blur Progressive Book-Building Stage (Proposal 35).
 * Replaces the old blurred modal with an instant, full-page editorial destination:
 * - Left: real Hardcover Book Cover already bound in the repo's cloth palette.
 * - Right: live 4-step editorial pipeline checklist + progressive TOC skeleton.
 * - Top: Back to Library cancel control + step pill. Locks background scroll cleanly.
 */
export function BookGeneratingModal({
  readingLanguage,
  target,
  onCancel,
}: BookGeneratingModalProps) {
  const isPt = readingLanguage === 'pt-BR';
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    const start = Date.now();
    const timer = window.setInterval(() => {
      setElapsedMs(Date.now() - start);
    }, 350);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevOverscroll = document.body.style.overscrollBehavior;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'none';
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overscrollBehavior = prevOverscroll;
    };
  }, []);

  const owner = target?.owner || 'github';
  const repo = target?.repo || 'repository';
  const slug = `${owner}/${repo}`;
  const coverTitle = target?.title?.trim() || prettyRepoName(repo);
  const language = target?.language?.trim() || 'Code';

  // Smooth, realistic progression across the 4 editorial pipeline stages
  const activeStep =
    elapsedMs < 1400 ? 1 : elapsedMs < 5500 ? 2 : elapsedMs < 12500 ? 3 : 4;
  const progressPct =
    activeStep === 1
      ? Math.min(24, 10 + Math.round((elapsedMs / 1400) * 14))
      : activeStep === 2
        ? Math.min(58, 26 + Math.round(((elapsedMs - 1400) / 4100) * 32))
        : activeStep === 3
          ? Math.min(82, 60 + Math.round(((elapsedMs - 5500) / 7000) * 22))
          : Math.min(94, 84 + Math.round(((elapsedMs - 12500) / 14000) * 10));

  const steps = [
    {
      num: 1,
      title: isPt ? 'Conectado ao repositório GitHub' : 'Connected to GitHub repository',
      detail: target?.stars
        ? `${slug} · ${language} · ${target.stars.toLocaleString()} ★`
        : `${slug} · ${language}`,
    },
    {
      num: 2,
      title: isPt
        ? 'Mapeando arquitetura, módulos e commits'
        : 'Mapping architecture, modules & commit history',
      detail: isPt
        ? 'Inspecionando entrypoints, manifestos e pull requests principais…'
        : 'Inspecting entrypoints, manifests, and key pull requests…',
    },
    {
      num: 3,
      title: isPt
        ? 'Estruturando capítulos e citações verificadas'
        : 'Structuring chapters & verifying evidence links',
      detail: isPt
        ? 'Ligando cada seção editorial a commits, PRs e arquivos reais…'
        : 'Grounding each editorial section in real commits, PRs, and files…',
    },
    {
      num: 4,
      title: isPt
        ? 'Encadernando edição 3D e tipografia E-Book'
        : 'Binding hardcover 3D spread & E-Book typography',
      detail: isPt
        ? 'Finalizando paginação, sumário e colofão interativo…'
        : 'Finalizing pagination, table of contents, and interactive colophon…',
    },
  ];

  return (
    <div
      className="cb-building-screen"
      role="dialog"
      aria-modal="true"
      aria-live="polite"
      aria-label={isPt ? `Preparando edição de ${slug}` : `Preparing edition for ${slug}`}
    >
      <header className="cb-building-topbar">
        <div className="cb-building-topbar-inner">
          {onCancel ? (
            <button
              type="button"
              className="cb-building-back-btn"
              onClick={onCancel}
            >
              {isPt ? '← Voltar à Estante' : '← Back to Library'}
            </button>
          ) : (
            <span />
          )}

          <div className="cb-building-status-pill">
            <span className="cb-building-status-dot" aria-hidden="true" />
            <span>
              {isPt
                ? `COMPILANDO EDIÇÃO · ETAPA ${activeStep} DE 4`
                : `COMPILING EDITION · STEP ${activeStep} OF 4`}
            </span>
          </div>

          <span className="cb-building-slug">{slug}</span>
        </div>
      </header>

      <div className="cb-building-stage">
        <div className="cb-building-cover-col">
          <div className="cb-building-cover-frame">
            <UnifiedBookCoverFace
              title={coverTitle}
              owner={owner}
              repo={repo}
              primaryLanguage={language}
              period={isPt ? 'ED. AO VIVO' : 'LIVE ED.'}
              motif="monolith"
              className="cb-building-cover-face"
            />
            <div className="cb-building-cover-shimmer" aria-hidden="true" />
          </div>
          <p className="cb-building-cover-caption">
            {isPt
              ? 'Seu livro 3D interativo e E-Book abrirão automaticamente quando ficarem prontos.'
              : 'Your interactive 3D book & E-Book will open automatically when ready.'}
          </p>
        </div>

        <div className="cb-building-progress-col">
          <div className="cb-building-heading-group">
            <p className="cb-building-kicker">
              {isPt ? 'PREPARANDO SUA EDIÇÃO' : 'PREPARING YOUR EDITION'}
            </p>
            <h1 className="cb-building-title">
              {isPt ? `Montando ${slug}` : `Assembling ${slug}`}
            </h1>
            <p className="cb-building-sub">
              {isPt
                ? 'Lendo commits reais, pull requests e arquitetura do código — sem texto inventado.'
                : 'Reading real commits, pull requests, and source architecture — no fabricated prose.'}
            </p>
          </div>

          <ol className="cb-building-checklist">
            {steps.map((step) => {
              const isDone = step.num < activeStep;
              const isActive = step.num === activeStep;
              return (
                <li
                  key={step.num}
                  className={`cb-building-step${isDone ? ' is-done' : ''}${isActive ? ' is-active' : ''}`}
                >
                  <div className="cb-building-step-row">
                    <div className="cb-building-step-left">
                      <span className="cb-building-step-badge" aria-hidden="true">
                        {isDone ? '✓' : isActive ? <span className="cb-building-step-pulse" /> : step.num}
                      </span>
                      <div className="cb-building-step-copy">
                        <span className="cb-building-step-title">{step.title}</span>
                        {(isDone || isActive) && (
                          <span className="cb-building-step-detail">{step.detail}</span>
                        )}
                      </div>
                    </div>
                    {isDone && (
                      <span className="cb-building-step-done">
                        {isPt ? 'Pronto' : 'Done'}
                      </span>
                    )}
                    {isActive && (
                      <span className="cb-building-step-pct">{progressPct}%</span>
                    )}
                  </div>

                  {isActive && (
                    <div className="cb-building-progress-track" aria-hidden="true">
                      <div
                        className="cb-building-progress-fill"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ol>

          <div className="cb-building-toc-skeleton" aria-hidden="true">
            <span className="cb-building-toc-label">
              {isPt ? 'SUMÁRIO · PREPARANDO CAPÍTULOS' : 'TABLE OF CONTENTS · PREPARING CHAPTERS'}
            </span>
            <div className="cb-building-toc-row">
              <span>01</span>
              <span className="cb-building-skeleton-bar" style={{ width: '58%' }} />
            </div>
            <div className="cb-building-toc-row">
              <span>02</span>
              <span className="cb-building-skeleton-bar" style={{ width: '74%' }} />
            </div>
            <div className="cb-building-toc-row">
              <span>03</span>
              <span className="cb-building-skeleton-bar" style={{ width: '48%' }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
