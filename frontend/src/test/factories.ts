import type { CulturalEntry } from '@/types/entry';

export function makeEntry(overrides: Partial<CulturalEntry> = {}): CulturalEntry {
  return {
    id: 'e1',
    title: 'Dune',
    category: 'books',
    date: '2026-11-08',
    rating: 4,
    creatorOrVenue: 'Frank Herbert',
    notes: 'Spice.',
    ...overrides,
  };
}
