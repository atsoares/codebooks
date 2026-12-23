import type { ReadingLanguage } from '../lib/i18n';
import type { AuthUserProfile } from '../lib/storybookApi';
import { CodebooksLogo } from './CodebooksLogo';

interface SiteFooterProps {
  readingLanguage: ReadingLanguage;
  authUser?: AuthUserProfile | null;
  onNavigateExplore?: () => void;
  onNavigateMyShelf?: () => void;
  onNavigateCollections?: (slug?: string | null) => void;
  onOpenCodebooksBook?: () => void;
  onRequestSignIn?: () => void;
}

/**
 * Global Proposal A — Editorial Open-Canvas Footer.
 * Reused across Explore (/), My Shelf (/my-shelf), Collections (/collections),
 * Book Details (/book/...), and Footprint views. Zero dead links.
 */
export function SiteFooter({
  readingLanguage,
  authUser,
  onNavigateExplore,
  onNavigateMyShelf,
  onNavigateCollections,
  onOpenCodebooksBook,
  onRequestSignIn,
}: SiteFooterProps) {
  const isPt = readingLanguage === 'pt-BR';

  const handleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    handler?: () => void
  ) => {
    if (!handler || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    handler();
  };

  return (
    <footer className="cb-site-footer" aria-label={isPt ? 'Rodapé do site' : 'Site footer'}>
      <div className="cb-site-footer-inner">
        <div className="cb-site-footer-top">
          {/* Left Brand Column */}
          <div className="cb-site-footer-brand">
            <a
              href="/"
              className="cb-site-footer-logo-link"
              aria-label="Codebooks — The Developer Library"
              onClick={(e) => handleLinkClick(e, onNavigateExplore)}
            >
              <CodebooksLogo size="sm" showDotDev />
            </a>
            <p className="cb-site-footer-tagline">
              {isPt
                ? 'Transforme qualquer repositório GitHub em um livro editorial interativo baseado em evidências.'
                : 'Turn any GitHub repository into an interactive, evidence-backed editorial book.'}
            </p>
            <div className="cb-site-footer-pills">
              <span className="cb-site-footer-pill">
                {isPt ? 'Zero-disk em repos privados' : 'Zero-disk for private repos'}
              </span>
              <span className="cb-site-footer-pill">MIT</span>
            </div>
          </div>

          {/* Right 3 Columns */}
          <div className="cb-site-footer-cols">
            <div className="cb-site-footer-col">
              <h3 className="cb-site-footer-col-title">
                {isPt ? 'Biblioteca' : 'Library'}
              </h3>
              <a
                href="/"
                className="cb-site-footer-link"
                onClick={(e) => handleLinkClick(e, onNavigateExplore)}
              >
                {isPt ? 'Explorar' : 'Explore'}
              </a>
              <a
                href="/my-shelf"
                className="cb-site-footer-link"
                onClick={(e) => handleLinkClick(e, onNavigateMyShelf)}
              >
                {isPt ? 'Minha Estante' : 'My Shelf'}
              </a>
              <a
                href="/collections"
                className="cb-site-footer-link"
                onClick={(e) => handleLinkClick(e, () => onNavigateCollections?.(null))}
              >
                {isPt ? 'Coleções & Carreiras' : 'Collections & Careers'}
              </a>
              <a
                href="/collections/made-in-brazil"
                className="cb-site-footer-link"
                onClick={(e) =>
                  handleLinkClick(e, () => onNavigateCollections?.('made-in-brazil'))
                }
              >
                Made in Brazil
              </a>
            </div>

            <div className="cb-site-footer-col">
              <h3 className="cb-site-footer-col-title">
                {isPt ? 'Projeto' : 'Project'}
              </h3>
              <a
                href="/book/atsoares/codebooks"
                className="cb-site-footer-link"
                onClick={(e) => handleLinkClick(e, onOpenCodebooksBook)}
              >
                {isPt ? 'Ler o livro do Codebooks' : "Read Codebooks' Book"}
              </a>
              <a
                href="https://github.com/atsoares/codebooks"
                target="_blank"
                rel="noopener noreferrer"
                className="cb-site-footer-link"
              >
                GitHub ↗
              </a>
              <a
                href="https://github.com/atsoares/codebooks/issues"
                target="_blank"
                rel="noopener noreferrer"
                className="cb-site-footer-link"
              >
                {isPt ? 'Feedback & Issues ↗' : 'Feedback & Issues ↗'}
              </a>
              <a
                href="https://github.com/atsoares/codebooks/blob/main/LICENSE"
                target="_blank"
                rel="noopener noreferrer"
                className="cb-site-footer-link"
              >
                {isPt ? 'Licença MIT ↗' : 'MIT License ↗'}
              </a>
            </div>

            <div className="cb-site-footer-col">
              <h3 className="cb-site-footer-col-title">
                {isPt ? 'Privacidade & Conta' : 'Trust & Account'}
              </h3>
              {authUser ? (
                <a
                  href="/my-shelf"
                  className="cb-site-footer-link"
                  onClick={(e) => handleLinkClick(e, onNavigateMyShelf)}
                >
                  @{authUser.login}
                </a>
              ) : onRequestSignIn ? (
                <button
                  type="button"
                  className="cb-site-footer-link cb-site-footer-link-btn"
                  onClick={onRequestSignIn}
                >
                  {isPt ? 'Entrar com GitHub' : 'Sign in with GitHub'}
                </button>
              ) : (
                <a href="/api/auth/github/start" className="cb-site-footer-link">
                  {isPt ? 'Entrar com GitHub' : 'Sign in with GitHub'}
                </a>
              )}
              <a href="/privacy" className="cb-site-footer-link">
                {isPt ? 'Privacidade & Zero-Disk' : 'Privacy & Zero-Disk'}
              </a>
              <a
                href="https://alexandersoares.dev"
                target="_blank"
                rel="noopener noreferrer"
                className="cb-site-footer-link"
              >
                {isPt ? 'Contato ↗' : 'Contact ↗'}
              </a>
            </div>
          </div>
        </div>

        {/* Bottom Colophon Strip */}
        <div className="cb-site-footer-bottom">
          <span className="cb-site-footer-credit">
            {isPt ? 'Criado por ' : 'Created by '}
            <a
              href="https://alexandersoares.dev"
              target="_blank"
              rel="noopener noreferrer"
              className="cb-site-footer-author"
            >
              Alexander Soares
            </a>
          </span>
          <span className="cb-site-footer-meta">codebooks.dev · Open-Source (MIT)</span>
        </div>
      </div>
    </footer>
  );
}
