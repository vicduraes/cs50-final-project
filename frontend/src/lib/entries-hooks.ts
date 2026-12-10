"use client";

/**
 * React Query hooks for the entries API. Query keys (see the README):
 *   ["entries", filters]  infinite feed     ["entry", id]  one entry
 *   ["calendar", month]   one month         ["stats", today]  profile stats
 * Every mutation invalidates all four, so every screen stays in sync.
 */
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import {
  createEntry,
  deleteEntry,
  getCalendar,
  getEntry,
  getStats,
  listEntries,
  updateEntry,
} from "@/lib/api";
import type { CulturalEntry, EntryFilters, EntryInput } from "@/types/entry";

export const queryKeys = {
  entries: (filters: EntryFilters) => ["entries", filters] as const,
  entry: (id: string) => ["entry", id] as const,
  calendar: (month: string) => ["calendar", month] as const,
  stats: (today: string) => ["stats", today] as const,
};

/** The API JWT that the NextAuth session carries (undefined while signed out/loading). */
export function useApiToken(): string | undefined {
  return useSession().data?.apiToken;
}

/**
 * Marks every cached query stale and refetches the ones on screen.
 * `skipEntryId`: after a delete, do not refetch that entry (the API would answer 404).
 */
function invalidateEverything(client: QueryClient, skipEntryId?: string) {
  return Promise.all([
    client.invalidateQueries({ queryKey: ["entries"] }),
    client.invalidateQueries({ queryKey: ["calendar"] }),
    client.invalidateQueries({ queryKey: ["stats"] }),
    client.invalidateQueries({
      queryKey: ["entry"],
      predicate: (query) => query.queryKey[1] !== skipEntryId,
    }),
  ]);
}

/** The feed: server-side filters + "load more" pagination. */
export function useEntriesFeed(filters: EntryFilters) {
  const token = useApiToken();
  return useInfiniteQuery({
    queryKey: queryKeys.entries(filters),
    queryFn: ({ pageParam }) => listEntries(token, filters, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page * last.limit < last.total ? last.page + 1 : undefined),
    // Keep showing the previous results while a new search/filter loads (no flicker)
    placeholderData: keepPreviousData,
    enabled: Boolean(token),
  });
}

export function useEntry(id: string) {
  const token = useApiToken();
  return useQuery({
    queryKey: queryKeys.entry(id),
    queryFn: () => getEntry(token, id),
    enabled: Boolean(token) && Boolean(id),
  });
}

/** `month` is "YYYY-MM". Pass "" until it is known (the query stays idle). */
export function useCalendar(month: string) {
  const token = useApiToken();
  return useQuery({
    queryKey: queryKeys.calendar(month),
    queryFn: () => getCalendar(token, month),
    enabled: Boolean(token) && month !== "",
  });
}

/** `today` is the user's local date. Pass "" until it is known (the query stays idle). */
export function useStats(today: string) {
  const token = useApiToken();
  return useQuery({
    queryKey: queryKeys.stats(today),
    queryFn: () => getStats(token, today),
    enabled: Boolean(token) && today !== "",
  });
}

export function useCreateEntry() {
  const token = useApiToken();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: EntryInput) => createEntry(token, input),
    onSuccess: () => invalidateEverything(client),
  });
}

export function useUpdateEntry(id: string) {
  const token = useApiToken();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: EntryInput): Promise<CulturalEntry> => updateEntry(token, id, input),
    onSuccess: () => invalidateEverything(client),
  });
}

export function useDeleteEntry(id: string) {
  const token = useApiToken();
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => deleteEntry(token, id),
    onSuccess: () => invalidateEverything(client, id),
  });
}
