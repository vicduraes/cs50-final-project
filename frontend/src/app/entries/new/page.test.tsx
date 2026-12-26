// @vitest-environment jsdom
import '@/test/setup-dom';
import type { ReactNode } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  router: { push: vi.fn(), back: vi.fn() },
  mutateAsync: vi.fn(),
}));
vi.mock('next/navigation', () => ({ useRouter: () => mocks.router }));
vi.mock('@/lib/entries-hooks', () => ({ useCreateEntry: () => ({ mutateAsync: mocks.mutateAsync }) }));
vi.mock('@/components/layout/AppShell', async () => {
  const React = await import('react');
  return { AppShell: ({ children }: { children: ReactNode }) => React.createElement(React.Fragment, null, children) };
});

import NewEntryPage from '@/app/entries/new/page';
import { ApiError } from '@/lib/api';

const TODAY = '2026-11-22';

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ toFake: ['Date'] }); // freeze only the clock, so user-event keeps working
  vi.setSystemTime(new Date(2026, 10, 22, 12, 0, 0));
  window.history.pushState({}, '', '/entries/new');
});
afterEach(() => {
  vi.useRealTimers();
  window.history.pushState({}, '', '/');
});

const dateField = () => screen.findByLabelText('Watched on');

describe('initial values', () => {
  it('starts as a movie, dated today, with no rating chosen', async () => {
    render(<NewEntryPage />);
    expect(await dateField()).toHaveValue(TODAY);
    expect(screen.getByRole('button', { name: 'Movies' })).toHaveAttribute('aria-pressed', 'true');
    for (const radio of screen.getAllByRole('radio')) expect(radio).not.toBeChecked();
  });

  it('uses ?date= from the calendar', async () => {
    window.history.pushState({}, '', '/entries/new?date=2026-11-03');
    render(<NewEntryPage />);
    expect(await dateField()).toHaveValue('2026-11-03');
  });

  it.each(['garbage', '2026-1-3', '', '20261103'])('ignores a malformed ?date=%s', async (value) => {
    window.history.pushState({}, '', `/entries/new?date=${value}`);
    render(<NewEntryPage />);
    expect(await dateField()).toHaveValue(TODAY);
  });

  // KNOWN BUG: the page only checks the SHAPE of ?date= (digits and dashes), so a date that
  // does not exist reaches the form. Fix: also check that new Date(...) round-trips to the same text.
  // Expected to fail today; when it starts passing, remove `.fails`.
  it.fails('ignores a ?date= that has the right shape but is not a real date', async () => {
    window.history.pushState({}, '', '/entries/new?date=2026-13-45');
    render(<NewEntryPage />);
    expect(await dateField()).toHaveValue(TODAY);
  });

  it('preselects the category from ?category= (e.g. the Journal filter with no entries yet)', async () => {
    window.history.pushState({}, '', '/entries/new?category=books');
    render(<NewEntryPage />);
    expect(await screen.findByRole('button', { name: 'Books' })).toHaveAttribute('aria-pressed', 'true');
    expect(await screen.findByLabelText('Book title')).toBeInTheDocument();
  });

  it.each(['unknown', 'Movies', '', 'movie', 'cinema'])(
    'falls back to Movies for an invalid ?category=%s',
    async (value) => {
      window.history.pushState({}, '', `/entries/new?category=${value}`);
      render(<NewEntryPage />);
      expect(await screen.findByRole('button', { name: 'Movies' })).toHaveAttribute('aria-pressed', 'true');
    }
  );

  it('combines ?date= and ?category= from the same link', async () => {
    window.history.pushState({}, '', '/entries/new?date=2026-11-03&category=concerts');
    render(<NewEntryPage />);
    expect(await screen.findByRole('button', { name: 'Concerts' })).toHaveAttribute('aria-pressed', 'true');
    expect(await screen.findByLabelText('Attended on')).toHaveValue('2026-11-03');
  });
});

describe('saving', () => {
  async function fillAndSubmit(user: ReturnType<typeof userEvent.setup>) {
    await user.type(await screen.findByLabelText('Movie title'), 'Dune');
    await user.click(screen.getByRole('radio', { name: '4 stars' }));
    await user.click(screen.getByRole('button', { name: 'Save to Journal' }));
  }

  it('sends the entry and goes back to the journal', async () => {
    mocks.mutateAsync.mockResolvedValue({});
    const user = userEvent.setup();
    render(<NewEntryPage />);

    await fillAndSubmit(user);

    await waitFor(() => expect(mocks.router.push).toHaveBeenCalledWith('/'));
    expect(mocks.mutateAsync).toHaveBeenCalledWith({
      category: 'movies',
      title: 'Dune',
      creatorOrVenue: '',
      date: TODAY,
      rating: 4,
      notes: '',
    });
  });

  it('does not call the API for an invalid form', async () => {
    const user = userEvent.setup();
    render(<NewEntryPage />);
    await user.click(await screen.findByRole('button', { name: 'Save to Journal' }));
    expect(mocks.mutateAsync).not.toHaveBeenCalled();
    expect(screen.getByText('Give this entry a title.')).toBeInTheDocument();
  });

  it('shows the network message and stays on the page when the server is unreachable', async () => {
    mocks.mutateAsync.mockRejectedValue(new ApiError(0, 'Could not reach the server. Check your connection and try again.'));
    const user = userEvent.setup();
    render(<NewEntryPage />);

    await fillAndSubmit(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server.');
    expect(mocks.router.push).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Save to Journal' })).toBeEnabled(); // can try again
  });

  it('shows a generic message for any other failure, without leaking server details', async () => {
    mocks.mutateAsync.mockRejectedValue(new ApiError(500, 'Traceback: secret internals'));
    const user = userEvent.setup();
    render(<NewEntryPage />);

    await fillAndSubmit(user);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Could not save your entry. Please try again.');
    expect(alert).not.toHaveTextContent('Traceback');
  });

  it('disables the button while the request is running (no double submit)', async () => {
    mocks.mutateAsync.mockReturnValue(new Promise(() => {})); // never finishes
    const user = userEvent.setup();
    render(<NewEntryPage />);

    await fillAndSubmit(user);

    expect(await screen.findByRole('button', { name: 'Loading...' })).toBeDisabled();
    expect(mocks.mutateAsync).toHaveBeenCalledTimes(1);
  });

  it('the back button goes to the previous page', async () => {
    const user = userEvent.setup();
    render(<NewEntryPage />);
    await user.click(screen.getByRole('button', { name: /Back/ }));
    expect(mocks.router.back).toHaveBeenCalledTimes(1);
  });
});
