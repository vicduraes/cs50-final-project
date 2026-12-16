import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The Google provider reads credentials from the environment: replace it with a stub
vi.mock('next-auth/providers/google', () => ({
  default: (options: unknown) => ({ id: 'google', options }),
}));
// `API_URL` is read when the module loads: make sure the developer's own .env does not leak in
vi.hoisted(() => {
  delete process.env.API_URL;
  delete process.env.NEXT_PUBLIC_API_URL;
});

import { authOptions } from '@/lib/auth';

const NOW = new Date(2026, 10, 22, 12, 0, 0).getTime();
const SEVEN_DAYS = 60 * 60 * 24 * 7;

const fetchMock = vi.fn();
beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});
afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

// next-auth calls the callbacks with more arguments than these tests need
type Token = Record<string, unknown>;
const jwt = (token: Token, account?: Record<string, unknown> | null) =>
  (authOptions.callbacks!.jwt as (args: unknown) => Promise<Token>)({ token, account });
const session = (sessionValue: Record<string, unknown>, token: Token) =>
  (authOptions.callbacks!.session as (args: unknown) => Promise<Record<string, unknown>>)({
    session: sessionValue,
    token,
  });

function apiAnswers(body: unknown, status = 200) {
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));
}

const API_LOGIN = {
  access_token: 'api-jwt',
  token_type: 'bearer',
  expires_in: SEVEN_DAYS,
  user: { id: 'u1', email: 'ada@example.com', name: 'Ada' },
};

describe('configuration', () => {
  it('uses Google, a JWT session as long as the API token, and our own login page', () => {
    expect(authOptions.providers).toHaveLength(1);
    expect((authOptions.providers[0] as { id: string }).id).toBe('google');
    expect(authOptions.session).toEqual({ strategy: 'jwt', maxAge: SEVEN_DAYS });
    expect(authOptions.pages).toEqual({ signIn: '/login' });
  });
});

describe('jwt callback at sign-in (the Google token is exchanged for an API token)', () => {
  it('posts the Google id_token to /auth/callback', async () => {
    apiAnswers(API_LOGIN);

    await jwt({}, { id_token: 'google-id-token' });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://localhost:8000/auth/callback');
    expect(init.method).toBe('POST');
    expect(init.cache).toBe('no-store');
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/json');
    expect(JSON.parse(init.body as string)).toEqual({ id_token: 'google-id-token' });
  });

  it('stores the API token, the user id and when the token expires', async () => {
    apiAnswers(API_LOGIN);

    const token = await jwt({ name: 'Ada' }, { id_token: 'x' });

    expect(token.apiToken).toBe('api-jwt');
    expect(token.userId).toBe('u1');
    expect(token.apiTokenExpiresAt).toBe(NOW + SEVEN_DAYS * 1000);
    expect(token.error).toBeUndefined();
    expect(token.name).toBe('Ada'); // what NextAuth already had is kept
  });

  it('clears an error left by an earlier failed attempt', async () => {
    apiAnswers(API_LOGIN);
    const token = await jwt({ error: 'ApiAuthFailed' }, { id_token: 'x' });
    expect(token.error).toBeUndefined();
  });

  it('flags ApiAuthFailed when the API answers with an error status', async () => {
    apiAnswers({ detail: 'Invalid Google token' }, 401);
    const token = await jwt({}, { id_token: 'x' });
    expect(token.error).toBe('ApiAuthFailed');
    expect(token.apiToken).toBeUndefined();
  });

  it('flags ApiAuthFailed when the API cannot be reached', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));
    const token = await jwt({}, { id_token: 'x' });
    expect(token.error).toBe('ApiAuthFailed');
    expect(token.apiToken).toBeUndefined();
  });

  it('flags ApiAuthFailed when the API answers 200 with something that is not a login', async () => {
    apiAnswers({ unexpected: true });
    const token = await jwt({}, { id_token: 'x' });
    expect(token.error).toBe('ApiAuthFailed');
  });
});

describe('jwt callback on later requests (no `account`)', () => {
  it('does not call the API again and keeps the token as it was', async () => {
    const existing = { apiToken: 'api-jwt', apiTokenExpiresAt: NOW + 60_000, userId: 'u1' };
    const token = await jwt({ ...existing }, undefined);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(token).toEqual(existing);
  });

  it('does not call the API when the account has no id_token', async () => {
    await jwt({}, { access_token: 'not-an-id-token' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('marks the session TokenExpired once the API token has expired', async () => {
    const token = await jwt({ apiToken: 'old', apiTokenExpiresAt: NOW - 1 });
    expect(token.error).toBe('TokenExpired');
  });

  it('keeps a token that is still valid, down to the last millisecond', async () => {
    const token = await jwt({ apiToken: 'ok', apiTokenExpiresAt: NOW });
    expect(token.error).toBeUndefined();
  });

  it('does not invent an expiry error for a token without expiry data', async () => {
    expect((await jwt({})).error).toBeUndefined();
  });
});

describe('session callback', () => {
  it('exposes the API token, the error and the user id to the app', async () => {
    const result = await session(
      { user: { name: 'Ada', email: 'ada@example.com' } },
      { apiToken: 'api-jwt', error: 'TokenExpired', userId: 'u1' }
    );
    expect(result).toEqual({
      user: { name: 'Ada', email: 'ada@example.com', id: 'u1' },
      apiToken: 'api-jwt',
      error: 'TokenExpired',
    });
  });

  it('works for a session without a user', async () => {
    const result = await session({}, { apiToken: 'api-jwt' });
    expect(result.apiToken).toBe('api-jwt');
    expect(result.user).toBeUndefined();
  });

  it('never leaks the expiry timestamp or other token internals', async () => {
    const result = await session({ user: {} }, { apiToken: 't', apiTokenExpiresAt: 123, secret: 'x' });
    expect(JSON.stringify(result)).not.toContain('123');
    expect(JSON.stringify(result)).not.toContain('secret');
  });
});
