import { CATEGORY_LABELS, CulturalEntry, EntryCategory } from "@/types/entry";
import { dateToISO, parseISODate, todayISO } from "@/lib/utils";

export interface EntryStats {
  total: number;
  averageRating: number | null; // null quando não há registros
  thisMonth: number;
  streak: number; // dias seguidos com registro, terminando hoje (ou ontem)
  byCategory: Record<EntryCategory, number>;
  topCategory: EntryCategory | null;
}

/**
 * Calculado no cliente por enquanto. Quando o GET /stats (S2-09) estiver pronto,
 * troque por uma chamada à API mantendo este mesmo formato de retorno.
 */
export function computeStats(entries: CulturalEntry[], today: string = todayISO()): EntryStats {
  const categories = Object.keys(CATEGORY_LABELS) as EntryCategory[];
  const byCategory = Object.fromEntries(categories.map((c) => [c, 0])) as Record<EntryCategory, number>;
  for (const entry of entries) byCategory[entry.category] = (byCategory[entry.category] ?? 0) + 1;

  const total = entries.length;
  const averageRating = total ? entries.reduce((sum, e) => sum + e.rating, 0) / total : null;
  const thisMonth = entries.filter((e) => e.date.startsWith(today.slice(0, 7))).length;

  const dates = new Set(entries.map((e) => e.date));
  const cursor = parseISODate(today);
  if (!dates.has(today)) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (dates.has(dateToISO(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  const topCategory = total
    ? categories.reduce((best, c) => (byCategory[c] > byCategory[best] ? c : best), categories[0])
    : null;

  return { total, averageRating, thisMonth, streak, byCategory, topCategory };
}
