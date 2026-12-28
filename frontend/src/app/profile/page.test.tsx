// @vitest-environment jsdom
import '@/test/setup-dom';
import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  useSession: vi.fn(),
  signOut: vi.fn(),
  useStats: vi.fn(),
}));
vi.mock('next-auth/react', () => ({ useSession: mocks.useSession, signOut: mocks.signOut }));
vi.mock('@/lib/entries-hooks', () => ({ useStats: mocks.useStats }));
vi.mock('@/components/layout/AppShell', async () => {
  const React = await import('react');
  return { AppShell: ({ children }: { children: ReactNode }) => React.createElement(React.Fragment, null, children) };
});

import ProfilePage from '@/app/profile/page';
import { CATEGORY_LABELS, ENTRY_CATEGORIES, type Stats } from '@/types/entry';

const EMPTY_BY_CATEGORY = Object.fromEntries(ENTRY_CATEGORIES.map((c) => [c, 0])) as Stats['byCategory'];

function makeStats(overrides: Partial<Stats> = {}): Stats {
  return {
    total: 0,
    averageRating: null,
    thisMonth: 0,
    streak: 0,
    byCategory: EMPTY_BY_CATEGORY,
    topCategory: null,
    ...overrides,
  };
}

function stats(overrides: Record<string, unknown> = {}) {
  return { data: undefined, isPending: false, isError: false, refetch: vi.fn(), ...overrides };
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.useSession.mockReturnValue({
    data: { user: { name: 'Ada Lovelace', email: 'ada@example.com', image: null } },
  });
  mocks.useStats.mockReturnValue(stats({ data: makeStats() }));
});

describe('identity', () => {
  it('shows the name and email from the session', () => {
    render(<ProfilePage />);
    expect(screen.getByRole('heading', { name: 'Ada Lovelace' })).toBeInTheDocument();
    expect(screen.getByText('ada@example.com')).toBeInTheDocument();
  });

  it('shows a photo when the session has one, with an accessible alt text', () => {
    mocks.useSession.mockReturnValue({ data: { user: { name: 'Ada Lovelace', image: 'https://x/a.png' } } });
    render(<ProfilePage />);
    expect(screen.getByRole('img', { name: 'Photo of Ada Lovelace' })).toHaveAttribute('src', 'https://x/a.png');
  });

  it('falls back to an initial when there is no photo', () => {
    render(<ProfilePage />);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByText('A')).toBeInTheDocument();
  });

  it('signs out to the login page', async () => {
    render(<ProfilePage />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Sign Out' }));
    expect(mocks.signOut).toHaveBeenCalledWith({ callbackUrl: '/login' });
  });
});

describe('stats loading and errors', () => {
  it('shows skeletons for the stat cards and the category list while loading', () => {
    mocks.useStats.mockReturnValue(stats({ isPending: true }));
    const { container } = render(<ProfilePage />);
    expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0);
    expect(screen.queryByText('Log your first entry to see your stats here.')).not.toBeInTheDocument();
  });

  it('shows a retry option when stats fail to load', async () => {
    const refetch = vi.fn();
    mocks.useStats.mockReturnValue(stats({ isError: true, refetch }));
    render(<ProfilePage />);
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load your stats.');
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('invites the user to log their first entry when there is nothing yet', () => {
    render(<ProfilePage />);
    expect(screen.getByText('Log your first entry to see your stats here.')).toBeInTheDocument();
  });
});

describe('the "by category" bar is relative to the most logged category', () => {
  // Each row is a <li> with a label span, a bar (a div wrapping the filled-width div),
  // and a count span; finding the row by its label and reading its one nested div > div
  // avoids depending on exactly how many parents sit between the label and the bar.
  function widthOf(label: string) {
    const row = screen.getByText(label).closest('li') as HTMLElement;
    const bar = row.querySelector('div > div') as HTMLElement;
    return bar.style.width;
  }

  it('gives the most logged category a 100% bar, and scales the rest against it', () => {
    mocks.useStats.mockReturnValue(
      stats({
        data: makeStats({
          total: 16,
          topCategory: 'movies',
          byCategory: { ...EMPTY_BY_CATEGORY, movies: 8, books: 4, games: 2 },
        }),
      })
    );
    render(<ProfilePage />);

    expect(widthOf(CATEGORY_LABELS.movies)).toBe('100%'); // 8 / 8
    expect(widthOf(CATEGORY_LABELS.books)).toBe('50%'); // 4 / 8
    expect(widthOf(CATEGORY_LABELS.games)).toBe('25%'); // 2 / 8
    expect(widthOf(CATEGORY_LABELS.series)).toBe('0%'); // untouched category
  });

  it('re-scales every bar when the most logged category changes', () => {
    mocks.useStats.mockReturnValue(
      stats({
        data: makeStats({
          total: 10,
          topCategory: 'books',
          byCategory: { ...EMPTY_BY_CATEGORY, books: 10, movies: 5 },
        }),
      })
    );
    const { rerender } = render(<ProfilePage />);

    expect(widthOf(CATEGORY_LABELS.books)).toBe('100%');
    expect(widthOf(CATEGORY_LABELS.movies)).toBe('50%');

    mocks.useStats.mockReturnValue(
      stats({
        data: makeStats({
          total: 10,
          topCategory: 'movies',
          byCategory: { ...EMPTY_BY_CATEGORY, movies: 10, books: 5 },
        }),
      })
    );
    rerender(<ProfilePage />);

    expect(widthOf(CATEGORY_LABELS.movies)).toBe('100%');
    expect(widthOf(CATEGORY_LABELS.books)).toBe('50%');
  });

  it('shows a tie between two categories as two full-width bars', () => {
    mocks.useStats.mockReturnValue(
      stats({
        data: makeStats({
          total: 10,
          topCategory: 'movies',
          byCategory: { ...EMPTY_BY_CATEGORY, movies: 5, books: 5 },
        }),
      })
    );
    render(<ProfilePage />);

    expect(widthOf(CATEGORY_LABELS.movies)).toBe('100%');
    expect(widthOf(CATEGORY_LABELS.books)).toBe('100%');
  });

  it('every bar transitions smoothly instead of jumping to its new width', () => {
    mocks.useStats.mockReturnValue(
      stats({ data: makeStats({ total: 1, topCategory: 'movies', byCategory: { ...EMPTY_BY_CATEGORY, movies: 1 } }) })
    );
    render(<ProfilePage />);
    const row = screen.getByText(CATEGORY_LABELS.movies).closest('li') as HTMLElement;
    expect(row.querySelector('div > div')).toHaveClass('transition-[width]');
  });
});
