import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';

describe('Brainstorm Engineer Journal — End-to-End UI Flow (MVP-01 to MVP-07)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query === '(prefers-reduced-motion: reduce)',
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === '/api/journal') {
          return new Response(
            JSON.stringify({
              repoConfigured: true,
              llmConfigured: false,
              entries: [
                {
                  section: 'studies',
                  filename: '2026-12-15-real-note.md',
                  title: 'Study Note — Real Note',
                  markdown:
                    '# Study Note — Real Note\n\n' +
                    Array.from({ length: 12 }, (_, i) => `Parágrafo real ${i + 1} do repositório.`).join(
                      '\n\n'
                    ),
                  updatedAt: '2026-12-15T20:00:00.000Z',
                },
              ],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        if (url === '/api/drafts/entry') {
          return new Response(
            JSON.stringify({
              draftId: 'draft-1',
              section: 'studies',
              suggestedFilename: '2026-12-15-nova-ideia.md',
              title: 'Nova Ideia',
              markdownContent: '# Study Note — Nova Ideia\n\nRascunho estruturado.',
              mode: 'entry',
              providerUsed: 'local-template',
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        if (url === '/api/entries/commit') {
          return new Response(
            JSON.stringify({
              entry: {
                section: 'studies',
                filename: '2026-12-15-nova-ideia.md',
                title: 'Nova Ideia',
                markdown: '# Study Note — Nova Ideia\n\nRascunho estruturado.',
                updatedAt: '2026-12-15T21:00:00.000Z',
              },
            }),
            { status: 201, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return new Response(JSON.stringify({ error: 'Not found' }), { status: 404 });
      })
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders Closed Cover with cover color selector and persists choice (MVP-01)', () => {
    render(<App />);
    expect(screen.getByText('Brainstorm Engineer Journal')).toBeInTheDocument();

    const burgundyBtn = screen.getByRole('button', { name: 'Capa Bordô Terracota' });
    fireEvent.click(burgundyBtn);

    expect(burgundyBtn).toHaveAttribute('aria-pressed', 'true');
    expect(window.localStorage.getItem('brainstorm-gba:cover-color')).toBe('burgundy');
  });

  it('opens notebook, loads real repo entries, drafts in pencil, and commits only on confirmation (MVP-02 to MVP-06)', async () => {
    vi.useFakeTimers();
    render(<App />);

    fireEvent.click(
      screen.getByRole('button', { name: 'Abrir caderno Brainstorm Engineer Journal' })
    );
    act(() => {
      vi.advanceTimersByTime(50);
    });
    vi.useRealTimers();

    // 5 section tabs present + real entry loaded on the visible sheet
    const leftSheet = await screen.findByTestId('sheet-body-left');
    expect(await within(leftSheet).findByText('Study Note — Real Note')).toBeInTheDocument();
    expect(screen.getByText('studies')).toBeInTheDocument();
    expect(screen.getByText('reviews')).toBeInTheDocument();

    // Write free text on sheet -> request pencil draft
    fireEvent.click(screen.getByRole('button', { name: '✎ escrever na folha' }));
    const textarea = screen.getByRole('textbox', { name: 'Texto livre na folha' });
    fireEvent.change(textarea, { target: { value: 'Minha anotação livre de arquitetura.' } });
    fireEvent.click(screen.getByRole('button', { name: '✎ rascunhar a lápis' }));

    // Pencil draft state appears before any disk commit
    expect(
      await screen.findByRole('button', { name: '✓ confirmar (passar a tinta)' })
    ).toBeInTheDocument();
    expect(
      within(screen.getByTestId('sheet-body-left')).getByText('Study Note — Nova Ideia')
    ).toBeInTheDocument();

    // Explicit confirmation triggers commit to disk ("a tinta")
    fireEvent.click(screen.getByRole('button', { name: '✓ confirmar (passar a tinta)' }));
    expect(
      await screen.findByText(/Gravado a tinta em studies\/2026-12-15-nova-ideia\.md/)
    ).toBeInTheDocument();

    // Closing the notebook plays the close transition and returns to the Closed Cover
    vi.useFakeTimers();
    fireEvent.click(screen.getByRole('button', { name: '← fechar capa' }));
    act(() => {
      vi.advanceTimersByTime(50);
    });
    vi.useRealTimers();
    expect(
      await screen.findByRole('button', {
        name: 'Abrir caderno Brainstorm Engineer Journal',
      })
    ).toBeInTheDocument();
  });
});
