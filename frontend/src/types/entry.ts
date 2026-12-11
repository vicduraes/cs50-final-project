/**
 * Single source of truth for the categories. The ids are lowercase plurals and are the
 * exact strings the API stores and returns (see the "Contract" section of the README).
 * To add a category: add it here, to the API enum, and to CATEGORY_LABELS,
 * CATEGORY_FIELDS and CATEGORY_STYLE (TypeScript fails to compile until all are done).
 */
export const ENTRY_CATEGORIES = [
  "movies",
  "series",
  "books",
  "theaters",
  "exhibitions",
  "concerts",
  "games",
  "others",
] as const;

export type EntryCategory = (typeof ENTRY_CATEGORIES)[number];

export function isEntryCategory(value: string): value is EntryCategory {
  return (ENTRY_CATEGORIES as readonly string[]).includes(value);
}

export interface CulturalEntry {
  id: string;
  title: string;
  category: EntryCategory;
  date: string; // YYYY-MM-DD
  rating: number; // 1-5
  creatorOrVenue: string; // "" when empty (the API stores null)
  notes: string; // "" when empty (the API stores null)
}

export type EntryInput = Omit<CulturalEntry, "id">;

export type EntrySort = "recent" | "rating";

/** Filters of the feed. They are sent to the API as query params (server-side filtering). */
export interface EntryFilters {
  category?: EntryCategory;
  q?: string;
  minRating?: number;
  sort?: EntrySort;
  dateFrom?: string; // YYYY-MM-DD
  dateTo?: string; // YYYY-MM-DD
}

export interface EntriesPage {
  items: CulturalEntry[];
  total: number;
  page: number;
  limit: number;
}

export interface Stats {
  total: number;
  averageRating: number | null;
  thisMonth: number;
  streak: number;
  byCategory: Record<EntryCategory, number>;
  topCategory: EntryCategory | null;
}

export const CATEGORY_LABELS: Record<EntryCategory, string> = {
  movies: "Movies",
  series: "Series",
  books: "Books",
  theaters: "Theaters",
  exhibitions: "Exhibitions",
  concerts: "Concerts",
  games: "Games",
  others: "Others",
};

export interface CategoryFieldConfig {
  titleLabel: string;
  titlePlaceholder: string;
  creatorLabel: string;
  creatorPlaceholder: string;
  dateLabel: string;
  notesPlaceholder: string;
}

export const CATEGORY_FIELDS: Record<EntryCategory, CategoryFieldConfig> = {
  movies: {
    titleLabel: "Movie title",
    titlePlaceholder: "e.g., Murder on the Orient Express",
    creatorLabel: "Director",
    creatorPlaceholder: "e.g., Kenneth Branagh",
    dateLabel: "Watched on",
    notesPlaceholder: "What stayed with you? Performances, cinematography, ending...",
  },
  series: {
    titleLabel: "Series or episode",
    titlePlaceholder: "e.g., Succession, S4E3",
    creatorLabel: "Network or platform",
    creatorPlaceholder: "e.g., HBO, Netflix, TV Cultura",
    dateLabel: "Watched on",
    notesPlaceholder: "Plot twists, characters, whether you'd binge the next one...",
  },
  books: {
    titleLabel: "Book title",
    titlePlaceholder: "e.g., Americanah",
    creatorLabel: "Author",
    creatorPlaceholder: "e.g., Chimamanda Ngozi Adichie",
    dateLabel: "Finished on",
    notesPlaceholder: "Favorite passages, characters, what you'd tell a friend...",
  },
  theaters: {
    titleLabel: "Play title",
    titlePlaceholder: "e.g., Hamlet",
    creatorLabel: "Company or theater",
    creatorPlaceholder: "e.g., Teatro Municipal de São Paulo",
    dateLabel: "Attended on",
    notesPlaceholder: "Staging, cast, the moment that got you...",
  },
  exhibitions: {
    titleLabel: "Exhibition name",
    titlePlaceholder: "e.g., Independence or Death",
    creatorLabel: "Museum or venue",
    creatorPlaceholder: "e.g., MASP, São Paulo",
    dateLabel: "Visited on",
    notesPlaceholder: "Pieces that stood out, curation, the space...",
  },
  concerts: {
    titleLabel: "Concert or festival",
    titlePlaceholder: "e.g., Primavera Sound São Paulo",
    creatorLabel: "Artist or venue",
    creatorPlaceholder: "e.g., Autódromo de Interlagos",
    dateLabel: "Attended on",
    notesPlaceholder: "Setlist highlights, crowd energy, sound...",
  },
  games: {
    titleLabel: "Game title",
    titlePlaceholder: "e.g., Hades",
    creatorLabel: "Studio or platform",
    creatorPlaceholder: "e.g., Supergiant Games, Nintendo Switch",
    dateLabel: "Played on",
    notesPlaceholder: "Gameplay, story, what kept you playing...",
  },
  others: {
    titleLabel: "Title",
    titlePlaceholder: "e.g., Cisne Negro dance performance",
    creatorLabel: "Creator or venue",
    creatorPlaceholder: "e.g., Teatro Alfa",
    dateLabel: "Experienced on",
    notesPlaceholder: "What was it, and what did it leave you with?",
  },
};

export const MAX_TITLE_LENGTH = 255;
export const MAX_NOTES_LENGTH = 2000;
