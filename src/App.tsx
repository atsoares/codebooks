import { useCallback, useEffect, useState } from 'react';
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

  const handleOpenComplete = useCallback(() => {
    setScreen('reader');
  }, []);

  const handleCloseComplete = useCallback(() => {
    setScreen('cover');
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
    setAnalyzeFailure(null);
    try {
      const fullBook = await fetchStoryBook(summary.owner, summary.repo);
      setActiveBook(fullBook);
      setPerspective('developer');
      setScreen('cover');
    } catch {
      // If not cached, trigger live analysis
      await handleAnalyzeRepo(`${summary.owner}/${summary.repo}`);
    }
  };

  const handleAnalyzeRepo = async (
    url: string,
    useIllustrativeFallback = false,
    forceRefresh = false
  ) => {
    setIsAnalyzing(true);
    setAnalyzeFailure(null);
    try {
      const { book, failure } = await analyzeGitHubRepository({
        url,
        useIllustrativeFallback,
        forceRefresh,
      });

      if (book) {
        setActiveBook(book);
        setPerspective('developer');
        setScreen('cover');
        await refreshLibrary();
      } else if (failure) {
        setAnalyzeFailure(failure);
      }
    } catch {
      setAnalyzeFailure({
        error: 'Could not reach the local analysis server.',
        code: 'NETWORK_ERROR',
      });
    } finally {
      setIsAnalyzing(false);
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
          setOpenOriginRect(rect ?? null);
          setScreen('opening');
        }}
        onRefreshFromGitHub={() =>
          handleAnalyzeRepo(`${activeBook.owner}/${activeBook.repo}`, false, true)
        }
        onShareBook={() => void handleShareBook()}
        onBackToLibrary={() => setScreen('library')}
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
