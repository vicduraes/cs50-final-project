import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  API_URL,
  ApiError,
  buildQuery,
  createEntry,
  deleteEntry,
  describeError,
  entriesQuery,
  errorMessage,
  fromApi,
  fromApiCalendar,
  fromApiPage,
  fromApiStats,
  getCalendar,
  getEntry,
  getStats,
  listEntries,
  toApi,
  updateEntry,
  type ApiEntry,
  type ApiStats,
} from '@/lib/api';
import type { EntryInput } from '@/types/entry';

const TOKEN = 'jwt-from-the-session';

const apiEntry: ApiEntry = {
  id: 'e1',
  category: 'theaters',
  title: 'The Seagull',
  date: '2026-11-08',
  creator_or_venue: 'SESC Pinheiros',
  notes: 'Great cast',
  rating: 5,
  created_at: '2026-11-08T20:00:00',
};

const input: EntryInput = {
  category: 'theaters',
  title: 'The Seagull',
  date: '2026-11-08',
  creatorOrVenue: 'SESC Pinheiros',
  notes: 'Great cast',
  rating: 5,
};

// ── fetch mock helpers ──────────────────────────────────────────────
const fetchMock = vi.fn();
beforeEach(() => vi.stubGlobal('fetch', fetchMock));
afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
});

function respond(body: unknown, status = 200) {
  fetchMock.mockResolvedValueOnce(
    new Response(JSON.stringify(body), { status })
  );
}

function lastCall() {
  const [url, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit];
  return { url, init, headers: (init.headers ?? {}) as Record<string, string> };
}

// ── mappers ─────────────────────────────────────────────────────────
describe('fromApi', () => {
  it('converts snake_case to camelCase and drops created_at', () => {
    expect(fromApi(apiEntry)).toEqual({
      id: 'e1',
      category: 'theaters',
      title: 'The Seagull',
      date: '2026-11-08',
      creatorOrVenue: 'SESC Pinheiros',
      notes: 'Great cast',
      rating: 5,
    });
  });

  it('turns null creator_or_venue and notes into empty strings', () => {
    const entry = fromApi({ ...apiEntry, creator_or_venue: null, notes: null });
    expect(entry.creatorOrVenue).toBe('');
    expect(entry.notes).toBe('');
  });
});

describe('toApi', () => {
  it('converts camelCase to snake_case and sends no id', () => {
    expect(toApi(input)).toEqual({
      category: 'theaters',
      title: 'The Seagull',
      date: '2026-11-08',
      creator_or_venue: 'SESC Pinheiros',
      notes: 'Great cast',
      rating: 5,
    });
  });

  it('trims text and sends null for blank optional fields', () => {
    const body = toApi({
      ...input,
      title: '  Anora  ',
      creatorOrVenue: '   ',
      notes: '',
    });
    expect(body.title).toBe('Anora');
    expect(body.creator_or_venue).toBeNull();
    expect(body.notes).toBeNull();
  });

  it('round-trips with fromApi', () => {
    expect(toApi(fromApi(apiEntry))).toEqual({
      category: apiEntry.category,
      title: apiEntry.title,
      date: apiEntry.date,
      creator_or_venue: apiEntry.creator_or_venue,
      notes: apiEntry.notes,
      rating: apiEntry.rating,
    });
  });
});

