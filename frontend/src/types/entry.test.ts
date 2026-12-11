import { describe, expect, it } from 'vitest';
import { CATEGORY_STYLE } from '@/lib/category-style';
import {
  CATEGORY_FIELDS,
  CATEGORY_LABELS,
  ENTRY_CATEGORIES,
  isEntryCategory,
} from '@/types/entry';

/** The ids of the API contract (see the README), in the order the API lists them. */
const CONTRACT_IDS = [
  'movies',
  'series',
  'books',
  'theaters',
  'exhibitions',
  'concerts',
  'games',
  'others',
];

describe('categories', () => {
  it('match the API contract ids, in order', () => {
    expect([...ENTRY_CATEGORIES]).toEqual(CONTRACT_IDS);
  });

  it('are lowercase words and unique', () => {
    for (const id of ENTRY_CATEGORIES) expect(id).toMatch(/^[a-z]+$/);
    expect(new Set(ENTRY_CATEGORIES).size).toBe(ENTRY_CATEGORIES.length);
  });

  it('have no extra or missing keys in any of the configuration maps', () => {
    const ids = [...ENTRY_CATEGORIES].sort();
    expect(Object.keys(CATEGORY_LABELS).sort()).toEqual(ids);
    expect(Object.keys(CATEGORY_FIELDS).sort()).toEqual(ids);
    expect(Object.keys(CATEGORY_STYLE).sort()).toEqual(ids);
  });

  describe.each(ENTRY_CATEGORIES)('%s', (id) => {
    it('has a label, form fields and a style, all filled in', () => {
      expect(CATEGORY_LABELS[id].trim()).not.toBe('');
      for (const [key, value] of Object.entries(CATEGORY_FIELDS[id])) {
        expect(value.trim(), `CATEGORY_FIELDS.${id}.${key}`).not.toBe('');
      }
      const style = CATEGORY_STYLE[id];
      expect(style.icon).not.toBe('');
      expect(style.cell).toMatch(/\bbg-/);
      expect(style.bar).toMatch(/\bbg-/);
      expect(style.badge).toMatch(/\bbg-/);
    });
  });

  it('use a different icon and a different label for each category', () => {
    expect(new Set(Object.values(CATEGORY_STYLE).map((s) => s.icon)).size).toBe(
      8
    );
    expect(new Set(Object.values(CATEGORY_LABELS)).size).toBe(8);
  });

  it('isEntryCategory accepts the ids and rejects the old names', () => {
    for (const id of CONTRACT_IDS) expect(isEntryCategory(id)).toBe(true);
    for (const old of [
      'movie',
      'tv',
      'book',
      'theater',
      'cinema',
      'dance',
      '',
      'Movies',
    ]) {
      expect(isEntryCategory(old)).toBe(false);
    }
  });
});
