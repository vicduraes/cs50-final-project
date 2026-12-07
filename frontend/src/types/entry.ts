export type EntryCategory = "movie" | "tv" | "book" | "theater" | "exhibition" | "concert";

export interface CulturalEntry {
  id: string;
  title: string;
  category: EntryCategory;
  date: string; // YYYY-MM-DD
  rating: number; // 1-5
  creatorOrVenue: string;
  notes: string;
}

export type EntryInput = Omit<CulturalEntry, "id">;

export const CATEGORY_LABELS: Record<EntryCategory, string> = {
  movie: "Movie",
  tv: "TV",
  book: "Book",
  theater: "Theater",
  exhibition: "Exhibition",
  concert: "Concert",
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
  movie: {
    titleLabel: "Movie title",
    titlePlaceholder: "e.g., Murder on the Orient Express",
    creatorLabel: "Director",
    creatorPlaceholder: "e.g., Kenneth Branagh",
    dateLabel: "Watched on",
    notesPlaceholder: "What stayed with you? Performances, cinematography, ending...",
  },
  tv: {
    titleLabel: "Show or episode",
    titlePlaceholder: "e.g., Succession, S4E3",
    creatorLabel: "Network or platform",
    creatorPlaceholder: "e.g., HBO, Netflix, TV Cultura",
    dateLabel: "Watched on",
    notesPlaceholder: "Plot twists, characters, whether you'd binge the next one...",
  },
  book: {
    titleLabel: "Book title",
    titlePlaceholder: "e.g., Americanah",
    creatorLabel: "Author",
    creatorPlaceholder: "e.g., Chimamanda Ngozi Adichie",
    dateLabel: "Finished on",
    notesPlaceholder: "Favorite passages, characters, what you'd tell a friend...",
  },
  theater: {
    titleLabel: "Play title",
    titlePlaceholder: "e.g., Hamlet",
    creatorLabel: "Company or theater",
    creatorPlaceholder: "e.g., Teatro Municipal de São Paulo",
    dateLabel: "Attended on",
    notesPlaceholder: "Staging, cast, the moment that got you...",
  },
  exhibition: {
    titleLabel: "Exhibition name",
    titlePlaceholder: "e.g., Independence or Death",
    creatorLabel: "Museum or venue",
    creatorPlaceholder: "e.g., MASP, São Paulo",
    dateLabel: "Visited on",
    notesPlaceholder: "Pieces that stood out, curation, the space...",
  },
  concert: {
    titleLabel: "Concert or festival",
    titlePlaceholder: "e.g., Primavera Sound São Paulo",
    creatorLabel: "Artist or venue",
    creatorPlaceholder: "e.g., Autódromo de Interlagos",
    dateLabel: "Attended on",
    notesPlaceholder: "Setlist highlights, crowd energy, sound...",
  },
};

export const MAX_TITLE_LENGTH = 255;
export const MAX_NOTES_LENGTH = 2000;
