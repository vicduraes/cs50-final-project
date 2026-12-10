import type { EntryCategory } from "@/types/entry";

export interface CategoryStyle {
  icon: string;
  /** Calendar day cell (background + border). */
  cell: string;
  /** Bar color of the profile breakdown. */
  bar: string;
  /** Category badge (background + text + border). */
  badge: string;
}

export const CATEGORY_STYLE: Record<EntryCategory, CategoryStyle> = {
  movies: {
    icon: "🎬",
    cell: "bg-amber-100 border-amber-300",
    bar: "bg-amber-500",
    badge: "bg-amber-50 text-amber-900 border-amber-200",
  },
  series: {
    icon: "📺",
    cell: "bg-teal-100 border-teal-300",
    bar: "bg-teal-500",
    badge: "bg-teal-50 text-teal-900 border-teal-200",
  },
  books: {
    icon: "📚",
    cell: "bg-emerald-100 border-emerald-300",
    bar: "bg-emerald-500",
    badge: "bg-emerald-50 text-emerald-900 border-emerald-200",
  },
  theaters: {
    icon: "🎭",
    cell: "bg-rose-100 border-rose-300",
    bar: "bg-rose-500",
    badge: "bg-rose-50 text-rose-900 border-rose-200",
  },
  exhibitions: {
    icon: "🖼️",
    cell: "bg-sky-100 border-sky-300",
    bar: "bg-sky-500",
    badge: "bg-sky-50 text-sky-900 border-sky-200",
  },
  concerts: {
    icon: "🎵",
    cell: "bg-purple-100 border-purple-300",
    bar: "bg-purple-500",
    badge: "bg-purple-50 text-purple-900 border-purple-200",
  },
  games: {
    icon: "🎮",
    cell: "bg-indigo-100 border-indigo-300",
    bar: "bg-indigo-500",
    badge: "bg-indigo-50 text-indigo-900 border-indigo-200",
  },
  others: {
    icon: "✨",
    cell: "bg-stone-100 border-stone-300",
    bar: "bg-stone-500",
    badge: "bg-stone-50 text-stone-900 border-stone-200",
  },
};
