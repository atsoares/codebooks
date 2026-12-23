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
        if (url === '/api/auth/me') {
          return new Response(
            JSON.stringify({
              oauthConfigured: true,
              user: {
                login: sampleBooks[0]!.owner,
                profileUrl: `https://github.com/${sampleBooks[0]!.owner}`,
              },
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

    // Screen 01: Developer Library with Stripe Press Spine Shelf
    expect(
      screen.getByRole('heading', {
        name: /GitHub repositories, published as engineering books/i,
      })
    ).toBeInTheDocument();
    const reactBookBtn = await screen.findByRole('button', {
      name: /Open The Evolution of React/i,
    });
    expect(screen.getByRole('button', { name: /Open Inside the Editor/i })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Open Sound, Open Source & Community/i })
    ).toBeInTheDocument();

    // Clicking an unselected spine pivots it to the front cover; clicking its "+ Open Book +" pill opens Details & Colophon
    fireEvent.click(reactBookBtn);
    const openDetailsBtn = screen.queryByRole('button', { name: 'Open Book →' });
    if (!openDetailsBtn) {
      const reactOpenCoverBtn = await screen.findByRole('button', {
        name: /Open The Evolution of React/i,
      });
      fireEvent.click(reactOpenCoverBtn);
    }

    // Screen 02: Book Details & Colophon (Stripe Press split view; owner sees Customize Cover)
    expect(await screen.findByRole('button', { name: 'Open Book →' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Colophon/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Customize Cover/i })).toBeInTheDocument();

    // Screen 03: Flipbook Reading Experience + Click TOC Chapter + Dual Post-Its (no top perspective tabs)
    fireEvent.click(screen.getByRole('button', { name: 'Open Book →' }));
    expect(await screen.findByRole('button', { name: 'Table of Contents' })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Developer' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Product / Business' })).not.toBeInTheDocument();

    // Clicking Chapter 02 in Table of Contents navigates to its spread
    const tocButtons = await screen.findAllByRole('button', { name: /Go to Chapter/i });
    expect(tocButtons.length).toBeGreaterThanOrEqual(2);
    const chapter02Btn = screen.getByRole('button', { name: /Go to Chapter 02:/i });
    fireEvent.click(chapter02Btn);
    expect(screen.getByText(/Spread [2-9]\d* of/i)).toBeInTheDocument();

    // Post-Its are removed; instead Margin Notes highlights carry distinct non-repeating insight tooltips
    expect(screen.queryByTestId('perspective-postit-developer')).not.toBeInTheDocument();
    expect(screen.queryByTestId('perspective-postit-product')).not.toBeInTheDocument();
    const tooltips = screen.queryAllByRole('tooltip');
    expect(tooltips.length).toBeGreaterThanOrEqual(1);

    // Margin Notes toggle hides/shows highlights & insight tooltips smoothly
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
    expect(
      await screen.findByRole('heading', {
        name: /GitHub repositories, published as engineering books/i,
      })
    ).toBeInTheDocument();
  });
});
