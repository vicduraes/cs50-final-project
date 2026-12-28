import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cn,
  containsAsciiArt,
  dateToISO,
  formatEntryDate,
  formatLongDate,
  formatMonthTitle,
  isValidISODate,
  parseISODate,
  toISODateParts,
  toMonthParam,
  todayISO,
} from '@/lib/utils';

afterEach(() => vi.useRealTimers());

describe('date helpers (tests run in America/Sao_Paulo, UTC-3)', () => {
  it('dateToISO uses the local date, zero-padded', () => {
    expect(dateToISO(new Date(2026, 10, 5))).toBe('2026-11-05');
    expect(dateToISO(new Date(2026, 0, 1))).toBe('2026-01-01');
  });

  it('todayISO is the LOCAL date even late in the evening, when UTC is already tomorrow', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 22, 23, 30)); // 23:30 local
    // premise of this test: in UTC it is already the 23rd
    expect(new Date().toISOString().startsWith('2026-11-23')).toBe(true);
    expect(todayISO()).toBe('2026-11-22');
  });

  it('parseISODate gives local midnight of that day (no off-by-one)', () => {
    const d = parseISODate('2026-11-11');
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([
      2026, 10, 11, 0,
    ]);
  });

  it('formatEntryDate keeps the same day', () => {
    expect(formatEntryDate('2026-11-11')).toBe('Nov 11, 2026');
    expect(formatEntryDate('2026-01-05')).toBe('Jan 05, 2026');
  });

  it('formatLongDate and formatMonthTitle', () => {
    expect(formatLongDate('2026-11-21')).toBe('Saturday, November 21, 2026');
    expect(formatMonthTitle(2026, 10)).toBe('November 2026');
  });

  it('toISODateParts rolls over months and years', () => {
    expect(toISODateParts(2026, 10, 21)).toBe('2026-11-21');
    expect(toISODateParts(2026, 11, 31)).toBe('2026-12-31');
    expect(toISODateParts(2026, 12, 1)).toBe('2027-01-01');
  });

  it('toMonthParam builds the `month` query param (monthIndex is 0-11)', () => {
    expect(toMonthParam(2026, 0)).toBe('2026-01');
    expect(toMonthParam(2026, 10)).toBe('2026-11');
    expect(toMonthParam(2026, 11)).toBe('2026-12');
  });

  it('dateToISO and parseISODate are inverses', () => {
    for (const iso of [
      '2026-01-01',
      '2026-02-28',
      '2028-02-29',
      '2026-12-31',
    ]) {
      expect(dateToISO(parseISODate(iso))).toBe(iso);
    }
  });
});

describe('cn', () => {
  it('merges class names and lets the last Tailwind utility win', () => {
    expect(cn('px-2 py-1', 'px-4')).toBe('py-1 px-4');
    expect(cn('a', false && 'b', undefined, 'c')).toBe('a c');
  });
});

describe('isValidISODate', () => {
  it.each(['2026-11-22', '2028-02-29', '2026-01-01', '2026-12-31', '2026-02-28'])(
    'accepts the real date %s',
    (text) => {
      expect(isValidISODate(text)).toBe(true);
    }
  );

  it.each([
    '2026-13-45', // right shape, no such month
    '2026-02-30',
    '2026-02-29', // 2026 is not a leap year
    '2100-02-29', // 2100 is not a leap year either
    '2026-00-10',
    '2026-11-00',
    '2026-11-31', // November has 30 days
    '20266-11-08', // 5-digit year: the part this fix targets
    '2026-1-3', // wrong shape
    '20261103',
    '11/03/2026',
    '2026-11-03T10:00',
    ' 2026-11-03',
    '',
    'garbage',
  ])('rejects %s', (text) => {
    expect(isValidISODate(text)).toBe(false);
  });
});

describe('containsAsciiArt', () => {
  it.each([
    'Great cast, loved the staging.',
    'Line 1\nLine 2\nLine 3',
    '---', // a single separator line is fine
    '():\n():\nFoo', // only 2 symbol-only lines before real text: not flagged
    'Vi um filme ótimo 🎬\ncom direção incrível.', // an emoji alongside real text: fine
    '', // empty notes
    '  \n  \n  ', // blank lines are not "art" (too short once trimmed)
  ])('does not flag %s', (text) => {
    expect(containsAsciiArt(text)).toBe(false);
  });

  it.each([
    '---\n---\n---', // 3 consecutive separator lines
    '┌─────┐\n│ ♪♫♪ │\n└─────┘', // box-drawing picture, no letters or digits
    '(╯°□°)╯︵ ┻━┻\n~~~~~~~~~~~~\n============',
    '😀😀😀\n😀😀😀\n😀😀😀', // emoji-only lines count as "no letters" too
    '():\n():\n():\nFoo', // 3 consecutive symbol-only lines, then text
  ])('flags %s as ASCII art (3+ consecutive symbol-only lines)', (text) => {
    expect(containsAsciiArt(text)).toBe(true);
  });

  it('does not flag art that happens to use a letter as part of the drawing (documented limit)', () => {
    // simple rule, simple limit: "o.o" reads as a letter, so this 3-line cat breaks the streak
    expect(containsAsciiArt('/\\_/\\\n( o.o )\n > ^ <')).toBe(false);
  });
});
