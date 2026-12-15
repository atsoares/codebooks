import { useEffect, useState } from 'react';
import { ClosedCover } from './components/ClosedCover';
import { NotebookSpread } from './components/NotebookSpread';
import { PHASE1_SAMPLE_DOCS } from './lib/sampleContent';
import { COVER_THEMES, type CoverColorId, type JournalSection } from './types/notebook';

const COVER_STORAGE_KEY = 'brainstorm-gba:cover-color';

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
  const [isOpen, setIsOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<JournalSection>('studies');

  useEffect(() => {
    try {
      window.localStorage.setItem(COVER_STORAGE_KEY, coverColor);
    } catch {
      // Ignore storage access errors
    }
  }, [coverColor]);

  return (
    <main className="desk-stage">
      {!isOpen ? (
        <ClosedCover
          selectedColor={coverColor}
          onSelectColor={setCoverColor}
          onOpenNotebook={() => setIsOpen(true)}
        />
      ) : (
        <NotebookSpread
          coverColor={coverColor}
          documents={PHASE1_SAMPLE_DOCS}
          activeSection={activeSection}
          onSelectSection={setActiveSection}
          onCloseNotebook={() => setIsOpen(false)}
        />
      )}
    </main>
  );
}

export default App;