describe('fromApiPage / fromApiCalendar / fromApiStats', () => {
  it('maps every entry of a page and keeps the paging fields', () => {
    const page = fromApiPage({
      items: [apiEntry],
      total: 41,
      page: 2,
      limit: 20,
    });
    expect(page).toEqual({
      items: [fromApi(apiEntry)],
      total: 41,
      page: 2,
      limit: 20,
    });
  });

  it('maps the entries of every day of the calendar', () => {
    const days = fromApiCalendar({
      '2026-11-08': [apiEntry],
      '2026-11-09': [],
    });
    expect(Object.keys(days)).toEqual(['2026-11-08', '2026-11-09']);
    expect(days['2026-11-08'][0].creatorOrVenue).toBe('SESC Pinheiros');
    expect(days['2026-11-09']).toEqual([]);
  });

  const apiStats: ApiStats = {
    total: 26,
    average_rating: 4.19,
    this_month: 7,
    streak: 6,
    by_category: {
      movies: 4,
      series: 4,
      books: 4,
      theaters: 4,
      exhibitions: 3,
      concerts: 3,
      games: 2,
      others: 2,
    },
    top_category: 'movies',
  };

  it('maps the stats to camelCase', () => {
    expect(fromApiStats(apiStats)).toEqual({
      total: 26,
      averageRating: 4.19,
      thisMonth: 7,
      streak: 6,
      byCategory: apiStats.by_category,
      topCategory: 'movies',
    });
  });

  it('keeps null average and top category for a user with no entries', () => {
    const stats = fromApiStats({
      ...apiStats,
      total: 0,
      average_rating: null,
      top_category: null,
    });
    expect(stats.averageRating).toBeNull();
    expect(stats.topCategory).toBeNull();
  });

  it('fills a missing category with 0 instead of undefined', () => {
    const partial = {
      ...apiStats,
      by_category: { movies: 1 },
    } as unknown as ApiStats;
    const { byCategory } = fromApiStats(partial);
    expect(byCategory.movies).toBe(1);
    expect(byCategory.games).toBe(0);
    expect(Object.keys(byCategory)).toHaveLength(8);
  });
});

// ── query strings ───────────────────────────────────────────────────
describe('buildQuery', () => {
  it('skips undefined and empty values', () => {
    expect(buildQuery({ a: 1, b: undefined, c: '', d: 'x' })).toBe('?a=1&d=x');
  });

  it('returns an empty string when nothing is left', () => {
    expect(buildQuery({})).toBe('');
    expect(buildQuery({ a: undefined })).toBe('');
  });

  it('encodes special characters', () => {
    const query = buildQuery({ q: 'rock & roll 100%' });
    expect(query).not.toContain(' ');
    expect(new URLSearchParams(query).get('q')).toBe('rock & roll 100%');
  });

  it('keeps zero (a valid value)', () => {
    expect(buildQuery({ page: 0 })).toBe('?page=0');
  });
});

describe('entriesQuery', () => {
  const params = (filters: Parameters<typeof entriesQuery>[0], page = 1) =>
    Object.fromEntries(new URLSearchParams(entriesQuery(filters, page)));

  it('always sends page and limit (20 by default)', () => {
    expect(params({})).toEqual({ page: '1', limit: '20' });
  });

  it("maps every filter to the API's parameter name", () => {
    expect(
      params(
        {
          category: 'books',
          q: 'dune',
          minRating: 4,
          sort: 'rating',
          dateFrom: '2026-11-01',
          dateTo: '2026-11-30',
        },
        3
      )
    ).toEqual({
      category: 'books',
      q: 'dune',
      min_rating: '4',
      sort: 'rating',
      date_from: '2026-11-01',
      date_to: '2026-11-30',
      page: '3',
      limit: '20',
    });
  });

  it('trims the search text and drops it when blank', () => {
    expect(params({ q: '  the bear  ' }).q).toBe('the bear');
    expect(params({ q: '   ' }).q).toBeUndefined();
  });

  it('does not send min_rating when it is 0 ("Any")', () => {
    expect(params({ minRating: 0 }).min_rating).toBeUndefined();
  });
});

// ── errors ──────────────────────────────────────────────────────────
describe('errorMessage / describeError', () => {
  it('reads a string detail', () => {
    expect(errorMessage({ detail: 'Entry not found' }, 'fallback')).toBe(
      'Entry not found'
    );
  });

  it('joins the messages of a validation (422) detail', () => {
    const body = {
      detail: [{ msg: "Input should be 'movies'" }, { msg: 'Field required' }],
    };
    expect(errorMessage(body, 'fallback')).toBe(
      "Input should be 'movies'; Field required"
    );
  });

  it('falls back for anything else', () => {
    for (const body of [
      null,
      undefined,
      {},
      { detail: 42 },
      { detail: [] },
      'text',
    ]) {
      expect(errorMessage(body, 'fallback')).toBe('fallback');
    }
  });

  it('describeError only exposes the network-error message', () => {
    expect(
      describeError(new ApiError(0, 'Could not reach the server'), 'Generic')
    ).toBe('Could not reach the server');
    expect(describeError(new ApiError(500, 'boom'), 'Generic')).toBe('Generic');
    expect(describeError(new Error('x'), 'Generic')).toBe('Generic');
  });
});

