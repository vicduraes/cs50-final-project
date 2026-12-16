// @vitest-environment jsdom
import '@/test/setup-dom';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  useSession: vi.fn(),
  api: {
    listEntries: vi.fn(),
    getEntry: vi.fn(),
    createEntry: vi.fn(),
    updateEntry: vi.fn(),
    deleteEntry: vi.fn(),
    getCalendar: vi.fn(),
    getStats: vi.fn(),
  },
}));
vi.mock('next-auth/react', () => ({ useSession: mocks.useSession }));
vi.mock('@/lib/api', () => mocks.api);

import {
  queryKeys,
  useApiToken,
  useCalendar,
  useCreateEntry,
  useDeleteEntry,
  useEntriesFeed,
  useEntry,
  useStats,
  useUpdateEntry,
} from '@/lib/entries-hooks';
import { makeEntry } from '@/test/factories';
import type { EntryInput } from '@/types/entry';

const input: EntryInput = {
  category: 'books',
  title: 'Dune',
  date: '2026-11-08',
  creatorOrVenue: '',
  notes: '',
  rating: 4,
};

function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.useSession.mockReturnValue({ data: { apiToken: 'tok' } });
});

describe('queryKeys', () => {
  it('have the shape the README documents', () => {
    const filters = { category: 'books' as const };
    expect(queryKeys.entries(filters)).toEqual(['entries', filters]);
    expect(queryKeys.entry('e1')).toEqual(['entry', 'e1']);
    expect(queryKeys.calendar('2026-11')).toEqual(['calendar', '2026-11']);
    expect(queryKeys.stats('2026-11-22')).toEqual(['stats', '2026-11-22']);
  });
});

describe('useApiToken', () => {
  it('is the token of the session', () => {
    const { wrapper } = setup();
    expect(renderHook(() => useApiToken(), { wrapper }).result.current).toBe('tok');
  });

  it('is undefined while signed out or loading', () => {
    mocks.useSession.mockReturnValue({ data: null });
    const { wrapper } = setup();
    expect(renderHook(() => useApiToken(), { wrapper }).result.current).toBeUndefined();
  });
});

describe('queries wait for what they need', () => {
  it('never call the API without a token', () => {
    mocks.useSession.mockReturnValue({ data: null });
    const { wrapper } = setup();

    renderHook(
      () => ({
        feed: useEntriesFeed({}),
        entry: useEntry('e1'),
        calendar: useCalendar('2026-11'),
        stats: useStats('2026-11-22'),
      }),
      { wrapper }
    );

    for (const fn of Object.values(mocks.api)) expect(fn).not.toHaveBeenCalled();
  });

  it('stay idle until their argument is known (empty id, month or date)', () => {
    const { wrapper } = setup();
    renderHook(() => [useEntry(''), useCalendar(''), useStats('')], { wrapper });
    expect(mocks.api.getEntry).not.toHaveBeenCalled();
    expect(mocks.api.getCalendar).not.toHaveBeenCalled();
    expect(mocks.api.getStats).not.toHaveBeenCalled();
  });

  it('fetch with the token and the argument once they are known', async () => {
    mocks.api.getEntry.mockResolvedValue(makeEntry());
    mocks.api.getCalendar.mockResolvedValue({});
    mocks.api.getStats.mockResolvedValue({ total: 0 });
    const { wrapper } = setup();

    const { result } = renderHook(
      () => ({ entry: useEntry('e1'), calendar: useCalendar('2026-11'), stats: useStats('2026-11-22') }),
      { wrapper }
    );

    await waitFor(() => expect(result.current.entry.isSuccess).toBe(true));
    await waitFor(() => expect(result.current.calendar.isSuccess).toBe(true));
    await waitFor(() => expect(result.current.stats.isSuccess).toBe(true));
    expect(mocks.api.getEntry).toHaveBeenCalledWith('tok', 'e1');
    expect(mocks.api.getCalendar).toHaveBeenCalledWith('tok', '2026-11');
    expect(mocks.api.getStats).toHaveBeenCalledWith('tok', '2026-11-22');
  });
});

