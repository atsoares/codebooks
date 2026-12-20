import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { listCuratedFallbackBooks } from '../server/github/curatedFallbacks';
import { App } from './App';

describe('GitHub Project Storybook — Four Core Experiences E2E', () => {
  const sampleBooks = listCuratedFallbackBooks();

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
        if (url === '/api/books') {
          return new Response(
            JSON.stringify({
              books: sampleBooks.map((b) => ({
                id: b.id,
                owner: b.owner,
                repo: b.repo,
                repoUrl: b.repoUrl,
                title: b.title,
                subtitle: b.subtitle,
                description: b.description,
                period: b.period,
                updatedAt: b.updatedAt,
                primaryLanguage: b.primaryLanguage,
                provenance: b.provenance,
                visual: b.visual,
                userRelationship: b.userRelationship,
                userContributionsLabel: b.userContributionsLabel,
                contributorsCount: b.contributorsCount,
              })),
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        if (url === '/api/books/reactjs/rfcs') {
          return new Response(JSON.stringify({ book: sampleBooks[0] }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return new Response(JSON.stringify({ error: 'Not found' }), { status: 404 });
      })
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('navigates cleanly across Developer Library -> Book Cover -> Flipbook + Perspectives -> My Footprint', async () => {
    render(<App />);

    // Screen 01: Developer Library with 3 distinct project books & Dark Gallery theme
    expect(screen.getByText('A lifetime in repositories.')).toBeInTheDocument();
    const reactBookBtn = await screen.findByRole('button', {
      name: /Open The Evolution of React/i,
    });
    expect(screen.getByRole('button', { name: /Open Inside the Editor/i })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Open Sound, Open Source & Community/i })
    ).toBeInTheDocument();

    // Screen 02: Project Book Cover (clean coffee-table cover, zero elastic)
    fireEvent.click(reactBookBtn);
    expect(await screen.findByRole('button', { name: 'Open Book →' })).toBeInTheDocument();
    expect(screen.getByText('Source & Credibility:')).toBeInTheDocument();

    // Screen 03: Flipbook Reading Experience + Click TOC Chapter + Dual Post-Its (no top perspective tabs)
    fireEvent.click(screen.getByRole('button', { name: 'Open Book →' }));
    expect(await screen.findByRole('button', { name: 'Table of Contents' })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Developer' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Product / Business' })).not.toBeInTheDocument();

    // Clicking Chapter 02 in Table of Contents navigates to its spread (where Developer & Product differ)
    const tocButtons = await screen.findAllByRole('button', { name: /Go to Chapter/i });
    expect(tocButtons.length).toBeGreaterThanOrEqual(2);
    fireEvent.click(tocButtons[1]);
    expect(screen.getByText(/Spread [2-9]\d* of/i)).toBeInTheDocument();

    // Both Developer & Product Post-Its appear in distinct slots, start closed, and expand independently
    const devPostIt = screen.getByTestId('perspective-postit-developer');
    const prodPostIt = screen.getByTestId('perspective-postit-product');
    expect(devPostIt).toHaveAttribute('data-expanded', 'false');
    expect(prodPostIt).toHaveAttribute('data-expanded', 'false');
    expect(devPostIt.className).not.toBe(prodPostIt.className);

    fireEvent.click(screen.getByRole('button', { name: /Expand Developer margin note/i }));
    expect(devPostIt).toHaveAttribute('data-expanded', 'true');
    expect(prodPostIt).toHaveAttribute('data-expanded', 'false');

    fireEvent.click(
      screen.getByRole('button', { name: /Expand Product and Business margin note/i })
    );
    expect(prodPostIt).toHaveAttribute('data-expanded', 'true');
    expect(screen.getByText(/Spread [2-9]\d* of/i)).toBeInTheDocument();

    // Margin Notes toggle hides/shows Post-Its and highlights smoothly
    const notesToggle = screen.getByRole('button', { name: /Margin Notes: On/i });
    expect(notesToggle).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(notesToggle);
    expect(screen.getByRole('button', { name: /Margin Notes: Off/i })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    fireEvent.click(screen.getByRole('button', { name: /Margin Notes: Off/i }));
    expect(screen.getByRole('button', { name: /Margin Notes: On/i })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    // Close book with closing animation -> returns to Project Book Cover
    fireEvent.click(screen.getByRole('button', { name: /Close book and return to cover/i }));
    expect(await screen.findByRole('button', { name: 'Open Book →' })).toBeInTheDocument();

    // Re-open book -> navigate to My Footprint
    fireEvent.click(screen.getByRole('button', { name: 'Open Book →' }));
    expect(await screen.findByRole('button', { name: 'My Footprint' })).toBeInTheDocument();

    // Screen 04: My Footprint
    fireEvent.click(screen.getByRole('button', { name: 'My Footprint' }));
    expect(
      await screen.findByText('Your contribution to this story.')
    ).toBeInTheDocument();
    expect(screen.getByText('Contribution Timeline')).toBeInTheDocument();

    // Return to Developer Library
    fireEvent.click(screen.getByRole('button', { name: 'Developer Library' }));
    expect(await screen.findByText('A lifetime in repositories.')).toBeInTheDocument();
  });
});