// ── requests ────────────────────────────────────────────────────────
describe('requests', () => {
  it('refuse to run without a token and never call the network', async () => {
    await expect(listEntries(undefined, {})).rejects.toMatchObject({
      status: 401,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('listEntries sends the bearer token and the filters, and maps the page', async () => {
    respond({ items: [apiEntry], total: 1, page: 1, limit: 20 });

    const page = await listEntries(
      TOKEN,
      { category: 'theaters', minRating: 4 },
      1
    );

    const { url, init, headers } = lastCall();
    expect(url.startsWith(`${API_URL}/entries?`)).toBe(true);
    expect(Object.fromEntries(new URL(url).searchParams)).toMatchObject({
      category: 'theaters',
      min_rating: '4',
      page: '1',
    });
    expect(init.method).toBe('GET');
    expect(headers.Authorization).toBe(`Bearer ${TOKEN}`);
    expect(headers['Content-Type']).toBeUndefined();
    expect(page.items[0].creatorOrVenue).toBe('SESC Pinheiros');
  });

  it('getEntry url-encodes the id', async () => {
    respond(apiEntry);
    await getEntry(TOKEN, 'a/b c');
    expect(lastCall().url).toBe(`${API_URL}/entries/a%2Fb%20c`);
  });

  it('createEntry POSTs the snake_case body as JSON and maps the response', async () => {
    respond(apiEntry, 201);

    const created = await createEntry(TOKEN, input);

    const { url, init, headers } = lastCall();
    expect(url).toBe(`${API_URL}/entries`);
    expect(init.method).toBe('POST');
    expect(headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(init.body as string)).toEqual(toApi(input));
    expect(created.id).toBe('e1');
  });

  it('updateEntry PUTs to the entry url', async () => {
    respond(apiEntry);
    await updateEntry(TOKEN, 'e1', input);
    expect(lastCall().url).toBe(`${API_URL}/entries/e1`);
    expect(lastCall().init.method).toBe('PUT');
  });

  it('deleteEntry handles the empty 204 response', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(deleteEntry(TOKEN, 'e1')).resolves.toBeUndefined();
    expect(lastCall().init.method).toBe('DELETE');
    expect(lastCall().headers['Content-Type']).toBeUndefined();
  });

  it('getCalendar sends the month', async () => {
    respond({ '2026-11-08': [apiEntry] });
    const days = await getCalendar(TOKEN, '2026-11');
    expect(lastCall().url).toBe(`${API_URL}/entries/calendar?month=2026-11`);
    expect(days['2026-11-08']).toHaveLength(1);
  });

  it("getStats sends the user's local date as `today`", async () => {
    respond({
      total: 0,
      average_rating: null,
      this_month: 0,
      streak: 0,
      by_category: {},
      top_category: null,
    });
    await getStats(TOKEN, '2026-11-22');
    expect(lastCall().url).toBe(`${API_URL}/stats?today=2026-11-22`);
  });

  it("turn a 404 into an ApiError carrying the API's message", async () => {
    respond({ detail: 'Entry not found' }, 404);
    const error = await getEntry(TOKEN, 'nope').catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 404, message: 'Entry not found' });
  });

  it('turn a 401 into an ApiError with status 401', async () => {
    respond({ detail: 'Missing or invalid token' }, 401);
    await expect(listEntries(TOKEN, {})).rejects.toMatchObject({ status: 401 });
  });

  it('turn a 422 validation error into a readable message', async () => {
    respond({ detail: [{ msg: "Input should be 'movies'" }] }, 422);
    await expect(createEntry(TOKEN, input)).rejects.toMatchObject({
      status: 422,
      message: "Input should be 'movies'",
    });
  });

  it('use a generic message when the error body is not JSON', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response('<html>Bad gateway</html>', { status: 502 })
    );
    await expect(listEntries(TOKEN, {})).rejects.toMatchObject({
      status: 502,
      message: 'Request failed (502)',
    });
  });

  it('turn a network failure into an ApiError with status 0', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const error = await listEntries(TOKEN, {}).catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(0);
    expect(describeError(error, 'Generic')).toMatch(
      /could not reach the server/i
    );
  });
});
