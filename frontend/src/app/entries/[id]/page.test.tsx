// @vitest-environment jsdom
import '@/test/setup-dom';
import type { ReactNode } from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  router: { back: vi.fn(), replace: vi.fn() },
  useEntry: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'e1' }),
  useRouter: () => mocks.router,
}));
vi.mock('@/lib/entries-hooks', () => ({
  useEntry: mocks.useEntry,
  useUpdateEntry: () => ({ mutateAsync: mocks.update }),
  useDeleteEntry: () => ({ mutateAsync: mocks.remove }),
}));
vi.mock('next/link', async () => {
  const React = await import('react');
  return {
    default: ({ href, children, ...rest }: { href: string; children: ReactNode } & Record<string, unknown>) =>
      React.createElement('a', { href, ...rest }, children),
  };
});
vi.mock('@/components/layout/AppShell', async () => {
  const React = await import('react');
  return { AppShell: ({ children }: { children: ReactNode }) => React.createElement(React.Fragment, null, children) };
});

import EntryDetailPage from '@/app/entries/[id]/page';
import { ApiError } from '@/lib/api';
import { makeEntry } from '@/test/factories';

const entry = makeEntry();
const refetch = vi.fn();

function loaded(data = entry) {
  mocks.useEntry.mockReturnValue({ data, isPending: false, error: null, refetch });
}

beforeEach(() => {
  vi.resetAllMocks();
  loaded();
  mocks.update.mockResolvedValue(entry);
  mocks.remove.mockResolvedValue(undefined);
});

