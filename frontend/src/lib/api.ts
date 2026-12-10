/**
 * Typed client for the CultureTrack API. This is the only file that talks to the backend.
 *
 * The API speaks snake_case (`creator_or_venue`); the app speaks camelCase
 * (`creatorOrVenue`). The mappers at the top are the only place that converts between
 * the two, so a contract change is a change in one file.
 */
import {
  ENTRY_CATEGORIES,
  type CulturalEntry,
  type EntriesPage,
  type EntryCategory,
  type EntryFilters,
  type EntryInput,
  type Stats,
} from "@/types/entry";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

/** Entries per page in the feed. The API accepts up to 100. */
export const PAGE_SIZE = 20;

// ── Wire types: exactly what the API sends and accepts ───────────────
export interface ApiEntry {
  id: string;
  category: EntryCategory;
  title: string;
  date: string;
  creator_or_venue: string | null;
  notes: string | null;
  rating: number;
  created_at: string;
}

export interface ApiEntryInput {
  category: EntryCategory;
  title: string;
  date: string;
  creator_or_venue: string | null;
  notes: string | null;
  rating: number;
}

export interface ApiEntryPage {
  items: ApiEntry[];
  total: number;
  page: number;
  limit: number;
}

export interface ApiStats {
  total: number;
  average_rating: number | null;
  this_month: number;
  streak: number;
  by_category: Record<EntryCategory, number>;
  top_category: EntryCategory | null;
}

// ── Mappers ──────────────────────────────────────────────────────────
export function fromApi(entry: ApiEntry): CulturalEntry {
  return {
    id: entry.id,
    title: entry.title,
    category: entry.category,
    date: entry.date,
    rating: entry.rating,
    creatorOrVenue: entry.creator_or_venue ?? "",
    notes: entry.notes ?? "",
  };
}

export function toApi(input: EntryInput): ApiEntryInput {
  return {
    category: input.category,
    title: input.title.trim(),
    date: input.date,
    creator_or_venue: input.creatorOrVenue.trim() || null,
    notes: input.notes.trim() || null,
    rating: input.rating,
  };
}

export function fromApiPage(page: ApiEntryPage): EntriesPage {
  return {
    items: page.items.map(fromApi),
    total: page.total,
    page: page.page,
    limit: page.limit,
  };
}

export function fromApiStats(stats: ApiStats): Stats {
  // The API always sends every category, but be defensive: a missing key becomes 0.
  const byCategory = Object.fromEntries(
    ENTRY_CATEGORIES.map((c) => [c, stats.by_category[c] ?? 0])
  ) as Record<EntryCategory, number>;

  return {
    total: stats.total,
    averageRating: stats.average_rating,
    thisMonth: stats.this_month,
    streak: stats.streak,
    byCategory,
    topCategory: stats.top_category,
  };
}

export function fromApiCalendar(
  days: Record<string, ApiEntry[]>
): Record<string, CulturalEntry[]> {
  return Object.fromEntries(Object.entries(days).map(([iso, list]) => [iso, list.map(fromApi)]));
}

// ── Errors ───────────────────────────────────────────────────────────
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** FastAPI errors are `{ detail: "text" }` or, for validation, `{ detail: [{ msg, loc }] }`. */
export function errorMessage(body: unknown, fallback: string): string {
  const detail = (body as { detail?: unknown } | null)?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    const messages = detail
      .map((d) => (d as { msg?: unknown })?.msg)
      .filter((m): m is string => typeof m === "string");
    if (messages.length > 0) return messages.join("; ");
  }
  return fallback;
}

/** Text to show the user. Only "could not reach the server" is specific; the rest is generic. */
export function describeError(error: unknown, fallback: string): string {
  return error instanceof ApiError && error.status === 0 ? error.message : fallback;
}

// ── Request helpers ──────────────────────────────────────────────────
type QueryValue = string | number | undefined;

/** Builds "?a=1&b=2", skipping undefined and empty values. Returns "" if nothing is left. */
export function buildQuery(params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") continue;
    search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

export function entriesQuery(filters: EntryFilters, page: number, limit = PAGE_SIZE): string {
  return buildQuery({
    category: filters.category,
    q: filters.q?.trim(),
    min_rating: filters.minRating && filters.minRating > 0 ? filters.minRating : undefined,
    sort: filters.sort,
    date_from: filters.dateFrom,
    date_to: filters.dateTo,
    page,
    limit,
  });
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
}

async function request<T>(
  path: string,
  token: string | undefined,
  { method = "GET", body }: RequestOptions = {}
): Promise<T> {
  if (!token) throw new ApiError(401, "You are not signed in");

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, "Could not reach the server. Check your connection and try again.");
  }

  if (response.status === 204) return undefined as T;

  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(response.status, errorMessage(data, `Request failed (${response.status})`));
  }
  return data as T;
}

// ── Endpoints ────────────────────────────────────────────────────────
export async function listEntries(
  token: string | undefined,
  filters: EntryFilters,
  page = 1
): Promise<EntriesPage> {
  const data = await request<ApiEntryPage>(`/entries${entriesQuery(filters, page)}`, token);
  return fromApiPage(data);
}

export async function getEntry(token: string | undefined, id: string): Promise<CulturalEntry> {
  return fromApi(await request<ApiEntry>(`/entries/${encodeURIComponent(id)}`, token));
}

export async function createEntry(
  token: string | undefined,
  input: EntryInput
): Promise<CulturalEntry> {
  const data = await request<ApiEntry>("/entries", token, { method: "POST", body: toApi(input) });
  return fromApi(data);
}

export async function updateEntry(
  token: string | undefined,
  id: string,
  input: EntryInput
): Promise<CulturalEntry> {
  const data = await request<ApiEntry>(`/entries/${encodeURIComponent(id)}`, token, {
    method: "PUT",
    body: toApi(input),
  });
  return fromApi(data);
}

export async function deleteEntry(token: string | undefined, id: string): Promise<void> {
  await request<void>(`/entries/${encodeURIComponent(id)}`, token, { method: "DELETE" });
}

/** `month` is "YYYY-MM". Returns the entries of that month keyed by "YYYY-MM-DD". */
export async function getCalendar(
  token: string | undefined,
  month: string
): Promise<Record<string, CulturalEntry[]>> {
  const data = await request<Record<string, ApiEntry[]>>(
    `/entries/calendar${buildQuery({ month })}`,
    token
  );
  return fromApiCalendar(data);
}

/** `today` is the user's LOCAL date (YYYY-MM-DD): the server runs in UTC. */
export async function getStats(token: string | undefined, today: string): Promise<Stats> {
  return fromApiStats(await request<ApiStats>(`/stats${buildQuery({ today })}`, token));
}
