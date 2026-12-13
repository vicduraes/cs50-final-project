/**
 * Keeps the frontend and the backend in agreement by reading the backend source
 * (this repo is a monorepo). It is skipped when the backend folder is not available.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ENTRY_CATEGORIES,
  MAX_NOTES_LENGTH,
  MAX_TITLE_LENGTH,
} from '@/types/entry';

const BACKEND = path.resolve(__dirname, '../../../backend/app');
const MODELS = path.join(BACKEND, 'models.py');
const SCHEMAS = path.join(BACKEND, 'schemas.py');

describe.skipIf(!existsSync(MODELS))('frontend and backend agree', () => {
  it('on the category ids (backend CultureCategory enum)', () => {
    const source = readFileSync(MODELS, 'utf8');
    const enumBlock =
      source.split('class CultureCategory')[1]?.split(/\nclass /)[0] ?? '';
    const backendIds = Array.from(
      enumBlock.matchAll(/^\s+\w+ = "(\w+)"$/gm),
      (m) => m[1]
    );

    expect(backendIds.length).toBeGreaterThan(0);
    expect([...ENTRY_CATEGORIES]).toEqual(backendIds);
  });

  it('on the title and notes length limits', () => {
    const source = readFileSync(SCHEMAS, 'utf8');
    const limit = (name: string) =>
      Number(source.match(new RegExp(`${name} = (\\d+)`))?.[1]);

    expect(MAX_TITLE_LENGTH).toBe(limit('MAX_TITLE_LENGTH'));
    expect(MAX_NOTES_LENGTH).toBe(limit('MAX_NOTES_LENGTH'));
  });
});