describe('loading and failures', () => {
  it('shows a placeholder while loading', () => {
    mocks.useEntry.mockReturnValue({ data: undefined, isPending: true, error: null, refetch });
    const { container } = render(<EntryDetailPage />);
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });

  it('404 means "not found", with no retry button (retrying cannot help)', () => {
    mocks.useEntry.mockReturnValue({ data: undefined, isPending: false, error: new ApiError(404, 'Entry not found'), refetch });
    render(<EntryDetailPage />);
    expect(screen.getByRole('alert')).toHaveTextContent('Entry not found');
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to journal' })).toHaveAttribute('href', '/');
  });

  it('any other failure says it could not load, and offers a retry', async () => {
    mocks.useEntry.mockReturnValue({ data: undefined, isPending: false, error: new ApiError(500, 'boom'), refetch });
    render(<EntryDetailPage />);
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load this entry');
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('a network failure is not reported as "not found"', () => {
    mocks.useEntry.mockReturnValue({ data: undefined, isPending: false, error: new ApiError(0, 'offline'), refetch });
    render(<EntryDetailPage />);
    expect(screen.getByRole('alert')).not.toHaveTextContent('Entry not found');
  });
});

describe('view mode', () => {
  it('shows everything about the entry, with labels that fit its category', () => {
    render(<EntryDetailPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Dune' })).toBeInTheDocument();
    expect(screen.getByText('Books')).toBeInTheDocument();
    expect(screen.getByText('Finished on Nov 08, 2026')).toBeInTheDocument(); // "Finished on" is the books label
    expect(screen.getByText(/Author:/)).toBeInTheDocument();
    expect(screen.getByText('Frank Herbert')).toBeInTheDocument();
    expect(screen.getByText('(4/5)')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Rating: 4 out of 5 stars' })).toBeInTheDocument();
    expect(screen.getByText('Spice.')).toBeInTheDocument();
  });

  it('keeps the line breaks of the notes', () => {
    loaded(makeEntry({ notes: 'line 1\nline 2' }));
    render(<EntryDetailPage />);
    expect(screen.getByText(/line 1/)).toHaveClass('whitespace-pre-line');
  });

  it('invites the user to add notes when there are none, and hides an empty creator', () => {
    loaded(makeEntry({ notes: '', creatorOrVenue: '' }));
    render(<EntryDetailPage />);
    expect(screen.getByText('No notes yet. Tap Edit to add some.')).toBeInTheDocument();
    expect(screen.queryByText(/Author:/)).not.toBeInTheDocument();
  });

  it('the back button returns to the previous page', async () => {
    render(<EntryDetailPage />);
    await userEvent.setup().click(screen.getByRole('button', { name: /Back/ }));
    expect(mocks.router.back).toHaveBeenCalledTimes(1);
  });
});

describe('editing', () => {
  async function startEditing() {
    const user = userEvent.setup();
    render(<EntryDetailPage />);
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    return user;
  }

  it('opens the form filled in with the entry', async () => {
    await startEditing();
    expect(screen.getByRole('heading', { name: 'Edit Entry' })).toBeInTheDocument();
    expect(screen.getByLabelText('Book title')).toHaveValue('Dune');
    expect(screen.getByLabelText('Author')).toHaveValue('Frank Herbert');
    expect(screen.getByRole('radio', { name: '4 stars' })).toBeChecked();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });

  it('saves the changes, then goes back to the view', async () => {
    const user = await startEditing();
    await user.clear(screen.getByLabelText('Book title'));
    await user.type(screen.getByLabelText('Book title'), 'Dune Messiah');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(mocks.update).toHaveBeenCalledWith({
      category: 'books',
      title: 'Dune Messiah',
      creatorOrVenue: 'Frank Herbert',
      date: '2026-11-08',
      rating: 4,
      notes: 'Spice.',
    });
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Edit Entry' })).not.toBeInTheDocument());
  });

  it('stays in edit mode and explains when saving fails', async () => {
    mocks.update.mockRejectedValue(new ApiError(0, 'Could not reach the server. Check your connection and try again.'));
    const user = await startEditing();
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server.');
    expect(screen.getByRole('heading', { name: 'Edit Entry' })).toBeInTheDocument();
    expect(screen.getByLabelText('Book title')).toHaveValue('Dune'); // nothing the user typed is lost
  });

  it('Cancel (form or header) leaves edit mode without saving', async () => {
    const user = await startEditing();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('heading', { name: 'Edit Entry' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Edit' }));
    await user.click(screen.getByRole('button', { name: /← Cancel/ }));
    expect(screen.queryByRole('heading', { name: 'Edit Entry' })).not.toBeInTheDocument();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it('a discarded edit does not come back the next time the form opens', async () => {
    const user = await startEditing();
    await user.type(screen.getByLabelText('Book title'), ' (draft)');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    await user.click(screen.getByRole('button', { name: 'Edit' }));
    expect(screen.getByLabelText('Book title')).toHaveValue('Dune');
  });
});

describe('deleting', () => {
  async function askToDelete() {
    const user = userEvent.setup();
    render(<EntryDetailPage />);
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    return { user, dialog: screen.getByRole('alertdialog', { name: 'Delete this entry?' }) };
  }

  it('asks for confirmation first, naming the entry, and deletes nothing yet', async () => {
    const { dialog } = await askToDelete();
    expect(dialog).toHaveAccessibleDescription(/"Dune" will be removed from your journal/);
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it('Cancel and Escape close the dialog without deleting', async () => {
    const { user, dialog } = await askToDelete();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it('confirming deletes the entry and returns to the journal (replacing the history entry)', async () => {
    const { user, dialog } = await askToDelete();
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(mocks.router.replace).toHaveBeenCalledWith('/'));
    expect(mocks.remove).toHaveBeenCalledTimes(1);
  });

  it('when deleting fails: closes the dialog, shows why, and stays on the page', async () => {
    mocks.remove.mockRejectedValue(new ApiError(0, 'Could not reach the server. Check your connection and try again.'));
    const { user, dialog } = await askToDelete();
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server.');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(mocks.router.replace).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { level: 1, name: 'Dune' })).toBeInTheDocument();
  });

  it('a generic failure does not leak server details', async () => {
    mocks.remove.mockRejectedValue(new ApiError(500, 'Traceback: secret internals'));
    const { user, dialog } = await askToDelete();
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Could not delete this entry. Please try again.');
    expect(alert).not.toHaveTextContent('Traceback');
  });
});
