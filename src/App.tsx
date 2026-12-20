import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpenCloseStage, type BookOriginRect } from './components/BookOpenCloseStage';
import { DeveloperLibrary } from './components/DeveloperLibrary';
import { MyFootprintView } from './components/MyFootprintView';
import { ProjectBookCover } from './components/ProjectBookCover';
import { StoryFlipBook } from './components/StoryFlipBook';
import {
  analyzeGitHubRepository,
  fetchLibraryBooks,
  fetchStoryBook,
  type AnalyzeErrorResult,
} from './lib/storybookApi';
import {
  DEFAULT_LIBRARY_THEME,
  LIBRARY_THEMES,
  LIBRARY_THEME_STORAGE_KEY,
  type LibraryThemeId,
} from './types/libraryTheme';
import type {
  LibraryBookSummary,
  ReadingPerspective,
  StoryBook,
  StoryPage,
} from './types/storybook';

type ScreenState = 'library' | 'cover' | 'opening' | 'reader' | 'closing' | 'footprint';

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

export function App() {
  const [libraryTheme, setLibraryTheme] = useState<LibraryThemeId>(loadSavedLibraryTheme);
  const [screen, setScreen] = useState<ScreenState>('library');
  const [books, setBooks] = useState<LibraryBookSummary[]>([]);
  const [activeBook, setActiveBook] = useState<StoryBook | null>(null);
  const [perspective, setPerspective] = useState<ReadingPerspective>('developer');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeFailure, setAnalyzeFailure] = useState<AnalyzeErrorResult | null>(null);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [openOriginRect, setOpenOriginRect] = useState<BookOriginRect | null>(null);
  const [closingSpread, setClosingSpread] = useState<{
    left: StoryPage | null;
    right: StoryPage | null;
  }>({ left: null, right: null });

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

  useEffect(() => {
    void refreshLibrary();
  }, [refreshLibrary]);

  // Support opening shared book URLs (?book=owner/repo&section=footprint)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sharedBook = params.get('book');
    const sharedSection = params.get('section');
    if (!sharedBook || !sharedBook.includes('/')) return;

    const [owner, repo] = sharedBook.split('/');
    if (!owner || !repo) return;

    void fetchStoryBook(owner, repo)
      .then((book) => {
        setActiveBook(book);
        setScreen(sharedSection === 'footprint' ? 'footprint' : 'cover');
      })
      .catch(() => {
        // Stay on library if book isn't cached yet
      });
  }, []);

  const handleSelectBook = async (summary: LibraryBookSummary) => {
    const cacheKey = `${summary.owner.toLowerCase()}/${summary.repo.toLowerCase()}`;
    cancelPendingBookRequest();
    setAnalyzeFailure(null);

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
      await handleAnalyzeRepo(`${summary.owner}/${summary.repo}`);
    } finally {
      if (reqId === requestIdRef.current) {
        abortControllerRef.current = null;
        setIsAnalyzing(false);
      }
    }
  };

  const handleAnalyzeRepo = async (
    url: string,
    useIllustrativeFallback = false,
    forceRefresh = false
  ) => {
    cancelPendingBookRequest();
    const reqId = ++requestIdRef.current;
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsAnalyzing(true);
    setAnalyzeFailure(null);
    try {
      const { book, failure } = await analyzeGitHubRepository({
        url,
        useIllustrativeFallback,
        forceRefresh,
        signal: controller.signal,
      });
      if (reqId !== requestIdRef.current) return;

      if (book) {
        const key = `${book.owner.toLowerCase()}/${book.repo.toLowerCase()}`;
        bookCacheRef.current.set(key, book);
        setActiveBook(book);
        setPerspective('developer');
        setScreen('cover');
        void refreshLibrary();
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
      }
    }
  };

  const handleShareLibrary = async () => {
    const msg = await copyShareUrl(window.location.origin);
    showShareToast(msg);
  };

  const handleShareBook = async () => {
    if (!activeBook) return;
    const url = `${window.location.origin}/?book=${activeBook.owner}/${activeBook.repo}`;
    const msg = await copyShareUrl(url);
    showShareToast(msg);
  };

  const handleShareFootprint = async () => {
    if (!activeBook) return;
    const url = `${window.location.origin}/?book=${activeBook.owner}/${activeBook.repo}&section=footprint`;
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
        onComplete={handleCloseComplete}
      />
    );
  }

  if (screen === 'cover' && activeBook) {
    return (
      <ProjectBookCover
        book={activeBook}
        isRefreshingLive={isAnalyzing}
        shareFeedback={shareFeedback}
        onOpenBook={(rect) => {
          if (screen !== 'cover') return;
          cancelPendingBookRequest();
          setOpenOriginRect(rect ?? null);
          setScreen('opening');
        }}
        onRefreshFromGitHub={() =>
          handleAnalyzeRepo(`${activeBook.owner}/${activeBook.repo}`, false, true)
        }
        onShareBook={() => void handleShareBook()}
        onBackToLibrary={() => {
          cancelPendingBookRequest();
          setScreen('library');
        }}
      />
    );
  }

  if (screen === 'reader' && activeBook) {
    return (
      <StoryFlipBook
        book={activeBook}
        perspective={perspective}
        shareFeedback={shareFeedback}
        onChangePerspective={setPerspective}
        onOpenFootprint={() => setScreen('footprint')}
        onShareBook={() => void handleShareBook()}
        onBackToCover={(left, right) => {
          setClosingSpread({ left, right });
          setScreen('closing');
        }}
        onBackToLibrary={() => setScreen('library')}
      />
    );
  }

  if (screen === 'footprint' && activeBook) {
    return (
      <MyFootprintView
        book={activeBook}
        shareFeedback={shareFeedback}
        onShareBook={() => void handleShareBook()}
        onShareFootprint={() => void handleShareFootprint()}
        onBackToBook={() => setScreen('reader')}
        onBackToLibrary={() => setScreen('library')}
      />
    );
  }

  return (
    <DeveloperLibrary
      books={books}
      libraryTheme={libraryTheme}
      isAnalyzing={isAnalyzing}
      analyzeFailure={analyzeFailure}
      shareFeedback={shareFeedback}
      onChangeTheme={setLibraryTheme}
      onSelectBook={(b) => void handleSelectBook(b)}
      onAnalyzeRepo={(url, fallback) => handleAnalyzeRepo(url, fallback)}
      onShareLibrary={() => void handleShareLibrary()}
    />
  );
}

export default App;
