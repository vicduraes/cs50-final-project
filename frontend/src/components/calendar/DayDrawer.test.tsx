// @vitest-environment jsdom
import '@/test/setup-dom';
import type { ReactNode } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/link', async () => {
  const React = await import('react');
  return {
    default: ({ href, children, ...rest }: { href: string; children: ReactNode } & Record<string, unknown>) =>
      React.createElement('a', { href, ...rest }, children),
  };
});

import { DayDrawer } from '@/components/calendar/DayDrawer';
import { makeEntry } from '@/test/factories';

const DATE = '2026-11-21';

function setup(props: Partial<React.ComponentProps<typeof DayDrawer>> = {}) {
  const onClose = vi.fn();
  const view = render(
    <DayDrawer open date={DATE} entries={[]} onClose={onClose} {...props} />
  );
  return { onClose, user: userEvent.setup(), ...view };
}

describe('visibility', () => {
  it('renders nothing while closed', () => {
    setup({ open: false });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('renders nothing without a date, even when "open"', () => {
    setup({ date: null });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('is a modal dialog named after the day', () => {
    setup();
    const dialog = screen.getByRole('dialog', { name: 'Saturday, November 21, 2026' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
  });

  it('moves the focus to the close button when it opens', () => {
    setup();
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
  });
});

describe('content', () => {
  it('lists each entry as a link to its page, with category, title, venue and rating', () => {
    setup({
      entries: [
        makeEntry({ id: 'a', title: 'Hamlet', category: 'theaters', creatorOrVenue: 'Theatro Municipal', rating: 5 }),
        makeEntry({ id: 'b', title: 'Torto Arado', category: 'books', creatorOrVenue: '', rating: 3 }),
      ],
    });

    const hamlet = screen.getByRole('link', { name: /Hamlet/ });
    expect(hamlet).toHaveAttribute('href', '/entries/a');
    expect(within(hamlet).getByText('Theaters')).toBeInTheDocument();
    expect(within(hamlet).getByText('Theatro Municipal')).toBeInTheDocument();
    expect(within(hamlet).getByRole('img', { name: 'Rating: 5 out of 5 stars' })).toBeInTheDocument();

    const book = screen.getByRole('link', { name: /Torto Arado/ });
    expect(book).toHaveAttribute('href', '/entries/b');
    expect(within(book).getByRole('img', { name: 'Rating: 3 out of 5 stars' })).toBeInTheDocument();
  });

  it('counts the entries, singular and plural', () => {
    const { unmount } = setup({ entries: [makeEntry()] });
    expect(screen.getByText('1 entry')).toBeInTheDocument();
    unmount();
    setup({ entries: [makeEntry({ id: 'a' }), makeEntry({ id: 'b' })] });
    expect(screen.getByText('2 entries')).toBeInTheDocument();
  });

  it('says so when the day is empty', () => {
    setup();
    expect(screen.getByText('0 entries')).toBeInTheDocument();
    expect(screen.getByText('No cultural activities logged on this day.')).toBeInTheDocument();
  });

  it('always offers to add an entry for that very day', () => {
    setup({ entries: [makeEntry()] });
    expect(screen.getByRole('link', { name: '+ Add entry for this day' })).toHaveAttribute(
      'href',
      `/entries/new?date=${DATE}`
    );
  });
});

describe('closing', () => {
  it('the close button, Escape and a click on the backdrop all close it', async () => {
    const { user, onClose } = setup();
    await user.click(screen.getByRole('button', { name: 'Close' }));
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('dialog').parentElement!);
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('a click inside the panel does not close it', async () => {
    const { user, onClose } = setup({ entries: [makeEntry()] });
    await user.click(screen.getByRole('heading', { name: 'Saturday, November 21, 2026' }));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('stops listening to Escape once closed', async () => {
    const { user, onClose, rerender } = setup();
    rerender(<DayDrawer open={false} date={DATE} entries={[]} onClose={onClose} />);
    await user.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('page scroll lock', () => {
  it('locks the page scroll while open and gives back what it found', () => {
    document.body.style.overflow = 'auto';
    const { rerender, onClose } = setup();
    expect(document.body.style.overflow).toBe('hidden');

    rerender(<DayDrawer open={false} date={DATE} entries={[]} onClose={onClose} />);
    expect(document.body.style.overflow).toBe('auto');
  });

  it('gives the scroll back when the calendar page is left while open', () => {
    document.body.style.overflow = 'auto';
    const { unmount } = setup();
    unmount();
    expect(document.body.style.overflow).toBe('auto');
  });
});
