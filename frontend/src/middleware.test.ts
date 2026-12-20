import { describe, expect, it, vi } from 'vitest';

// Only `config` matters here; the real middleware needs the Next runtime
vi.mock('next-auth/middleware', () => ({ default: () => undefined }));

import { config } from '@/middleware';

/** Next turns each matcher into an anchored regular expression. */
const guarded = (path: string) =>
  config.matcher.some((pattern: string) => new RegExp(`^${pattern}$`).test(path));

describe('route guard matcher', () => {
  it.each(['/', '/calendar', '/profile', '/entries/new', '/entries/7c9e6679-7425-40de'])(
    'protects the page %s',
    (path) => {
      expect(guarded(path)).toBe(true);
    }
  );

  it.each([
    '/login',
    '/api/auth/signin',
    '/api/auth/session',
    '/api/auth/callback/google',
    '/_next/static/chunks/main.js',
    '/_next/image',
    '/favicon.ico',
  ])('leaves %s open (login, NextAuth, static files)', (path) => {
    expect(guarded(path)).toBe(false);
  });

  it('has a single matcher, so a new open path is a deliberate change', () => {
    expect(config.matcher).toHaveLength(1);
  });
});
