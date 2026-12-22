import type { ReadingLanguage } from '../lib/i18n';

interface LanguageToggleProps {
  value: ReadingLanguage;
  onChange: (lang: ReadingLanguage) => void;
  variant?: 'study' | 'editorial';
}

export function LanguageToggle({
  value,
  onChange,
  variant = 'editorial',
}: LanguageToggleProps) {
  return (
    <div
      className={`lang-toggle-group lang-toggle-${variant}`}
      role="group"
      aria-label={value === 'pt-BR' ? 'Idioma de leitura' : 'Reading language'}
    >
      <button
        type="button"
        className={`lang-toggle-btn ${value === 'en' ? 'is-active' : ''}`}
        aria-pressed={value === 'en'}
        onClick={() => onChange('en')}
      >
        EN
      </button>
      <button
        type="button"
        className={`lang-toggle-btn ${value === 'pt-BR' ? 'is-active' : ''}`}
        aria-pressed={value === 'pt-BR'}
        onClick={() => onChange('pt-BR')}
      >
        PT-BR
      </button>
    </div>
  );
}
