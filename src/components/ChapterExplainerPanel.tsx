import { useState } from 'react';
import type { ReadingLanguage } from '../lib/i18n';
import {
  resolveLocalizedText,
  type ChapterExplainer,
  type ChapterExplainLens,
} from '../types/storybook';

interface ChapterExplainerPanelProps {
  chapterNumber: string;
  explainer: ChapterExplainer;
  readingLanguage: ReadingLanguage;
  allowExternalLinks: boolean;
}

function isSafeHttpUrl(url: string | undefined): url is string {
  return Boolean(url && /^https?:\/\//i.test(url.trim()));
}

/**
 * Experimental "Explain this chapter" 4-Lens Interactive Panel (P2).
 * Allows readers to toggle between Simple Explanation, Technical Explanation,
 * Verifiable Code Evidence, and a Hands-On Practical Exercise with Active Recall.
 */
export function ChapterExplainerPanel({
  chapterNumber,
  explainer,
  readingLanguage,
  allowExternalLinks,
}: ChapterExplainerPanelProps) {
  const isPt = readingLanguage === 'pt-BR';
  const [open, setOpen] = useState(false);
  const [activeLens, setActiveLens] = useState<ChapterExplainLens>('simple');
  const [showAnswer, setShowAnswer] = useState(false);

  const tabs: Array<{ id: ChapterExplainLens; labelEn: string; labelPt: string }> = [
    { id: 'simple', labelEn: 'Simple', labelPt: 'Simples' },
    { id: 'technical', labelEn: 'Technical', labelPt: 'Técnico' },
    { id: 'evidence', labelEn: 'Code Evidence', labelPt: 'Evidências' },
    { id: 'exercise', labelEn: 'Exercise', labelPt: 'Prática' },
  ];

  return (
    <div className="ds-explainer-wrap">
      <button
        type="button"
        className="ds-btn ds-btn-secondary ds-explainer-trigger"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {open
          ? isPt
            ? `Fechar explicação · Cap. ${chapterNumber}`
            : `Close explanation · Ch. ${chapterNumber}`
          : isPt
            ? 'Explicar este capítulo'
            : 'Explain this chapter'}
      </button>

      {open && (
        <div
          className="ds-explainer-panel"
          role="region"
          aria-label={
            isPt
              ? `Explicação interativa do Capítulo ${chapterNumber}`
              : `Interactive explanation for Chapter ${chapterNumber}`
          }
        >
          <div
            className="ds-explainer-tabs"
            role="tablist"
            aria-label={isPt ? 'Lentes de explicação' : 'Explanation lenses'}
          >
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeLens === tab.id}
                className={`ds-pill ds-depth-tab ${activeLens === tab.id ? 'is-active' : ''}`}
                onClick={() => setActiveLens(tab.id)}
              >
                {isPt ? tab.labelPt : tab.labelEn}
              </button>
            ))}
          </div>

          <div className="ds-explainer-content" role="tabpanel">
            {activeLens === 'simple' && (
              <p className="ds-explainer-text">
                {resolveLocalizedText(explainer.simple, readingLanguage)}
              </p>
            )}

            {activeLens === 'technical' && (
              <p className="ds-explainer-text">
                {resolveLocalizedText(explainer.technical, readingLanguage)}
              </p>
            )}

            {activeLens === 'evidence' && (
              <ul className="ds-explainer-evidence-list">
                {explainer.codeEvidence.length > 0 ? (
                  explainer.codeEvidence.map((item, idx) => (
                    <li key={idx}>
                      {allowExternalLinks && isSafeHttpUrl(item.url) ? (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ds-explainer-ev-link"
                        >
                          ↗ {item.label}
                        </a>
                      ) : (
                        <strong className="ds-explainer-ev-link">· {item.label}</strong>
                      )}
                      <span className="ds-explainer-ev-proves">
                        {' '}
                        — {resolveLocalizedText(item.proves, readingLanguage)}
                      </span>
                    </li>
                  ))
                ) : (
                  <li className="ds-rc-empty">
                    {isPt
                      ? 'Nenhuma evidência direta adicional listada neste capítulo.'
                      : 'No additional direct evidence items listed for this chapter.'}
                  </li>
                )}
              </ul>
            )}

            {activeLens === 'exercise' && (
              <div className="ds-explainer-exercise">
                <p className="ds-explainer-ex-goal">
                  <strong>{isPt ? 'Objetivo:' : 'Goal:'}</strong>{' '}
                  {resolveLocalizedText(explainer.practicalExercise.goal, readingLanguage)}
                </p>
                <ol className="ds-explainer-ex-steps">
                  {explainer.practicalExercise.steps.map((step, idx) => (
                    <li key={idx}>{resolveLocalizedText(step, readingLanguage)}</li>
                  ))}
                </ol>
                <div className="ds-explainer-recall">
                  <p className="ds-explainer-recall-q">
                    <strong>{isPt ? 'Teste seu entendimento:' : 'Check your understanding:'}</strong>{' '}
                    {resolveLocalizedText(explainer.practicalExercise.checkQuestion, readingLanguage)}
                  </p>
                  <button
                    type="button"
                    className="ds-btn ds-btn-ghost ds-diagram-toggle"
                    aria-expanded={showAnswer}
                    onClick={() => setShowAnswer((v) => !v)}
                  >
                    {showAnswer
                      ? isPt
                        ? 'Ocultar resposta verificada'
                        : 'Hide verified answer'
                      : isPt
                        ? 'Mostrar resposta verificada'
                        : 'Reveal verified answer'}
                  </button>
                  {showAnswer && (
                    <p className="ds-explainer-recall-a">
                      {resolveLocalizedText(explainer.practicalExercise.answerHint, readingLanguage)}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
