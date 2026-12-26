import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BookGeneratingModal, type GeneratingBookTarget } from './components/BookGeneratingModal';
import { BookOpenCloseStage, type BookOriginRect } from './components/BookOpenCloseStage';
import { CollectionsDirectory } from './components/CollectionsDirectory';
import { DeveloperLibrary, type AnalyzePreviewHint } from './components/DeveloperLibrary';
import { MyFootprintView } from './components/MyFootprintView';
import { ProjectBookCover } from './components/ProjectBookCover';
import { StoryFlipBook } from './components/StoryFlipBook';
import {
  loadSavedReadingLanguage,
  saveReadingLanguage,
  type ReadingLanguage,
} from './lib/i18n';
import { buildRoutePath, parseAppRoute, syncBrowserUrl } from './lib/router';
import {
  analyzeGitHubRepository,
  createPrivateRedactedShare,
  fetchAuthMe,
  fetchLibraryBooks,
  fetchMyGitHubRepos,
  fetchPublicProfileShelf,
  fetchRedactedSharedBook,
  fetchStoryBook,
  logoutGitHub,
  revokePrivateRedactedShare,
  type AnalyzeErrorResult,
  type AuthUserProfile,
} from './lib/storybookApi';
import {
  DEFAULT_LIBRARY_THEME,
  LIBRARY_THEMES,
  LIBRARY_THEME_STORAGE_KEY,
  type LibraryThemeId,
} from './types/libraryTheme';
import type {
  AuthorEditionConfig,
  LibraryBookSummary,
  ReadingPerspective,
  StoryBook,
  StoryPage,
} from './types/storybook';

type ScreenState =
  | 'library'
  | 'collections'
  | 'cover'
  | 'opening'
  | 'reader'
  | 'closing'
  | 'footprint';

function loadSavedLibraryTheme(): LibraryThemeId {
  try {
    const saved = window.localStorage.getItem(LIBRARY_THEME_STORAGE_KEY);
    if (saved && LIBRARY_THEMES.some((t) => t.id === saved && t.implemented)) {
      return saved as LibraryThemeId;
    }
  } catch {
    // Ignore storage access errors
  }
  return DEFAULT_LIBRARY_THEME;
}

async function copyShareUrl(url: string): Promise<string> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
      return `Shareable link copied: ${url}`;
    }
  } catch {
    // Fallback below
  }
  return `Shareable link ready: ${url}`;
}

function parseTargetFromRepoInput(
  rawUrl: string,
  hint?: AnalyzePreviewHint
): GeneratingBookTarget {
  const cleaned = rawUrl
    .trim()
    .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '');
  const parts = cleaned.split('/').filter(Boolean);
  const owner = parts[0] || 'github';
  const repo = parts[1] || 'repository';
  return {
    owner,
    repo,
    title: hint?.title,
    language: hint?.language,
    stars: hint?.stars,
  };
}

