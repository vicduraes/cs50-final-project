import type { EntryCategory } from "@/types/entry";

export const CATEGORY_STYLE: Record<
  EntryCategory,
  { icon: string; cell: string; bar: string }
> = {
  movie: { icon: "🎬", cell: "bg-amber-100 border-amber-300", bar: "bg-amber-500" },
  tv: { icon: "📺", cell: "bg-teal-100 border-teal-300", bar: "bg-teal-500" },
  book: { icon: "📚", cell: "bg-emerald-100 border-emerald-300", bar: "bg-emerald-500" },
  theater: { icon: "🎭", cell: "bg-rose-100 border-rose-300", bar: "bg-rose-500" },
  exhibition: { icon: "🖼️", cell: "bg-sky-100 border-sky-300", bar: "bg-sky-500" },
  concert: { icon: "🎵", cell: "bg-purple-100 border-purple-300", bar: "bg-purple-500" },
};
