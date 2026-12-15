import { useState, type CSSProperties } from 'react';
import { COVER_THEMES, type CoverColorId, type CoverTheme } from '../types/notebook';

interface ClosedCoverProps {
  selectedColor: CoverColorId;
  onSelectColor: (color: CoverColorId) => void;
  onOpenNotebook: () => void;
}

export function ClosedCover({
  selectedColor,
  onSelectColor,
  onOpenNotebook,
}: ClosedCoverProps) {
  const [isOpening, setIsOpening] = useState(false);
  const theme: CoverTheme =
    COVER_THEMES.find((t) => t.id === selectedColor) ?? COVER_THEMES[0];

  const handleOpen = () => {
    if (isOpening) return;
    setIsOpening(true);
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.setTimeout(() => {
      onOpenNotebook();
    }, reducedMotion ? 20 : 380);
  };

  const coverVars = {
    '--cover-base': theme.base,
    '--cover-band': theme.band,
    '--cover-text': theme.text,
  } as CSSProperties;

  return (
    <div className="closed-scene" style={coverVars}>
      <button
        type="button"
        className={`closed-book-wrapper${isOpening ? ' is-opening' : ''}`}
        onClick={handleOpen}
        aria-label="Abrir caderno Brainstorm Engineer Journal"
      >
        <div className="closed-book-pages" aria-hidden="true" />
        <div className="closed-book-cover">
          <div className="closed-book-spine" aria-hidden="true" />
          <div className="closed-book-elastic" aria-hidden="true" />

          <div className="cover-header">
            <span className="cover-repo-tag">brainstorm-engineer-journal</span>
            <h1 className="cover-title">Brainstorm Engineer Journal</h1>
            <p className="cover-subtitle">learning how to learn</p>
          </div>

          <div className="cover-footer">
            <span>caderno quadriculado</span>
            <span className="cover-open-hint">abrir caderno →</span>
          </div>
        </div>
      </button>

      <div className="cover-swatch-bar" role="group" aria-label="Escolher cor da capa">
        <span className="cover-swatch-label">capa:</span>
        {COVER_THEMES.map((item) => (
          <button
            key={item.id}
            type="button"
            className="cover-swatch"
            style={{ backgroundColor: item.base }}
            aria-label={`Capa ${item.label}`}
            aria-pressed={item.id === selectedColor}
            title={item.label}
            onClick={() => onSelectColor(item.id)}
          />
        ))}
      </div>
    </div>
  );
}
