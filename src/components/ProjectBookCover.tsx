import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  BOOK_TRIM_CM,
  BOOK_TRIM_IN,
  computePhysicalSpineCm,
  getStackBinding,
} from '../lib/bookBinding';
import { uiCopy, type ReadingLanguage } from '../lib/i18n';
import {
  resolveLocalizedText,
  type AuthorEditionConfig,
  type StoryBook,
} from '../types/storybook';
import { AuthorEditionStudio } from './AuthorEditionStudio';
import type { BookOriginRect } from './BookOpenCloseStage';
import { CodebooksLogo } from './CodebooksLogo';
import { SiteFooter } from './SiteFooter';
import { ColophonDrawer } from './ColophonDrawer';
import { ThemeToggle } from './ThemeToggle';
import { UnifiedBookCoverFace } from './UnifiedBookCoverFace';

interface ProjectBookCoverProps {
  book: StoryBook;
  /** Optional viewport rect of the clicked book card on Home / My Shelf for seamless floating FLIP entrance. */
  entryOriginRect?: BookOriginRect | null;
  readingLanguage?: ReadingLanguage;
  isRefreshingLive: boolean;
  shareFeedback: string | null;
  activeShareToken?: string | null;
  isAuthenticated?: boolean;
  oauthConfigured?: boolean;
  /** True ONLY when the authenticated user is the repo owner or a listed contributor/co-author. */
  canCustomizeAuthorEdition?: boolean;
  onChangeReadingLanguage?: (lang: ReadingLanguage) => void;
  onApplyAuthorPreview?: (config: AuthorEditionConfig) => void;
  onOpenBook: (originRect?: BookOriginRect | null) => void;
  onRefreshFromGitHub: () => Promise<void>;
  onShareBook: () => void;
  onRevokeShare?: () => void;
  onBackToLibrary: () => void;
}

