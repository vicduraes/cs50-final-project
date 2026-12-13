import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cn,
  dateToISO,
  formatEntryDate,
  formatLongDate,
  formatMonthTitle,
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
