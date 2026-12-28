// @vitest-environment jsdom
import '@/test/setup-dom';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MonthCalendar } from '@/components/calendar/MonthCalendar';
import { CATEGORY_STYLE } from '@/lib/category-style';
import { makeEntry } from '@/test/factories';
import type { CulturalEntry } from '@/types/entry';

function setup(
  props: Partial<React.ComponentProps<typeof MonthCalendar>> = {},
  entries: Record<string, CulturalEntry[]> = {}
) {
  const handlers = {
    onSelectDate: vi.fn(),
    onPrevMonth: vi.fn(),
    onNextMonth: vi.fn(),
    onToday: vi.fn(),
  };
  const view = render(
    <MonthCalendar
      year={2026}
      month={10} // November
      entriesByDate={entries}
      selectedDate={null}
      today="2026-11-22"
      {...handlers}
      {...props}
    />
  );
  return { ...handlers, ...view, user: userEvent.setup() };
}

const dayButtons = (container: HTMLElement) => container.querySelectorAll('button[aria-pressed]');
const blanks = (container: HTMLElement) => container.querySelectorAll('div[aria-hidden="true"]');
const day = (label: RegExp) => screen.getByRole('button', { name: label });

describe('month grid (2026-11-01 is a Sunday; 2026-12-01 a Tuesday; 2027-01-01 a Friday)', () => {
  it.each([
    [2026, 10, 30, 0], // November 2026: starts on Sunday, no blanks
    [2026, 11, 31, 2], // December 2026: starts on Tuesday
    [2027, 0, 31, 5], // January 2027: starts on Friday
    [2026, 1, 28, 0], // February 2026: not a leap year
    [2028, 1, 29, 2], // February 2028: leap year, starts on Tuesday
    [2100, 1, 28, 1], // 2100 is NOT a leap year (divisible by 100 but not by 400)
  ])('%i/%i has %i days and %i leading blanks', (year, month, days, leading) => {
    const { container } = setup({ year, month });
    expect(dayButtons(container)).toHaveLength(days);
    expect(blanks(container)).toHaveLength(leading);
  });

  it('shows the month and year in the title', () => {
    setup();
    expect(screen.getByRole('heading', { name: 'November 2026' })).toBeInTheDocument();
  });

  it('shows the seven week days', () => {
    const { container } = setup();
    const headers = container.querySelectorAll('.grid-cols-7')[0].children;
    expect(headers).toHaveLength(7);
    expect(headers[0].textContent).toContain('Sun');
    expect(headers[6].textContent).toContain('Sat');
  });

  it('every day has a descriptive name with the weekday', () => {
    setup();
    expect(day(/^Sunday, November 1, 2026$/)).toBeInTheDocument();
    expect(day(/^Monday, November 30, 2026$/)).toBeInTheDocument();
  });
});