describe('useEntriesFeed (infinite "load more")', () => {
  const page = (n: number, total: number) => ({
    items: [makeEntry({ id: `p${n}` })],
    total,
    page: n,
    limit: 20,
  });

  it('asks for page 1 with the filters, and says there is more while entries remain', async () => {
    mocks.api.listEntries.mockResolvedValueOnce(page(1, 45));
    const filters = { category: 'books' as const, sort: 'rating' as const };
    const { wrapper } = setup();

    const { result } = renderHook(() => useEntriesFeed(filters), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mocks.api.listEntries).toHaveBeenCalledWith('tok', filters, 1);
    expect(result.current.hasNextPage).toBe(true);
  });

  it('loads page after page and stops at the last one (20 + 20 + 5)', async () => {
    mocks.api.listEntries
      .mockResolvedValueOnce(page(1, 45))
      .mockResolvedValueOnce(page(2, 45))
      .mockResolvedValueOnce(page(3, 45));
    const { wrapper } = setup();
    const { result } = renderHook(() => useEntriesFeed({}), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    await act(async () => void (await result.current.fetchNextPage()));
    expect(mocks.api.listEntries).toHaveBeenLastCalledWith('tok', {}, 2);
    expect(result.current.hasNextPage).toBe(true);

    await act(async () => void (await result.current.fetchNextPage()));
    expect(mocks.api.listEntries).toHaveBeenLastCalledWith('tok', {}, 3);
    await waitFor(() => {
      expect(result.current.hasNextPage).toBe(false);
      expect(result.current.data?.pages).toHaveLength(3);
    });
  });

  it('has no next page when everything fits in the first one', async () => {
    mocks.api.listEntries.mockResolvedValueOnce(page(1, 20)); // exactly one full page
    const { wrapper } = setup();
    const { result } = renderHook(() => useEntriesFeed({}), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.hasNextPage).toBe(false);
  });

  it('has no next page for an empty feed', async () => {
    mocks.api.listEntries.mockResolvedValueOnce({ items: [], total: 0, page: 1, limit: 20 });
    const { wrapper } = setup();
    const { result } = renderHook(() => useEntriesFeed({}), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.hasNextPage).toBe(false);
  });
});

describe('mutations', () => {
  const invalidatedKeys = (spy: ReturnType<typeof vi.spyOn>) =>
    spy.mock.calls.map((call) => (call[0] as { queryKey: unknown[] }).queryKey[0]).sort();

  it('create sends the entry with the token, then refreshes every screen', async () => {
    mocks.api.createEntry.mockResolvedValue(makeEntry());
    const { client, wrapper } = setup();
    const spy = vi.spyOn(client, 'invalidateQueries');
    const { result } = renderHook(() => useCreateEntry(), { wrapper });

    await act(async () => void (await result.current.mutateAsync(input)));

    expect(mocks.api.createEntry).toHaveBeenCalledWith('tok', input);
    expect(invalidatedKeys(spy)).toEqual(['calendar', 'entries', 'entry', 'stats']);
  });

  it('update targets the entry id', async () => {
    mocks.api.updateEntry.mockResolvedValue(makeEntry());
    const { wrapper } = setup();
    const { result } = renderHook(() => useUpdateEntry('e1'), { wrapper });

    await act(async () => void (await result.current.mutateAsync(input)));

    expect(mocks.api.updateEntry).toHaveBeenCalledWith('tok', 'e1', input);
  });

  it('delete targets the entry id', async () => {
    mocks.api.deleteEntry.mockResolvedValue(undefined);
    const { wrapper } = setup();
    const { result } = renderHook(() => useDeleteEntry('e1'), { wrapper });

    await act(async () => void (await result.current.mutateAsync()));

    expect(mocks.api.deleteEntry).toHaveBeenCalledWith('tok', 'e1');
  });

  it('a failed mutation refreshes nothing and reports the error', async () => {
    mocks.api.createEntry.mockRejectedValue(new Error('boom'));
    const { client, wrapper } = setup();
    const spy = vi.spyOn(client, 'invalidateQueries');
    const { result } = renderHook(() => useCreateEntry(), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync(input)).rejects.toThrow('boom');
    });

    expect(spy).not.toHaveBeenCalled();
  });

  it('really marks the cached data of every screen as stale', async () => {
    mocks.api.createEntry.mockResolvedValue(makeEntry());
    const { client, wrapper } = setup();
    client.setQueryData(['entries', {}], { pages: [], pageParams: [] });
    client.setQueryData(['calendar', '2026-11'], {});
    client.setQueryData(['calendar', '2026-10'], {});
    client.setQueryData(['stats', '2026-11-22'], {});
    client.setQueryData(['entry', 'e1'], makeEntry());
    const { result } = renderHook(() => useCreateEntry(), { wrapper });

    await act(async () => void (await result.current.mutateAsync(input)));

    for (const key of [['entries', {}], ['calendar', '2026-11'], ['calendar', '2026-10'], ['stats', '2026-11-22'], ['entry', 'e1']]) {
      expect(client.getQueryState(key)?.isInvalidated, JSON.stringify(key)).toBe(true);
    }
  });

  it('after a delete, the deleted entry is not refetched (the API would answer 404), the others are', async () => {
    mocks.api.deleteEntry.mockResolvedValue(undefined);
    const { client, wrapper } = setup();
    client.setQueryData(['entry', 'e1'], makeEntry({ id: 'e1' }));
    client.setQueryData(['entry', 'e2'], makeEntry({ id: 'e2' }));
    client.setQueryData(['stats', '2026-11-22'], {});
    const { result } = renderHook(() => useDeleteEntry('e1'), { wrapper });

    await act(async () => void (await result.current.mutateAsync()));

    expect(client.getQueryState(['entry', 'e1'])?.isInvalidated).toBe(false);
    expect(client.getQueryState(['entry', 'e2'])?.isInvalidated).toBe(true);
    expect(client.getQueryState(['stats', '2026-11-22'])?.isInvalidated).toBe(true);
  });
});
