import { useEffect, useState } from 'react';

export type ColorScheme = 'dark' | 'light';

const THEME_STORAGE_KEY = 'codebooks:theme:v1';

export function readSavedColorScheme(): ColorScheme {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') {
        return saved;
      }
    }
  } catch {
    // Ignore storage access errors
  }
  return 'dark';
}

export function applyColorScheme(scheme: ColorScheme): void {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', scheme);
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(THEME_STORAGE_KEY, scheme);
    }
  } catch {
    // Ignore storage errors
  }
}

export function initSavedColorScheme(): void {
  applyColorScheme(readSavedColorScheme());
}

interface ThemeToggleProps {
  compact?: boolean;
}

/**
 * Global Dark / Light theme toggle synchronized via documentElement[data-theme].
 */
export function ThemeToggle({ compact = false }: ThemeToggleProps) {
  const [scheme, setScheme] = useState<ColorScheme>(() => readSavedColorScheme());

  useEffect(() => {
    const syncFromDom = () => {
      const current = document.documentElement.getAttribute('data-theme');
      if (current === 'light' || current === 'dark') {
        setScheme(current);
      }
    };
    const observer = new MutationObserver(syncFromDom);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    return () => observer.disconnect();
  }, []);

  const nextScheme: ColorScheme = scheme === 'dark' ? 'light' : 'dark';

  const handleToggle = () => {
    setScheme(nextScheme);
    applyColorScheme(nextScheme);
  };

  return (
    <button
      type="button"
      className="cb-theme-toggle"
      onClick={handleToggle}
      aria-label={scheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      title={scheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
    >
      <span aria-hidden="true">{scheme === 'dark' ? '☀' : '☾'}</span>
      {!compact && <span>{scheme === 'dark' ? 'Light' : 'Dark'}</span>}
    </button>
  );
}
