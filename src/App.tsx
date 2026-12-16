import { useCallback, useEffect, useState } from 'react';
import { ClosedCover } from './components/ClosedCover';
import { NotebookSpread, type NotebookDocumentInput } from './components/NotebookSpread';
import {
  commitConfirmedDraft,
  fetchJournalSnapshot,
  requestEntryDraft,
  requestWeeklyReviewDraft,
  type PencilDraftProposal,
} from './lib/api';
import { COVER_THEMES, type CoverColorId, type JournalSection } from './types/notebook';

const COVER_STORAGE_KEY = 'brainstorm-gba:cover-color';

export type BookLifecycleState = 'closed' | 'opening' | 'open' | 'closing';

function loadSavedCoverColor(): CoverColorId {
  try {
    const saved = window.localStorage.getItem(COVER_STORAGE_KEY);
    if (saved && COVER_THEMES.some((theme) => theme.id === saved)) {
      return saved as CoverColorId;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'obsidian';
}

export function App() {
  const [coverColor, setCoverColor] = useState<CoverColorId>(loadSavedCoverColor);
  const [bookState, setBookState] = useState<BookLifecycleState>('closed');
  const [justClosed, setJustClosed] = useState(false);
  const [activeSection, setActiveSection] = useState<JournalSection>('studies');
  const [documents, setDocuments] = useState<NotebookDocumentInput[]>([]);
  const [pencilDraft, setPencilDraft] = useState<PencilDraftProposal | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(COVER_STORAGE_KEY, coverColor);
    } catch {
      // Ignore storage access errors
    }
  }, [coverColor]);

  const loadJournal = useCallback(async () => {
    try {
      const snapshot = await fetchJournalSnapshot();
      setDocuments(snapshot.entries);
      if (snapshot.error) {
        setErrorMessage(snapshot.error);
      } else {
        setErrorMessage(null);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Não foi possível conectar ao servidor local.'
      );
    }
  }, []);

  // Preload real repository entries immediately so pages already have their text when the cover opens
  useEffect(() => {
    void loadJournal();
  }, [loadJournal]);

  const handleOpenComplete = useCallback(() => {
    setBookState('open');
  }, []);

  const handleCloseComplete = useCallback(() => {
    setJustClosed(true);
    setBookState('closed');
  }, []);

  const handleRequestEntryDraft = async (rawText: string, section: JournalSection) => {
    setIsBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const proposal = await requestEntryDraft(rawText, section);
      setPencilDraft(proposal);
      setStatusMessage(
        'Rascunho a lápis montado no template local. Revise e confirme para gravar.'
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Erro ao gerar rascunho.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleRequestWeeklyReview = async () => {
    setIsBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const proposal = await requestWeeklyReviewDraft();
      setActiveSection('reviews');
      setPencilDraft(proposal);
      setStatusMessage(
        'Rascunho de revisão semanal pronto a lápis. Ajuste e confirme para gravar em reviews/.'
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Erro ao gerar revisão semanal.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleConfirmPencilDraft = async (payload: {
    section: JournalSection;
    filename: string;
    markdownContent: string;
  }) => {
    setIsBusy(true);
    setErrorMessage(null);
    try {
      const saved = await commitConfirmedDraft(payload);
      setPencilDraft(null);
      setActiveSection(saved.section);
      setStatusMessage(`Gravado a tinta em ${saved.section}/${saved.filename}`);
      await loadJournal();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Erro ao gravar no disco.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleDiscardPencilDraft = () => {
    setPencilDraft(null);
    setErrorMessage(null);
    setStatusMessage('Rascunho a lápis descartado (nenhum arquivo alterado no disco).');
  };

  return (
    <main className="desk-stage">
      {bookState === 'closed' ? (
        <ClosedCover
          selectedColor={coverColor}
          justClosed={justClosed}
          onSelectColor={setCoverColor}
          onOpenNotebook={() => {
            setJustClosed(false);
            setBookState('opening');
          }}
        />
      ) : (
        <NotebookSpread
          bookState={bookState}
          coverColor={coverColor}
          documents={documents}
          activeSection={activeSection}
          pencilDraft={pencilDraft}
          isBusy={isBusy}
          statusMessage={statusMessage}
          errorMessage={errorMessage}
          onSelectSection={setActiveSection}
          onCloseNotebook={() => {
            setPencilDraft(null);
            setBookState('closing');
          }}
          onOpenTransitionComplete={handleOpenComplete}
          onCloseTransitionComplete={handleCloseComplete}
          onRequestEntryDraft={handleRequestEntryDraft}
          onRequestWeeklyReview={handleRequestWeeklyReview}
          onConfirmPencilDraft={handleConfirmPencilDraft}
          onDiscardPencilDraft={handleDiscardPencilDraft}
        />
      )}
    </main>
  );
}

export default App;