export function App() {
  const [libraryTheme, setLibraryTheme] = useState<LibraryThemeId>(loadSavedLibraryTheme);
  const [readingLanguage, setReadingLanguage] = useState<ReadingLanguage>(loadSavedReadingLanguage);
  const [screen, setScreen] = useState<ScreenState>('library');
  const [isRouteHydrated, setIsRouteHydrated] = useState(false);
  const [books, setBooks] = useState<LibraryBookSummary[]>([]);
  const [activeBook, setActiveBook] = useState<StoryBook | null>(null);
  const [perspective, setPerspective] = useState<ReadingPerspective>('developer');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [generatingTarget, setGeneratingTarget] = useState<GeneratingBookTarget | null>(null);
  const [analyzeFailure, setAnalyzeFailure] = useState<AnalyzeErrorResult | null>(null);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [openOriginRect, setOpenOriginRect] = useState<BookOriginRect | null>(null);
  const [coverOriginRect, setCoverOriginRect] = useState<BookOriginRect | null>(null);
  const [closingSpread, setClosingSpread] = useState<{
    left: StoryPage | null;
    right: StoryPage | null;
  }>({ left: null, right: null });

  // GitHub Auth, Public Profile Shelf, Private Repo Consent & Redacted Share state
  const [authUser, setAuthUser] = useState<AuthUserProfile | null>(null);
  const [oauthConfigured, setOauthConfigured] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [viewingProfile, setViewingProfile] = useState<AuthUserProfile | null>(null);
  const [shelfSource, setShelfSource] = useState<'local' | 'my-github' | 'public-profile'>('local');
  const [activeCollectionSlug, setActiveCollectionSlug] = useState<string | null>(null);
  const [pendingPrivateRepo, setPendingPrivateRepo] = useState<LibraryBookSummary | null>(null);
  const [showPrivateShareModal, setShowPrivateShareModal] = useState(false);
  const [activeShareToken, setActiveShareToken] = useState<string | null>(null);

  // Performance & race-condition guards:
  // 1) In-memory book cache makes reopening previously visited books instantaneous (0ms).
  // 2) AbortController + monotonic requestId ensures clicking another book or opening/closing
  //    cancels any stale in-flight fetch so old requests never hijack the active screen.
  const bookCacheRef = useRef<Map<string, StoryBook>>(new Map());
  const requestIdRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  const cancelPendingBookRequest = useCallback(() => {
    requestIdRef.current += 1;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsAnalyzing(false);
    setGeneratingTarget(null);
  }, []);

  const handleOpenComplete = useCallback(() => {
    setScreen((prev) => (prev === 'opening' ? 'reader' : prev));
  }, []);

  const handleCloseComplete = useCallback(() => {
    setScreen((prev) => (prev === 'closing' ? 'cover' : prev));
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(LIBRARY_THEME_STORAGE_KEY, libraryTheme);
    } catch {
      // Ignore storage errors
    }
  }, [libraryTheme]);

  useEffect(() => {
    saveReadingLanguage(readingLanguage);
  }, [readingLanguage]);

  const showShareToast = useCallback((msg: string) => {
    setShareFeedback(msg);
    window.setTimeout(() => {
      setShareFeedback((prev) => (prev === msg ? null : prev));
    }, 3600);
  }, []);

  const refreshLibrary = useCallback(async () => {
    try {
      const list = await fetchLibraryBooks();
      setBooks(list);
    } catch {
      // Handled gracefully if backend is still starting
    }
  }, []);

  const refreshAuthStatus = useCallback(async () => {
    try {
      const res = await fetchAuthMe();
      setOauthConfigured(res.oauthConfigured);
      setAuthUser(res.user);
    } catch {
      // Non-blocking if auth endpoint is unavailable in minimal mocks
    } finally {
      setAuthChecked(true);
    }
  }, []);

  useEffect(() => {
    void refreshLibrary();
    void refreshAuthStatus();
  }, [refreshLibrary, refreshAuthStatus]);

  // Always reset viewport scroll to top when entering book details, reader, footprint, or collections
  useLayoutEffect(() => {
    if (screen === 'cover' || screen === 'reader' || screen === 'footprint' || screen === 'collections') {
      if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
        window.scrollTo(0, 0);
      }
      if (typeof document !== 'undefined') {
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
      }
    }
  }, [screen, activeBook?.id]);

  // Keep browser URL & document.title synchronized with active Codebooks screen
  // Guarded by isRouteHydrated so F5/refresh NEVER wipes the initial URL back to '/'
  useEffect(() => {
    if (!isRouteHydrated || screen === 'opening' || screen === 'closing') return;
    if (screen === 'collections') {
      if (activeCollectionSlug) {
        syncBrowserUrl({ kind: 'collection', slug: activeCollectionSlug });
        document.title = `Codebooks — ${activeCollectionSlug}`;
      } else {
        syncBrowserUrl({ kind: 'collections' });
        document.title = 'Codebooks — Collections & Career Roadmaps';
      }
    } else if (screen === 'library') {
      if (shelfSource === 'my-github' && authUser) {
        syncBrowserUrl({ kind: 'my-shelf' });
        document.title = `Codebooks — @${authUser.login}`;
      } else if (shelfSource === 'public-profile' && viewingProfile) {
        syncBrowserUrl({ kind: 'profile', username: viewingProfile.login });
        document.title = `Codebooks — @${viewingProfile.login}`;
      } else if (activeCollectionSlug) {
        syncBrowserUrl({ kind: 'collection', slug: activeCollectionSlug });
        document.title = `Codebooks — ${activeCollectionSlug}`;
      } else if (authUser) {
        syncBrowserUrl({ kind: 'explore' });
        document.title = 'Codebooks — Explore';
      } else {
        syncBrowserUrl({ kind: 'library' });
        document.title = 'Codebooks — GitHub repositories, published as engineering books';
      }
      return;
    }
    if (!activeBook) return;
    const bookTitle = activeBook.title.default;
    if (screen === 'cover') {
      syncBrowserUrl({ kind: 'cover', owner: activeBook.owner, repo: activeBook.repo });
      document.title = `${bookTitle} — Codebooks`;
    } else if (screen === 'reader') {
      syncBrowserUrl({ kind: 'reader', owner: activeBook.owner, repo: activeBook.repo });
      document.title = `Reading ${bookTitle} — Codebooks`;
    } else if (screen === 'footprint') {
      syncBrowserUrl({ kind: 'footprint', owner: activeBook.owner, repo: activeBook.repo });
      document.title = `My Footprint · ${bookTitle} — Codebooks`;
    }
  }, [isRouteHydrated, screen, activeBook, shelfSource, viewingProfile, activeCollectionSlug, authUser]);

  // Support clean SPA routes (/book/:owner/:repo, /book/:owner/:repo/read, /u/:user, /share/:token)
  // AND browser Back/Forward navigation via popstate
  useEffect(() => {
    const applyCurrentRoute = () => {
      const params = new URLSearchParams(window.location.search);
      const authStatus = params.get('auth');
      if (authStatus === 'ok') {
        syncBrowserUrl({ kind: 'my-shelf' }, true);
        void fetchMyGitHubRepos()
          .then(({ user, books: myBooks }) => {
            setAuthUser(user);
            setViewingProfile(null);
            setShelfSource('my-github');
            setBooks(myBooks);
            showShareToast(`Signed in as @${user.login} — showing your public & private shelf.`);
          })
          .catch(() => {})
          .finally(() => setIsRouteHydrated(true));
        return;
      }

      const route = parseAppRoute(window.location.pathname, window.location.search);
      if (route.kind === 'my-shelf') {
        setActiveCollectionSlug(null);
        setScreen('library');
        void fetchMyGitHubRepos()
          .then(({ user, books: myBooks }) => {
            setAuthUser(user);
            setViewingProfile(null);
            setShelfSource('my-github');
            setBooks(myBooks);
          })
          .catch(() => {
            setShelfSource('local');
          })
          .finally(() => setIsRouteHydrated(true));
        return;
      }
      if (route.kind === 'explore') {
        setActiveCollectionSlug(null);
        setViewingProfile(null);
        setShelfSource('local');
        setScreen('library');
        setIsRouteHydrated(true);
        return;
      }
      if (route.kind === 'library') {
        setActiveCollectionSlug(null);
        setScreen('library');
        // Check session status cleanly first so logged-out visitors never trigger a 401 on /api/auth/repos
        void fetchAuthMe()
          .then(async (auth) => {
            setOauthConfigured(auth.oauthConfigured);
            setAuthUser(auth.user);
            if (!auth.authenticated || !auth.user) return;
            const { user, books: myBooks } = await fetchMyGitHubRepos();
            setAuthUser(user);
            setViewingProfile(null);
            setShelfSource('my-github');
            setBooks(myBooks);
          })
          .catch(() => {
            // Not signed in — stay cleanly on public Home
          })
          .finally(() => setIsRouteHydrated(true));
        return;
      }
      if (route.kind === 'collections') {
        setViewingProfile(null);
        setActiveCollectionSlug(null);
        setScreen('collections');
        setIsRouteHydrated(true);
        return;
      }
      if (route.kind === 'collection') {
        setViewingProfile(null);
        setActiveCollectionSlug(route.slug);
        setScreen('collections');
        setIsRouteHydrated(true);
        return;
      }
      if (route.kind === 'share') {
        void fetchRedactedSharedBook(route.token)
          .then((book) => {
            setActiveBook(book);
            setPerspective('developer');
            setScreen('cover');
          })
          .catch(() => {
            showShareToast('Shared book link is invalid or has expired.');
          })
          .finally(() => setIsRouteHydrated(true));
        return;
      }
      if (route.kind === 'profile') {
        void fetchPublicProfileShelf(route.username)
          .then(({ profile, books: profileBooks }) => {
            setViewingProfile(profile);
            setShelfSource('public-profile');
            setBooks(profileBooks);
            setScreen('library');
          })
          .catch(() => {})
          .finally(() => setIsRouteHydrated(true));
        return;
      }

      // cover | reader | footprint — try cache first, then live analyze if not cached yet
      void fetchStoryBook(route.owner, route.repo)
        .catch(async () => {
          const result = await analyzeGitHubRepository({
            url: `https://github.com/${route.owner}/${route.repo}`,
          });
          if (result.book) return result.book;
          throw new Error(result.failure?.error ?? 'Book not found');
        })
        .then((book) => {
          bookCacheRef.current.set(
            `${book.owner.toLowerCase()}/${book.repo.toLowerCase()}`,
            book
          );
          setActiveBook(book);
          setScreen(route.kind);
        })
        .catch(() => {
          setScreen('library');
        })
        .finally(() => setIsRouteHydrated(true));
    };

    applyCurrentRoute();
    window.addEventListener('popstate', applyCurrentRoute);
    return () => window.removeEventListener('popstate', applyCurrentRoute);
  }, [showShareToast]);

  const handleLoadMyGitHubShelf = async () => {
    cancelPendingBookRequest();
    setAnalyzeFailure(null);
    try {
      const { user, books: myBooks } = await fetchMyGitHubRepos();
      setAuthUser(user);
      setViewingProfile(null);
      setShelfSource('my-github');
      setBooks(myBooks);
    } catch {
      setAnalyzeFailure({
        error: 'Unable to load your GitHub repositories. Please sign in again.',
        code: 'API_ERROR',
      });
    }
  };

  const handleExploreProfileShelf = async (username: string) => {
    cancelPendingBookRequest();
    setAnalyzeFailure(null);
    try {
      const { profile, books: profileBooks } = await fetchPublicProfileShelf(username);
      setViewingProfile(profile);
      setShelfSource('public-profile');
      setBooks(profileBooks);
      showShareToast(`Viewing @${profile.login}'s public bookshelf (${profileBooks.length} public repos).`);
    } catch (err) {
      setAnalyzeFailure({
        error: err instanceof Error ? err.message : `Unable to load @${username}'s public shelf.`,
        code: 'NOT_FOUND',
      });
    }
  };

  const handleResetToDefaultLibrary = () => {
    cancelPendingBookRequest();
    setViewingProfile(null);
    setShelfSource('local');
    setAnalyzeFailure(null);
    void refreshLibrary();
  };

  const handleLogout = async () => {
    cancelPendingBookRequest();
    await logoutGitHub();
    setAuthUser(null);
    setViewingProfile(null);
    setShelfSource('local');
    setActiveShareToken(null);
    bookCacheRef.current.clear();
    void refreshLibrary();
    showShareToast('Signed out — all ephemeral private session data cleared.');
  };

  const handleSelectBook = async (
    summary: LibraryBookSummary,
    originRect?: BookOriginRect | null
  ) => {
    const cacheKey = `${summary.owner.toLowerCase()}/${summary.repo.toLowerCase()}`;
    setCoverOriginRect(originRect ?? null);
    cancelPendingBookRequest();
    setAnalyzeFailure(null);
    setActiveShareToken(null);

    // Strict Privacy Boundary: NEVER auto-fetch or auto-analyze a private repository.
    // Prompt the user for explicit consent first.
    if (summary.isPrivate) {
      setPendingPrivateRepo(summary);
      return;
    }

    const cached = bookCacheRef.current.get(cacheKey);
    if (cached) {
      setActiveBook(cached);
      setPerspective('developer');
      setScreen('cover');
      return;
    }

    const reqId = ++requestIdRef.current;
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setGeneratingTarget({
      owner: summary.owner,
      repo: summary.repo,
      title: summary.title.default,
      language: summary.primaryLanguage,
    });
    setIsAnalyzing(true);
    showShareToast(`Opening ${summary.owner}/${summary.repo}…`);

    try {
      const fullBook = await fetchStoryBook(summary.owner, summary.repo, controller.signal);
      if (reqId !== requestIdRef.current) return;
      bookCacheRef.current.set(cacheKey, fullBook);
      setActiveBook(fullBook);
      setPerspective('developer');
      setScreen('cover');
      setShareFeedback(null);
    } catch (err) {
      if (reqId !== requestIdRef.current || (err instanceof Error && err.name === 'AbortError')) {
        return;
      }
      // If not cached on server yet, trigger live analysis under the same sequence lock
      await handleAnalyzeRepo(`${summary.owner}/${summary.repo}`, false, false, false, {
        title: summary.title.default,
        language: summary.primaryLanguage,
      });
    } finally {
      if (reqId === requestIdRef.current) {
        abortControllerRef.current = null;
        setIsAnalyzing(false);
        setGeneratingTarget(null);
      }
    }
  };

  const handleAnalyzeRepo = async (
    url: string,
    useIllustrativeFallback = false,
    forceRefresh = false,
    allowPrivateConsent = false,
    previewHint?: AnalyzePreviewHint
  ) => {
    cancelPendingBookRequest();
    const reqId = ++requestIdRef.current;
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setGeneratingTarget(parseTargetFromRepoInput(url, previewHint));
    setIsAnalyzing(true);
    setAnalyzeFailure(null);
    try {
      const { book, failure, ephemeral } = await analyzeGitHubRepository({
        url,
        useIllustrativeFallback,
        forceRefresh,
        allowPrivateConsent,
        signal: controller.signal,
      });
      if (reqId !== requestIdRef.current) return;

      if (book) {
        if (!ephemeral && !book.isPrivate) {
          const key = `${book.owner.toLowerCase()}/${book.repo.toLowerCase()}`;
          bookCacheRef.current.set(key, book);
          if (shelfSource === 'local') {
            void refreshLibrary();
          }
        }
        setActiveBook(book);
        setPerspective('developer');
        setScreen('cover');
      } else if (failure) {
        setAnalyzeFailure(failure);
      }
    } catch (err) {
      if (reqId !== requestIdRef.current || (err instanceof Error && err.name === 'AbortError')) {
        return;
      }
      setAnalyzeFailure({
        error: 'Could not reach the local analysis server.',
        code: 'NETWORK_ERROR',
      });
    } finally {
      if (reqId === requestIdRef.current) {
        abortControllerRef.current = null;
        setIsAnalyzing(false);
        setGeneratingTarget(null);
      }
    }
  };

  const handleConfirmPrivateConsent = async () => {
    if (!pendingPrivateRepo) return;
    const target = pendingPrivateRepo;
    setPendingPrivateRepo(null);
    await handleAnalyzeRepo(`${target.owner}/${target.repo}`, false, true, true);
  };

  const handleShareLibrary = async () => {
    const msg = await copyShareUrl(window.location.origin);
    showShareToast(msg);
  };

  const handleShareBook = async () => {
    if (!activeBook) return;
    if (activeBook.isPrivate && !activeBook.isRedactedShare) {
      setShowPrivateShareModal(true);
      return;
    }
    const url = `${window.location.origin}${buildRoutePath({ kind: 'cover', owner: activeBook.owner, repo: activeBook.repo })}`;
    const msg = await copyShareUrl(url);
    showShareToast(msg);
  };

  const handleConfirmPrivateShare = async () => {
    if (!activeBook) return;
    setShowPrivateShareModal(false);
    try {
      const { token, sharePath } = await createPrivateRedactedShare(activeBook);
      setActiveShareToken(token);
      const fullUrl = `${window.location.origin}${sharePath}`;
      const msg = await copyShareUrl(fullUrl);
      showShareToast(`Redacted private share link ready (repo links disabled) — ${msg}`);
    } catch (err) {
      showShareToast(
        err instanceof Error ? err.message : 'Unable to create redacted share link.'
      );
    }
  };

  const handleRevokeActiveShare = async () => {
    if (!activeShareToken) return;
    try {
      await revokePrivateRedactedShare(activeShareToken);
      setActiveShareToken(null);
      showShareToast('Redacted share link revoked and deleted from memory.');
    } catch {
      showShareToast('Unable to revoke share link.');
    }
  };

  const handleShareFootprint = async () => {
    if (!activeBook) return;
    const url = `${window.location.origin}${buildRoutePath({ kind: 'footprint', owner: activeBook.owner, repo: activeBook.repo })}`;
    const msg = await copyShareUrl(url);
    showShareToast(msg);
  };

  if (screen === 'opening' && activeBook) {
    const edition = activeBook.editions[perspective];
    return (
      <BookOpenCloseStage
        mode="opening"
        book={activeBook}
        leftPage={edition.pages[0] ?? null}
        rightPage={edition.pages[1] ?? null}
        readingLanguage={readingLanguage}
        originRect={openOriginRect}
        onComplete={handleOpenComplete}
      />
    );
  }

  if (screen === 'closing' && activeBook) {
    return (
      <BookOpenCloseStage
        mode="closing"
        book={activeBook}
        leftPage={closingSpread.left}
        rightPage={closingSpread.right}
        readingLanguage={readingLanguage}
        onComplete={handleCloseComplete}
      />
    );
  }

  const privateModals = (
    <>
      {pendingPrivateRepo && (
        <div
          className="editorial-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Private repository consent"
        >
          <div className="editorial-modal-card">
            <p className="editorial-modal-eyebrow">🔒 PRIVATE REPOSITORY CONSENT</p>
            <h2 className="editorial-modal-title">
              Transform {pendingPrivateRepo.owner}/{pendingPrivateRepo.repo} into a Book?
            </h2>
            <p className="editorial-modal-body">
              This repository is private. Before reading any commits, pull requests, or metadata,
              please confirm you authorize ephemeral in-memory book generation:
            </p>
            <ul className="editorial-modal-list">
              <li>
                <strong>Zero Disk Persistence:</strong> Nothing from this repository is saved to{' '}
                <code>.cache/</code>, logs, or any database.
              </li>
              <li>
                <strong>Private by Default:</strong> Only you can see this book in your active
                session unless you explicitly create a redacted share link.
              </li>
              <li>
                <strong>Protected Links on Share:</strong> If you later choose to share this book,
                all repository, PR, issue, and commit links are stripped server-side — keeping only
                public contributor profile links.
              </li>
            </ul>
            <div className="editorial-modal-actions">
              <button
                type="button"
                className="library-primary-btn"
                onClick={() => void handleConfirmPrivateConsent()}
              >
                Authorize &amp; Generate in Memory →
              </button>
              <button
                type="button"
                className="library-ghost-btn"
                onClick={() => setPendingPrivateRepo(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {showPrivateShareModal && activeBook && (
        <div
          className="editorial-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Share redacted private book"
        >
          <div className="editorial-modal-card">
            <p className="editorial-modal-eyebrow">🔒 REDACTED SHARE LINK</p>
            <h2 className="editorial-modal-title">
              Share Read-Only Edition of {activeBook.owner}/{activeBook.repo}?
            </h2>
            <p className="editorial-modal-body">
              Anyone with this link will be able to read the generated book pages, without access
              to your private GitHub repository:
            </p>
            <ul className="editorial-modal-list">
              <li>
                <strong>All Repository Links Disabled:</strong> Repository, PR, commit, issue, and
                file URLs are stripped on the server before issuing the link.
              </li>
              <li>
                <strong>Contributor Profiles Preserved:</strong> Public GitHub profile links of
                contributors remain clickable.
              </li>
              <li>
                <strong>RAM-Only &amp; Revocable:</strong> Stored exclusively in server memory
                (expires in 24h) and revocable anytime with one click.
              </li>
            </ul>
            <div className="editorial-modal-actions">
              <button
                type="button"
                className="library-primary-btn"
                onClick={() => void handleConfirmPrivateShare()}
              >
                Create Redacted Share Link →
              </button>
              <button
                type="button"
                className="library-ghost-btn"
                onClick={() => setShowPrivateShareModal(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
      {isAnalyzing && (
        <BookGeneratingModal
          readingLanguage={readingLanguage}
          target={generatingTarget}
          onCancel={cancelPendingBookRequest}
        />
      )}
    </>
  );

  if (screen === 'cover' && activeBook) {
    return (
      <>
        <ProjectBookCover
          book={activeBook}
          entryOriginRect={coverOriginRect}
          readingLanguage={readingLanguage}
          isRefreshingLive={isAnalyzing}
          shareFeedback={shareFeedback}
          activeShareToken={activeShareToken}
          isAuthenticated={Boolean(authUser)}
          oauthConfigured={oauthConfigured}
          canCustomizeAuthorEdition={Boolean(
            authUser &&
              (authUser.login.toLowerCase() === activeBook.owner.toLowerCase() ||
                activeBook.contributors.some(
                  (c) => c.login.toLowerCase() === authUser.login.toLowerCase()
                ))
          )}
          onChangeReadingLanguage={setReadingLanguage}
          onApplyAuthorPreview={(cfg: AuthorEditionConfig) => {
            setActiveBook((prev) => {
              if (!prev) return prev;
              const updated: StoryBook = {
                ...prev,
                title: cfg.title
                  ? { default: cfg.title, translations: { 'pt-BR': cfg.title } }
                  : prev.title,
                authorEdition: cfg,
                visual: {
                  ...prev.visual,
                  ...(cfg.coverColor
                    ? { coverColor: cfg.coverColor, spineColor: cfg.coverColor }
                    : {}),
                  ...(cfg.coverAccent ? { coverAccent: cfg.coverAccent } : {}),
                },
              };
              bookCacheRef.current.set(
                `${updated.owner.toLowerCase()}/${updated.repo.toLowerCase()}`,
                updated
              );
              return updated;
            });
            showShareToast(
              readingLanguage === 'pt-BR'
                ? 'Prévia da Edição do Autor aplicada na capa! Adicione .storybook.json ao repo para publicar.'
                : 'Author Edition preview applied to cover! Commit .storybook.json to your repo to publish.'
            );
          }}
          onOpenBook={(rect) => {
            if (screen !== 'cover') return;
            cancelPendingBookRequest();
            if (typeof window !== 'undefined' && window.innerWidth < 820) {
              setOpenOriginRect(null);
              setScreen('reader');
              return;
            }
            setOpenOriginRect(rect ?? null);
            setScreen('opening');
          }}
          onRefreshFromGitHub={() =>
            handleAnalyzeRepo(
              `${activeBook.owner}/${activeBook.repo}`,
              false,
              true,
              Boolean(activeBook.isPrivate)
            )
          }
          onShareBook={() => void handleShareBook()}
          onRevokeShare={() => void handleRevokeActiveShare()}
          onBackToLibrary={() => {
            cancelPendingBookRequest();
            setCoverOriginRect(null);
            setScreen('library');
          }}
        />
        {privateModals}
      </>
    );
  }

  if (screen === 'reader' && activeBook) {
    return (
      <>
        <StoryFlipBook
          book={activeBook}
          perspective={perspective}
          readingLanguage={readingLanguage}
          shareFeedback={shareFeedback}
          authUser={authUser}
          oauthConfigured={oauthConfigured}
          onChangePerspective={setPerspective}
          onChangeReadingLanguage={setReadingLanguage}
          onOpenFootprint={() => setScreen('footprint')}
          onShareBook={() => void handleShareBook()}
          onBackToCover={(left, right) => {
            if (typeof window !== 'undefined' && window.innerWidth < 820) {
              setScreen('cover');
              return;
            }
            setClosingSpread({ left, right });
            setScreen('closing');
          }}
          onBackToLibrary={() => setScreen('library')}
        />
        {privateModals}
      </>
    );
  }

  if (screen === 'footprint' && activeBook) {
    return (
      <MyFootprintView
        book={activeBook}
        readingLanguage={readingLanguage}
        shareFeedback={shareFeedback}
        authUser={authUser}
        oauthConfigured={oauthConfigured}
        onChangeReadingLanguage={setReadingLanguage}
        onShareBook={() => void handleShareBook()}
        onShareFootprint={() => void handleShareFootprint()}
        onBackToBook={() => setScreen('reader')}
        onBackToLibrary={() => setScreen('library')}
      />
    );
  }

  if (screen === 'collections') {
    return (
      <>
        <CollectionsDirectory
          readingLanguage={readingLanguage}
          activeSlug={activeCollectionSlug}
          authUser={authUser}
          isAnalyzing={isAnalyzing}
          onSelectCollectionSlug={setActiveCollectionSlug}
          onAnalyzeRepo={(url) => handleAnalyzeRepo(url, false)}
          onGoToMyShelf={() => {
            setScreen('library');
            void handleLoadMyGitHubShelf();
          }}
          onGoToExplore={() => {
            setActiveCollectionSlug(null);
            setScreen('library');
            handleResetToDefaultLibrary();
          }}
        />
        {privateModals}
      </>
    );
  }

  return (
    <>
      <DeveloperLibrary
        books={books}
        libraryTheme={libraryTheme}
        readingLanguage={readingLanguage}
        isAnalyzing={isAnalyzing}
        analyzeFailure={analyzeFailure}
        shareFeedback={shareFeedback}
        authUser={authUser}
        oauthConfigured={oauthConfigured}
        authChecked={authChecked}
        onRecheckAuth={refreshAuthStatus}
        viewingProfile={viewingProfile}
        shelfSource={shelfSource}
        activeCollectionSlug={activeCollectionSlug}
        onSelectCollectionSlug={(slug) => {
          setActiveCollectionSlug(slug);
          if (slug) {
            setScreen('collections');
          }
        }}
        onOpenCollections={(slug) => {
          setActiveCollectionSlug(slug ?? null);
          setScreen('collections');
        }}
        onChangeTheme={setLibraryTheme}
        onChangeReadingLanguage={setReadingLanguage}
        onSelectBook={(b, rect) => void handleSelectBook(b, rect)}
        onAnalyzeRepo={(url, fallback, hint) => handleAnalyzeRepo(url, fallback, false, false, hint)}
        onShareLibrary={() => void handleShareLibrary()}
        onLoadMyGitHubShelf={handleLoadMyGitHubShelf}
        onExploreProfileShelf={handleExploreProfileShelf}
        onResetToDefaultLibrary={handleResetToDefaultLibrary}
        onLogout={handleLogout}
      />
      {privateModals}
    </>
  );
}

export default App;