export function ProjectBookCover({
  book,
  entryOriginRect = null,
  readingLanguage = 'en',
  isRefreshingLive,
  shareFeedback,
  activeShareToken = null,
  isAuthenticated = false,
  oauthConfigured = false,
  canCustomizeAuthorEdition = false,
  onChangeReadingLanguage,
  onApplyAuthorPreview,
  onOpenBook,
  onRefreshFromGitHub,
  onShareBook,
  onRevokeShare,
  onBackToLibrary,
}: ProjectBookCoverProps) {
  const bookButtonRef = useRef<HTMLButtonElement | null>(null);
  const titleBandRef = useRef<HTMLDivElement | null>(null);
  const aboutRef = useRef<HTMLDivElement | null>(null);
  const [showColophon, setShowColophon] = useState(false);
  const [showAuthorStudio, setShowAuthorStudio] = useState(false);
  const [scrollY, setScrollY] = useState(0);
  const [fadeStartY, setFadeStartY] = useState(340);
  const [entryStyle, setEntryStyle] = useState<CSSProperties | null>(null);
  const isPt = readingLanguage === 'pt-BR';

  // Ensure closed-book screen always opens at top of page and runs seamless floating FLIP entrance
  useLayoutEffect(() => {
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo(0, 0);
    }
    if (typeof document !== 'undefined') {
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }
    setScrollY(0);

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setEntryStyle(null);
      return;
    }

    const targetEl = bookButtonRef.current;
    if (!targetEl) return;

    let raf1 = 0;
    let raf2 = 0;
    let cleanupTimer = 0;

    if (entryOriginRect && entryOriginRect.width > 0 && entryOriginRect.height > 0) {
      const targetRect = targetEl.getBoundingClientRect();
      if (targetRect.width > 0 && targetRect.height > 0) {
        const originCx = entryOriginRect.left + entryOriginRect.width / 2;
        const originCy = entryOriginRect.top + entryOriginRect.height / 2;
        const targetCx = targetRect.left + targetRect.width / 2;
        const targetCy = targetRect.top + targetRect.height / 2;
        const dx = Math.max(-520, Math.min(520, originCx - targetCx));
        const dy = Math.max(-360, Math.min(420, originCy - targetCy));
        const scale = Math.max(0.52, Math.min(1.18, entryOriginRect.width / targetRect.width));

        setEntryStyle({
          transform: `translate3d(${Math.round(dx)}px, ${Math.round(dy)}px, 0) scale(${scale.toFixed(3)}) rotate(-2deg)`,
          opacity: 0.92,
          transition: 'none',
        });
      }
    } else {
      setEntryStyle({
        transform: 'translate3d(0, 26px, 0) scale(0.96)',
        opacity: 0.35,
        transition: 'none',
      });
    }

    raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setEntryStyle({
          transform: 'translate3d(0, 0, 0) scale(1) rotate(0deg)',
          opacity: 1,
          transition:
            'transform 540ms cubic-bezier(0.22, 1, 0.36, 1), opacity 420ms ease-out',
        });
        cleanupTimer = window.setTimeout(() => {
          setEntryStyle(null);
        }, 580);
      });
    });

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      window.clearTimeout(cleanupTimer);
    };
  }, [book.id, entryOriginRect]);

  // ESC returns to shelf (unless a modal/drawer is open)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !showColophon && !showAuthorStudio) {
        onBackToLibrary();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onBackToLibrary, showColophon, showAuthorStudio]);

  // Measure title + description band so the book stays 100% solid while reading title & description
  useEffect(() => {
    const updateFadeThreshold = () => {
      const titleBottom = titleBandRef.current
        ? titleBandRef.current.offsetTop + titleBandRef.current.offsetHeight
        : 220;
      const aboutMid = aboutRef.current
        ? aboutRef.current.offsetTop + Math.round(aboutRef.current.offsetHeight * 0.45)
        : titleBottom + 200;
      setFadeStartY(Math.max(320, titleBottom + 140, aboutMid - 120));
    };

    updateFadeThreshold();
    window.addEventListener('resize', updateFadeThreshold, { passive: true });
    return () => window.removeEventListener('resize', updateFadeThreshold);
  }, [book.id, readingLanguage]);

  // Subtle Stripe Press scroll glide: begins ONLY after passing the title & description band
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const onScroll = () => {
      setScrollY(Math.max(0, window.scrollY));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleTriggerOpen = () => {
    const rect = bookButtonRef.current?.getBoundingClientRect();
    onOpenBook(
      rect
        ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
        : null
    );
  };

  const binding = useMemo(
    () => getStackBinding(book.primaryLanguage, `${book.owner}/${book.repo}`),
    [book.primaryLanguage, book.owner, book.repo]
  );

  const customCoverColor = book.authorEdition?.coverColor;
  const clothBg = customCoverColor ?? binding.clothColor;
  const clothAccent = book.authorEdition?.coverAccent ?? binding.ruleColor;
  const isLightCloth = !customCoverColor && binding.isLightCloth;

  const coverVars = {
    '--book-cover': clothBg,
    '--book-spine': customCoverColor ?? binding.spineColor,
    '--book-text': isLightCloth ? binding.inkColor : '#F4F1EA',
    '--book-muted': isLightCloth ? binding.mutedInkColor : binding.mutedInkColor,
    '--book-accent': clothAccent,
    '--lang-color': clothAccent,
    '--cloth-emblem-bg': binding.emblemBg,
    '--cloth-emblem-ink': binding.emblemInk,
  } as CSSProperties;

  // Compute real word count and real milestone/decision highlights directly from book pages
  const devPages = book.editions.developer.pages;
  const devChapters = book.editions.developer.chapters;

  const totalWords = useMemo(() => {
    let words = 0;
    for (const p of devPages) {
      const chunks = [
        resolveLocalizedText(p.headline, readingLanguage),
        p.lead ? resolveLocalizedText(p.lead, readingLanguage) : '',
        ...(p.body ?? []).map((b) => resolveLocalizedText(b, readingLanguage)),
      ];
      for (const c of chunks) {
        if (c) words += c.trim().split(/\s+/).filter(Boolean).length;
      }
    }
    return words;
  }, [devPages, readingLanguage]);

  const verifiedHighlights = useMemo(() => {
    const picks: Array<{
      kicker: string;
      quote: string;
      evidenceLabel: string;
      evidenceUrl?: string;
    }> = [];

    for (const p of devPages) {
      if (picks.length >= 2) break;
      const firstEvidence = p.evidence?.[0];
      const fallbackLabel = p.eyebrow
        ? resolveLocalizedText(p.eyebrow, readingLanguage)
        : `${book.owner}/${book.repo}`;
      if (p.decision) {
        picks.push({
          kicker: resolveLocalizedText(p.headline, readingLanguage),
          quote: resolveLocalizedText(p.decision.outcome || p.decision.context, readingLanguage),
          evidenceLabel: firstEvidence?.label || fallbackLabel,
          evidenceUrl: book.isPrivate ? undefined : firstEvidence?.url,
        });
      } else if (p.layout === 'chapter-opening' && p.lead) {
        picks.push({
          kicker: resolveLocalizedText(p.headline, readingLanguage),
          quote: resolveLocalizedText(p.lead, readingLanguage),
          evidenceLabel: firstEvidence?.label || fallbackLabel,
          evidenceUrl: book.isPrivate ? undefined : firstEvidence?.url,
        });
      }
    }
    return picks;
  }, [devPages, readingLanguage, book.isPrivate]);

  const topContributors = useMemo(
    () => book.contributors.slice(0, 6),
    [book.contributors]
  );

  const spineCm = computePhysicalSpineCm(devPages.length);
  const copy = uiCopy(readingLanguage);
  const bookTitle = resolveLocalizedText(book.title, readingLanguage);

  const provenanceText = book.isRedactedShare
    ? copy.provenanceRedacted
    : book.isPrivate
      ? copy.provenancePrivate
      : book.provenance === 'live_github'
        ? copy.provenanceLive
        : book.provenance === 'cached_github'
          ? copy.provenanceCached
          : copy.provenanceDemo;

  const scrollPastThreshold = Math.max(0, scrollY - fadeStartY);
  const glideRatio = Math.min(1, scrollPastThreshold / 420);
  const scrollStageTransform: CSSProperties =
    glideRatio > 0
      ? {
          transform: `translate3d(0, ${Math.round(-glideRatio * 68)}px, 0) rotate(${(-glideRatio * 3).toFixed(2)}deg)`,
          opacity: Math.max(0.22, 1 - glideRatio * 0.72),
        }
      : {
          transform: 'translate3d(0, 0, 0) rotate(0deg)',
          opacity: 1,
        };
  const bookStageTransform: CSSProperties = entryStyle ?? scrollStageTransform;

  return (
    <div className="cover-screen cb-cover-dark cb-details-screen">
      <header className="cb-topbar">
        <div className="cb-topbar-inner">
          <div className="cb-cover-nav-left">
            <button
              type="button"
              className="cb-topbar-brand"
              onClick={onBackToLibrary}
              aria-label="Codebooks — Back to Library"
            >
              <CodebooksLogo size="sm" variant="dark" showDotDev />
            </button>
            <span className="cb-topbar-divider" aria-hidden="true" />
            <button type="button" className="cb-nav-btn cb-esc-back-btn" onClick={onBackToLibrary}>
              ← <span className="cb-esc-key-hint">[ESC] </span>
              <span className="cb-esc-back-label">{isPt ? 'Voltar à Estante' : 'Back to Shelf'}</span>
              <span className="cb-esc-back-short">{isPt ? 'Estante' : 'Shelf'}</span>
            </button>
          </div>

          <div className="cb-topbar-nav">
            <ThemeToggle compact />
            <button
              type="button"
              className="cb-nav-btn"
              onClick={() => setShowColophon(true)}
            >
              Colophon{book.qualityReport ? ` · ${book.qualityReport.score}` : ''}
            </button>
            {activeShareToken && onRevokeShare && (
              <button
                type="button"
                className="cb-nav-btn"
                onClick={onRevokeShare}
              >
                {copy.revokeShareLink}
              </button>
            )}
            {!book.isRedactedShare && (
              <button
                type="button"
                className="cb-share-icon-btn"
                onClick={onShareBook}
                aria-label={book.isPrivate ? copy.sharePrivateBook : copy.shareBook}
                title={book.isPrivate ? copy.sharePrivateBook : copy.shareBook}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
                  <polyline points="16 6 12 2 8 6" />
                  <line x1="12" y1="2" x2="12" y2="15" />
                </svg>
              </button>
            )}
          </div>
        </div>
      </header>

      {shareFeedback && <div className="cover-share-toast">{shareFeedback}</div>}

      {/* Editorial Title Band */}
      <div ref={titleBandRef} className="cb-details-title-band">
        <p className="cb-cover-eyebrow">
          <span className="cb-cover-eyebrow-pill">
            {isPt ? 'EDIÇÃO VERIFICADA' : 'VERIFIED EDITION'}
          </span>
          <span>
            {book.owner.toUpperCase()} / {book.repo.toUpperCase()} · {book.period}
          </span>
        </p>
        <h1 className="cb-details-hero-title">
          {bookTitle}{' '}
          <span className="cb-details-hero-meta">
            ({devPages.length}p · {book.primaryLanguage})
          </span>
        </h1>
      </div>

      {/* Main Split View: Left 2:3 Book Stage + Right Hairline Actions & About */}
      <div className="cb-details-split">
        <div className="cb-details-book-backdrop">
          <div className="cb-details-book-glide" style={bookStageTransform}>
            <button
              ref={bookButtonRef}
              type="button"
              className={`coffee-table-book cb-cover-hardcover cb-locked-hardcover${isLightCloth ? ' is-light-cloth' : ''}${customCoverColor ? ' is-author-custom' : ''}`}
              data-finish={book.authorEdition?.finish ?? 'matte'}
              data-font-style={book.authorEdition?.fontStyle ?? 'editorial-serif'}
              style={coverVars}
              onClick={handleTriggerOpen}
              aria-label={`Open ${bookTitle}`}
            >
              <div className="coffee-table-pages" aria-hidden="true" />
              <UnifiedBookCoverFace
                title={bookTitle}
                owner={book.owner}
                repo={book.repo}
                primaryLanguage={book.primaryLanguage}
                period={book.period}
                motif={book.visual.motif}
                pageCount={devPages.length}
                isPrivate={book.isPrivate}
                hasAuthorEdition={Boolean(book.authorEdition)}
                customCoverColor={customCoverColor}
                customCoverAccent={book.authorEdition?.coverAccent}
                className="coffee-table-cover cb-cover-hardcover-face"
              />
            </button>
          </div>
          <p className="cb-details-ratio-caption">
            {isPt
              ? `Proporção física 2:3 (${BOOK_TRIM_CM}) · Role para ver Marcos e Colophon`
              : `Locked 2:3 trim (${BOOK_TRIM_CM}) · Scroll down for Highlights & Colophon`}
          </p>
        </div>

        {/* Right Editorial Action List (Zero Sales / 100% Reading & Customization) */}
        <section className="cb-details-rail" aria-label="Publication actions and overview">
          <div className="cb-details-action-list">
            <button
              type="button"
              className="cb-details-action-row is-primary"
              onClick={handleTriggerOpen}
              aria-label={`${copy.openBook} →`}
            >
              <span>{copy.openBook} (3D &amp; {isPt ? 'Leitura' : 'E-Book'})</span>
              <span className="cb-details-action-meta">
                {devPages.length} {isPt ? 'páginas' : 'pages'} →
              </span>
            </button>

            {!book.isRedactedShare && (
              <button
                type="button"
                className="cb-details-action-row"
                disabled={isRefreshingLive}
                onClick={() => void onRefreshFromGitHub()}
              >
                <span>
                  {isRefreshingLive ? copy.refreshingFromGithub : copy.refreshFromGithub}
                </span>
                <span className="cb-details-action-meta">↻</span>
              </button>
            )}

            {onChangeReadingLanguage && (
              <div
                className="cb-details-action-row is-static"
                role="group"
                aria-label={isPt ? 'Idioma da edição' : 'Edition language'}
              >
                <span>{isPt ? 'Idioma de Leitura' : 'Reading Edition'}</span>
                <div className="cb-cover-edition-pills">
                  <button
                    type="button"
                    className={`cb-cover-edition-pill ${readingLanguage === 'pt-BR' ? 'is-active' : ''}`}
                    aria-pressed={readingLanguage === 'pt-BR'}
                    onClick={() => onChangeReadingLanguage('pt-BR')}
                  >
                    PT-BR
                  </button>
                  <button
                    type="button"
                    className={`cb-cover-edition-pill ${readingLanguage === 'en' ? 'is-active' : ''}`}
                    aria-pressed={readingLanguage === 'en'}
                    onClick={() => onChangeReadingLanguage('en')}
                  >
                    EN
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="cb-details-pill-row">
            {!book.isRedactedShare && canCustomizeAuthorEdition && (
              <button
                type="button"
                className="cb-details-pill-btn is-accent"
                onClick={() => setShowAuthorStudio(true)}
              >
                {isPt ? '+ Personalizar Capa +' : '+ Customize Cover +'}
              </button>
            )}
            {!book.isPrivate && !book.isRedactedShare && book.repoUrl && (
              <a
                href={book.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="cb-details-pill-btn"
              >
                {isPt ? 'Ver no GitHub →' : 'View on GitHub →'}
              </a>
            )}
          </div>

          {book.authorEdition && (
            <div className="author-verified-banner cb-cover-author-banner">
              <span className="author-verified-pill">
                {isPt ? 'EDIÇÃO VALIDADA PELO AUTOR' : 'VERIFIED AUTHOR EDITION'}
              </span>
              {book.authorEdition.foreword && (
                <p className="author-foreword-quote">
                  &ldquo;{book.authorEdition.foreword}&rdquo;
                  {book.authorEdition.verifiedBy ? ` — ${book.authorEdition.verifiedBy}` : ''}
                </p>
              )}
            </div>
          )}

          {/* [ ABOUT THE REPOSITORY & AUTHORS ] */}
          <div ref={aboutRef} className="cb-details-about">
            <h2 className="cb-details-bracket-heading">
              {isPt ? '[ SOBRE O REPOSITÓRIO & AUTORES ]' : '[ ABOUT THE REPOSITORY & AUTHORS ]'}
            </h2>
            <p className="cb-details-subtitle">
              {resolveLocalizedText(book.subtitle, readingLanguage)}
            </p>
            <p className="cb-details-prose">
              {resolveLocalizedText(book.description, readingLanguage)}
            </p>

            {topContributors.length > 0 && (
              <div className="cb-details-contributors">
                <span className="cb-details-contrib-label">
                  {isPt ? 'Mantenedores & Contribuidores:' : 'Maintainers & Contributors:'}
                </span>
                <div className="cb-details-contrib-list">
                  {topContributors.map((c) => (
                    <a
                      key={c.login}
                      href={c.profileUrl || `https://github.com/${c.login}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="cb-details-contrib-chip"
                    >
                      @{c.login}
                    </a>
                  ))}
                  {book.contributors.length > topContributors.length && (
                    <span className="cb-details-contrib-more">
                      +{book.contributors.length - topContributors.length}
                    </span>
                  )}
                </div>
              </div>
            )}

            {!isAuthenticated && oauthConfigured && !book.isRedactedShare && (
              <p className="cb-cover-contrib-hint">
                {isPt ? (
                  <>
                    Contribuiu para este projeto?{' '}
                    <a href="/api/auth/github/start" className="cb-cover-dossier-link">
                      Entre com GitHub para ver suas contribuições →
                    </a>
                  </>
                ) : (
                  <>
                    Contributed to this repository?{' '}
                    <a href="/api/auth/github/start" className="cb-cover-dossier-link">
                      Sign in with GitHub to see your contributions →
                    </a>
                  </>
                )}
              </p>
            )}
          </div>
        </section>
      </div>

      {/* Lower Full-Width Editorial Sections (Revealed as Book Scrolls Up) */}
      <div className="cb-details-lower">
        {verifiedHighlights.length > 0 && (
          <section className="cb-details-highlights" aria-label="Architectural milestones">
            <h2 className="cb-details-bracket-heading">
              {isPt
                ? '[ MARCOS & DECISÕES ARQUITETURAIS ]'
                : '[ ARCHITECTURAL MILESTONES & DECISIONS ]'}
            </h2>
            <div className="cb-details-highlights-grid">
              {verifiedHighlights.map((item, idx) => (
                <article key={`hl-${idx}`} className="cb-details-highlight-card">
                  <p className="cb-details-highlight-kicker">{item.kicker}</p>
                  <blockquote className="cb-details-highlight-quote">
                    &ldquo;{item.quote}&rdquo;
                  </blockquote>
                  <p className="cb-details-highlight-ref">
                    {item.evidenceUrl ? (
                      <a href={item.evidenceUrl} target="_blank" rel="noopener noreferrer">
                        {isPt ? 'Evidência:' : 'Evidence:'} {item.evidenceLabel} ↗
                      </a>
                    ) : (
                      <span>
                        {isPt ? 'Evidência:' : 'Evidence:'} {item.evidenceLabel}
                      </span>
                    )}
                  </p>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* [ COLOPHON ] — Stripe Press 4-Column Specification */}
        <section className="cb-details-colophon" aria-label="Book Colophon">
          <div className="cb-details-colophon-head">
            <h2 className="cb-details-bracket-heading">[ COLOPHON ]</h2>
            <button
              type="button"
              className="cb-cover-dossier-link"
              onClick={() => setShowColophon(true)}
            >
              {isPt ? 'Abrir Dossiê Técnico Completo →' : 'Open Full Engine Dossier →'}
            </button>
          </div>

          <div className="cb-details-colophon-grid">
            <div className="cb-colophon-col">
              <h3>{isPt ? '[ DETALHES ]' : '[ DETAILS ]'}</h3>
              <ul>
                <li>– {isPt ? 'Formato' : 'Trim'}: {BOOK_TRIM_CM} / {BOOK_TRIM_IN}</li>
                <li>– {isPt ? 'Lombada' : 'Spine'}: {spineCm}</li>
                <li>– {devPages.length} {isPt ? 'páginas' : 'pages'} · {devChapters.length} {isPt ? 'capítulos' : 'chapters'}</li>
                <li>– {totalWords.toLocaleString(isPt ? 'pt-BR' : 'en-US')} {isPt ? 'palavras' : 'words'}</li>
              </ul>
            </div>

            <div className="cb-colophon-col">
              <h3>{isPt ? '[ TIPOGRAFIA ]' : '[ TYPEFACES ]'}</h3>
              <ul>
                <li>– Inter ({isPt ? 'Site & Marca' : 'Site & Brand'})</li>
                <li>– Newsreader ({isPt ? 'Livros & Leitura' : 'Books & Reading'})</li>
                <li>– JetBrains Mono ({isPt ? 'Código & Evidências' : 'Code & Evidence'})</li>
              </ul>
            </div>

            <div className="cb-colophon-col">
              <h3>{isPt ? '[ ENCADERNAÇÃO ]' : '[ BINDING ]'}</h3>
              <ul>
                <li>– Stack: {book.primaryLanguage} · {isPt ? binding.labelPt : binding.labelEn}</li>
                <li>– {isPt ? 'Papel digital' : 'Digital stock'}: Warm Ivory (#FBF7EE)</li>
                <li>– {isPt ? 'Exportação' : 'Export'}: {isPt ? 'PDF vetorial com links clicáveis' : 'Vector PDF with clickable links'}</li>
              </ul>
            </div>

            <div className="cb-colophon-col">
              <h3>{isPt ? '[ MOTOR & RASTREIO ]' : '[ ENGINE & TRACE ]'}</h3>
              <ul>
                <li>
                  –{' '}
                  {book.editorialEngine?.mode === 'llm_editorial'
                    ? isPt
                      ? 'Edição Narrativa Bilíngue'
                      : 'Bilingual Narrative Edition'
                    : isPt
                      ? 'Motor Determinístico v3'
                      : 'Deterministic Engine v3'}
                </li>
                <li>– {provenanceText}</li>
                {book.qualityReport && (
                  <li>– {isPt ? 'Qualidade Editorial' : 'Editorial Quality'}: {book.qualityReport.score}/100</li>
                )}
              </ul>
            </div>
          </div>
        </section>
      </div>

      <div className="cb-container">
        <SiteFooter
          readingLanguage={readingLanguage}
          onNavigateExplore={onBackToLibrary}
        />
      </div>

      {showColophon && (
        <ColophonDrawer
          book={book}
          readingLanguage={readingLanguage}
          onClose={() => setShowColophon(false)}
        />
      )}

      {showAuthorStudio && (
        <AuthorEditionStudio
          book={book}
          readingLanguage={readingLanguage}
          onApplyPreview={(cfg) => onApplyAuthorPreview?.(cfg)}
          onClose={() => setShowAuthorStudio(false)}
        />
      )}
    </div>
  );
}
