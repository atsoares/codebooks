import { useEffect, useRef, useState } from 'react';
import type { ReadingLanguage } from '../lib/i18n';
import type { AuthUserProfile } from '../lib/storybookApi';
import {
  applyColorScheme,
  readSavedColorScheme,
  type ColorScheme,
} from './ThemeToggle';

interface SiteOverflowMenuProps {
  readingLanguage: ReadingLanguage;
  authUser?: AuthUserProfile | null;
  activeNav?: 'explore' | 'collections' | 'my-shelf';
  onNavigateExplore?: () => void;
  onNavigateCollections?: () => void;
  onNavigateMyShelf?: () => void;
  onChangeReadingLanguage?: (lang: ReadingLanguage) => void;
  onShareLibrary?: () => void;
  onLogout?: () => void | Promise<void>;
  onRequestSignIn?: () => void;
}

/**
 * Minimalist `⋮` overflow popover menu (inspired by transitions.dev)
 * keeping the top bar clean while surfacing Appearance (Dark/Light), Language,
 * Privacy, GitHub, Feedback, and Account actions.
 */
export function SiteOverflowMenu({
  readingLanguage,
  authUser,
  activeNav,
  onNavigateExplore,
  onNavigateCollections,
  onNavigateMyShelf,
  onChangeReadingLanguage,
  onShareLibrary,
  onLogout,
  onRequestSignIn,
}: SiteOverflowMenuProps) {
  const isPt = readingLanguage === 'pt-BR';
  const [open, setOpen] = useState(false);
  const [scheme, setScheme] = useState<ColorScheme>(() => readSavedColorScheme());
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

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

  const toggleScheme = () => {
    const next: ColorScheme = scheme === 'dark' ? 'light' : 'dark';
    setScheme(next);
    applyColorScheme(next);
  };

  return (
    <div className="cb-overflow-wrap" ref={wrapRef}>
      <button
        type="button"
        className="cb-overflow-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={isPt ? 'Mais opções' : 'More options'}
        title={isPt ? 'Mais opções' : 'More options'}
        onClick={() => setOpen((v) => !v)}
      >
        <span aria-hidden="true">⋮</span>
      </button>

      {open && (
        <div className="cb-overflow-popover" role="menu">
          {(onNavigateExplore || onNavigateCollections || onNavigateMyShelf) && (
            <div className="cb-overflow-mobile-nav">
              {authUser && onNavigateMyShelf && (
                <button
                  type="button"
                  role="menuitem"
                  className={`cb-overflow-item ${activeNav === 'my-shelf' ? 'is-strong' : ''}`}
                  onClick={() => {
                    setOpen(false);
                    onNavigateMyShelf();
                  }}
                >
                  <span>{isPt ? 'Minha Estante' : 'My Shelf'}</span>
                </button>
              )}
              {onNavigateExplore && (
                <button
                  type="button"
                  role="menuitem"
                  className={`cb-overflow-item ${activeNav === 'explore' ? 'is-strong' : ''}`}
                  onClick={() => {
                    setOpen(false);
                    onNavigateExplore();
                  }}
                >
                  <span>{isPt ? 'Explorar' : 'Explore'}</span>
                </button>
              )}
              {onNavigateCollections && (
                <button
                  type="button"
                  role="menuitem"
                  className={`cb-overflow-item ${activeNav === 'collections' ? 'is-strong' : ''}`}
                  onClick={() => {
                    setOpen(false);
                    onNavigateCollections();
                  }}
                >
                  <span>{isPt ? 'Coleções' : 'Collections'}</span>
                </button>
              )}
              <div className="cb-overflow-sep" role="separator" />
            </div>
          )}

          {!authUser && onRequestSignIn && (
            <>
              <button
                type="button"
                role="menuitem"
                className="cb-overflow-item is-strong"
                onClick={() => {
                  setOpen(false);
                  onRequestSignIn();
                }}
              >
                <span>{isPt ? 'Entrar com GitHub' : 'Sign in with GitHub'}</span>
              </button>
              <div className="cb-overflow-sep" role="separator" />
            </>
          )}

          <button
            type="button"
            role="menuitem"
            className="cb-overflow-item"
            onClick={toggleScheme}
          >
            <span>{isPt ? 'Aparência' : 'Appearance'}</span>
            <span className="cb-overflow-value">
              {scheme === 'dark'
                ? isPt
                  ? 'Escuro ›'
                  : 'Dark ›'
                : isPt
                  ? 'Claro ›'
                  : 'Light ›'}
            </span>
          </button>

          {onChangeReadingLanguage && (
            <button
              type="button"
              role="menuitem"
              className="cb-overflow-item"
              onClick={() => {
                onChangeReadingLanguage(readingLanguage === 'pt-BR' ? 'en' : 'pt-BR');
                setOpen(false);
              }}
            >
              <span>{isPt ? 'Idioma' : 'Language'}</span>
              <span className="cb-overflow-value">
                {readingLanguage === 'pt-BR' ? 'PT-BR ›' : 'EN ›'}
              </span>
            </button>
          )}

          <div className="cb-overflow-sep" role="separator" />

          <a
            href="/privacy"
            role="menuitem"
            className="cb-overflow-item"
            onClick={() => setOpen(false)}
          >
            <span>{isPt ? 'Privacidade & Zero-Disk' : 'Privacy & Zero-Disk'}</span>
          </a>

          <a
            href="https://github.com/atsoares/codebooks"
            target="_blank"
            rel="noopener noreferrer"
            role="menuitem"
            className="cb-overflow-item"
            onClick={() => setOpen(false)}
          >
            <span>GitHub</span>
            <span className="cb-overflow-value">↗</span>
          </a>

          <a
            href="https://github.com/atsoares/codebooks/issues"
            target="_blank"
            rel="noopener noreferrer"
            role="menuitem"
            className="cb-overflow-item"
            onClick={() => setOpen(false)}
          >
            <span>{isPt ? 'Feedback' : 'Feedback'}</span>
            <span className="cb-overflow-value">↗</span>
          </a>

          {authUser && (onShareLibrary || onLogout) && (
            <>
              <div className="cb-overflow-sep" role="separator" />
              {onShareLibrary && (
                <button
                  type="button"
                  role="menuitem"
                  className="cb-overflow-item"
                  onClick={() => {
                    setOpen(false);
                    onShareLibrary();
                  }}
                >
                  <span>{isPt ? 'Copiar link da estante' : 'Copy shelf link'}</span>
                </button>
              )}
              {onLogout && (
                <button
                  type="button"
                  role="menuitem"
                  className="cb-overflow-item is-danger"
                  onClick={() => {
                    setOpen(false);
                    void onLogout();
                  }}
                >
                  <span>{isPt ? 'Sair' : 'Sign out'}</span>
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
