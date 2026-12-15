import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';

describe('Brainstorm Engineer Journal — Phase 1 UI', () => {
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
  });

  it('renders Closed Cover with cover color selector and persists choice (MVP-01)', () => {
    render(<App />);
    expect(screen.getByText('Brainstorm Engineer Journal')).toBeInTheDocument();

    const burgundyBtn = screen.getByRole('button', { name: 'Capa Bordô Terracota' });
    fireEvent.click(burgundyBtn);

    expect(burgundyBtn).toHaveAttribute('aria-pressed', 'true');
    expect(window.localStorage.getItem('brainstorm-gba:cover-color')).toBe('burgundy');
  });

  it('opens notebook spread with 5 section tabs and paginates long content without scroll (MVP-02, MVP-03)', async () => {
    vi.useFakeTimers();
    render(<App />);

    const openBtn = screen.getByRole('button', {
      name: 'Abrir caderno Brainstorm Engineer Journal',
    });
    fireEvent.click(openBtn);
    act(() => {
      vi.advanceTimersByTime(50);
    });
    vi.useRealTimers();

    expect(await screen.findByRole('navigation', { name: 'Seções do caderno' })).toBeInTheDocument();
    expect(screen.getByText('studies')).toBeInTheDocument();
    expect(screen.getByText('experiments')).toBeInTheDocument();
    expect(screen.getByText('articles')).toBeInTheDocument();
    expect(screen.getByText('videos')).toBeInTheDocument();
    expect(screen.getByText('reviews')).toBeInTheDocument();

    // Long study note should break across multiple pages
    expect(screen.getByText(/páginas\)/)).toBeInTheDocument();
  });
});