describe('days with entries', () => {
  const entries = {
    '2026-11-10': [makeEntry({ id: 'a', category: 'movies' })],
    '2026-11-21': [
      makeEntry({ id: 'b', category: 'theaters' }),
      makeEntry({ id: 'c', category: 'books' }),
    ],
  };

  it('shows the icon of the FIRST entry of the day', () => {
    setup({}, entries);
    expect(within(day(/November 10, 2026/)).getByText(CATEGORY_STYLE.movies.icon)).toBeInTheDocument();
    const busyDay = day(/November 21, 2026/);
    expect(within(busyDay).getByText(CATEGORY_STYLE.theaters.icon)).toBeInTheDocument();
    expect(within(busyDay).queryByText(CATEGORY_STYLE.books.icon)).not.toBeInTheDocument();
  });

  it('colors the day with the color of that category', () => {
    setup({}, entries);
    for (const cls of CATEGORY_STYLE.movies.cell.split(' ')) {
      expect(day(/November 10, 2026/)).toHaveClass(cls);
    }
  });

  it('announces the number of entries, singular and plural', () => {
    setup({}, entries);
    expect(day(/November 10, 2026, 1 entry$/)).toBeInTheDocument();
    expect(day(/November 21, 2026, 2 entries$/)).toBeInTheDocument();
    expect(day(/November 11, 2026$/)).toBeInTheDocument(); // nothing logged: no count
  });

  it('shows a count badge only when a day has more than one entry', () => {
    setup({}, entries);
    expect(within(day(/November 21, 2026/)).getByText('2')).toBeInTheDocument();
    expect(within(day(/November 10, 2026/)).queryByText('1')).not.toBeInTheDocument();
  });

  it('counts the entries of the month in the subtitle (singular and plural)', () => {
    const { unmount } = setup({}, entries);
    expect(screen.getByText('3 entries this month')).toBeInTheDocument();
    unmount();
    setup({}, { '2026-11-10': entries['2026-11-10'] });
    expect(screen.getByText('1 entry this month')).toBeInTheDocument();
  });

  it('says "0 entries" for an empty month', () => {
    setup();
    expect(screen.getByText('0 entries this month')).toBeInTheDocument();
  });

  it('hides the day number when the icon is shown (icon + number was crowded), but keeps it for empty days', () => {
    setup({}, entries);
    const busyDay = day(/November 10, 2026/);
    expect(within(busyDay).getByText(CATEGORY_STYLE.movies.icon)).toBeInTheDocument();
    expect(within(busyDay).queryByText('10')).not.toBeInTheDocument();

    const emptyDay = day(/^Sunday, November 15, 2026$/);
    expect(within(emptyDay).getByText('15')).toBeInTheDocument();
  });

  it('still keeps the count badge on a busy day once the day number is gone', () => {
    setup({}, entries);
    const busyDay = day(/November 21, 2026, 2 entries/);
    expect(within(busyDay).queryByText('21')).not.toBeInTheDocument();
    expect(within(busyDay).getByText('2')).toBeInTheDocument(); // the entry-count badge
  });
});

describe('today and selection', () => {
  it('marks today with a ring', () => {
    setup();
    expect(day(/November 22, 2026/)).toHaveClass('ring-brand');
    expect(day(/November 23, 2026/)).not.toHaveClass('ring-brand');
  });

  it('does not mark today when it is in another month', () => {
    const { container } = setup({ today: '2026-12-05' });
    expect(container.querySelector('.ring-brand')).toBeNull();
  });

  it('marks the selected day, and only that one, as pressed', () => {
    const { container } = setup({ selectedDate: '2026-11-21' });
    expect(day(/November 21, 2026/)).toHaveAttribute('aria-pressed', 'true');
    expect(container.querySelectorAll('button[aria-pressed="true"]')).toHaveLength(1);
  });
});

describe('interaction', () => {
  it('clicking a day reports its ISO date, with or without entries', async () => {
    const { user, onSelectDate } = setup({}, { '2026-11-10': [makeEntry()] });
    await user.click(day(/November 10, 2026/));
    await user.click(day(/November 3, 2026/));
    expect(onSelectDate.mock.calls).toEqual([['2026-11-10'], ['2026-11-03']]);
  });

  it('the first and last day of a month use the right ISO date (no off-by-one)', async () => {
    const { user, onSelectDate } = setup({ year: 2026, month: 11 });
    await user.click(day(/December 1, 2026/));
    await user.click(day(/December 31, 2026/));
    expect(onSelectDate.mock.calls).toEqual([['2026-12-01'], ['2026-12-31']]);
  });

  it('the three navigation buttons call their own handlers', async () => {
    const { user, onPrevMonth, onNextMonth, onToday } = setup();
    await user.click(screen.getByRole('button', { name: 'Previous month' }));
    await user.click(screen.getByRole('button', { name: 'Next month' }));
    await user.click(screen.getByRole('button', { name: 'Today' }));
    expect([onPrevMonth, onNextMonth, onToday].map((f) => f.mock.calls.length)).toEqual([1, 1, 1]);
  });
});
