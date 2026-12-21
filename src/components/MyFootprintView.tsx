import { resolveLocalizedText, type StoryBook } from '../types/storybook';

interface MyFootprintViewProps {
  book: StoryBook;
  readingLanguage?: string;
  shareFeedback: string | null;
  onShareBook: () => void;
  onShareFootprint: () => void;
  onBackToBook: () => void;
  onBackToLibrary: () => void;
}

const TYPE_LABELS: Record<string, string> = {
  pull_request: 'Pull Request',
  issue: 'Issue',
  review: 'Code Review',
  discussion: 'Discussion',
  documentation: 'Documentation',
};

/**
 * Screen 04 — My Footprint.
 * Contextualizes an individual's contributions within the collective story of the project.
 */
export function MyFootprintView({
  book,
  readingLanguage = 'en',
  shareFeedback,
  onShareBook,
  onShareFootprint,
  onBackToBook,
  onBackToLibrary,
}: MyFootprintViewProps) {
  const { footprint } = book;

  return (
    <div className="footprint-screen">
      <header className="cover-screen-top">
        <div className="reader-nav-group">
          <button type="button" className="editorial-link-btn" onClick={onBackToBook}>
            ← Return to Book
          </button>
          <button type="button" className="editorial-link-btn" onClick={onBackToLibrary}>
            Developer Library
          </button>
        </div>

        <div className="reader-nav-group">
          <button type="button" className="editorial-link-btn" onClick={onShareBook}>
            Share Full Book
          </button>
          <button type="button" className="editorial-link-btn" onClick={onShareFootprint}>
            Share My Footprint
          </button>
        </div>
      </header>

      {shareFeedback && <div className="cover-share-toast">{shareFeedback}</div>}

      <main className="footprint-sheet">
        <div className="footprint-header">
          <p className="colophon-eyebrow">
            MY FOOTPRINT · {book.owner.toUpperCase()} / {book.repo.toUpperCase()}
          </p>
          <h1 className="footprint-title">Your contribution to this story.</h1>
          <p className="footprint-intro">
            {resolveLocalizedText(footprint.relationshipSummary, readingLanguage)}
          </p>

          <div className="footprint-meta-row">
            <span>
              Book: <strong>{resolveLocalizedText(book.title, readingLanguage)}</strong>
            </span>
            <span>Period: {footprint.period}</span>
            {footprint.isIllustrative && (
              <span className="provenance-pill provenance-illustrative_demo">
                Illustrative Preview · GitHub OAuth Ready
              </span>
            )}
          </div>
        </div>

        <hr className="ed-editorial-rule" />

        <section aria-label="Contribution timeline">
          <h2 className="footprint-section-heading">Contribution Timeline</h2>
          <ol className="footprint-timeline">
            {footprint.items.map((item) => (
              <li key={item.id} className="footprint-item">
                <div className="footprint-item-aside">
                  <span className="footprint-item-date">{item.date}</span>
                  <span className="footprint-item-type">
                    {TYPE_LABELS[item.type] ?? item.type}
                  </span>
                </div>

                <div className="footprint-item-body">
                  <h3 className="footprint-item-title">{item.title}</h3>
                  <p className="footprint-item-desc">
                    {resolveLocalizedText(item.description, readingLanguage)}
                  </p>
                  {item.milestoneConnection && (
                    <p className="footprint-milestone">
                      <strong>Project Milestone Context:</strong>{' '}
                      {resolveLocalizedText(item.milestoneConnection, readingLanguage)}
                    </p>
                  )}
                  <div className="footprint-item-footer">
                    {item.collaborators && item.collaborators.length > 0 && (
                      <span className="footprint-collab">
                        Alongside {item.collaborators.map((c) => `@${c}`).join(', ')}
                      </span>
                    )}
                    <a
                      href={item.evidenceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ed-evidence-link"
                    >
                      ↗ {item.evidenceLabel}
                    </a>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <footer className="footprint-collective-note">
          <p>
            The complete Project Book tells the collective story of{' '}
            <strong>
              {book.owner}/{book.repo}
            </strong>
            . My Footprint places your work in context alongside every collaborator who helped
            shape it.
          </p>
        </footer>
      </main>
    </div>
  );
}
